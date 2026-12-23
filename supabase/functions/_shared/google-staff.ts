// O servidor recebe o ator da sessão e valida o destino de cada operação.
// Nunca usa a agenda padrão da conta como destino de uma tarefa profissional.
const calendarApi = "https://www.googleapis.com/calendar/v3";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export type Calendar = {
  id?: string;
  summary?: string;
  primary?: boolean;
  accessRole?: string;
  backgroundColor?: string;
  foregroundColor?: string;
};
type GoogleEvent = {
  id?: string;
  summary?: string;
  status?: string;
  transparency?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  extendedProperties?: { private?: Record<string, string> };
};
export function canWriteCalendar(role?: string) {
  return role === "owner" || role === "writer";
}

async function pages<T>(path: string, query: Record<string, string>, token: string) {
  const params = new URLSearchParams({ ...query, maxResults: "250" });
  const items: T[] = [];
  const seen = new Set<string>();
  for (;;) {
    const response = await fetch(calendarApi + path + "?" + params, {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      // Preserva os diagnósticos de reconexão sem expor a resposta bruta do Google.
      if (path === "/users/me/calendarList") {
        if (response.status === 401) throw new Error("Invalid Credentials");
        const reason = await response.text();
        if (/accessNotConfigured|SERVICE_DISABLED|has not been used in project/i.test(reason))
          throw new Error("SERVICE_DISABLED");
        if (
          /insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient authentication scopes/i.test(
            reason,
          )
        )
          throw new Error("ACCESS_TOKEN_SCOPE_INSUFFICIENT");
      }
      throw new Error("GOOGLE_READ_FAILED");
    }
    const page = (await response.json()) as { items?: T[]; nextPageToken?: string };
    if (!Array.isArray(page.items)) throw new Error("GOOGLE_INCOMPLETE");
    items.push(...page.items);
    if (!page.nextPageToken) return items;
    if (seen.has(page.nextPageToken) || seen.size >= 99) throw new Error("GOOGLE_INCOMPLETE");
    seen.add(page.nextPageToken);
    params.set("pageToken", page.nextPageToken);
  }
}
export function calendarsOf(token: string) {
  return pages<Calendar>("/users/me/calendarList", { minAccessRole: "reader" }, token);
}

export async function readProfessionalEvents(token: string, calendar: string, now: number) {
  const items = await pages<GoogleEvent>(
    "/calendars/" + encodeURIComponent(calendar) + "/events",
    {
      timeMin: new Date(now - 7 * 86400000).toISOString(),
      timeMax: new Date(now + 60 * 86400000).toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      fields:
        "nextPageToken,items(id,status,transparency,summary,start,end,extendedProperties/private)",
    },
    token,
  );
  const events = new Map<string, object>();
  for (const item of items) {
    if (
      item.transparency === "transparent" ||
      item.status === "cancelled" ||
      item.extendedProperties?.private?.barbaCabeloAppointmentId
    )
      continue;
    const start = item.start?.dateTime ?? item.start?.date;
    const end = item.end?.dateTime ?? item.end?.date;
    if (
      !item.id ||
      !start ||
      !end ||
      !!item.start?.date !== !!item.end?.date ||
      !(Date.parse(end) > Date.parse(start))
    )
      throw new Error("GOOGLE_INCOMPLETE");
    events.set(item.id, {
      id: item.id,
      title: item.summary ?? null,
      starts_at: new Date(start).toISOString(),
      ends_at: new Date(end).toISOString(),
      all_day: !!(item.start?.date && item.end?.date),
    });
  }
  return [...events.values()];
}

type ReadJob = {
  actor: string;
  connection_id: string;
  calendar_id: string;
  shop_id: string;
  staff_id: string;
  link_id: string;
};

// Somente a fila privada fornece os destinos. Uma agenda com erro mantém a última
// cópia e não interrompe a leitura de outros profissionais da mesma conta.
export async function refreshStaffCalendars(
  rpc: RPC,
  access: (connection: string, actor: string) => Promise<string>,
) {
  const jobs = (await rpc("google_staff_due_reads", {})) as ReadJob[];
  const tokens = new Map<string, Promise<string>>();
  let done = 0;
  for (let i = 0; i < jobs.length; i += 4) {
    await Promise.all(
      jobs.slice(i, i + 4).map(async (job) => {
        try {
          const key = job.actor + "/" + job.connection_id;
          const token = tokens.get(key) ?? access(job.connection_id, job.actor);
          tokens.set(key, token);
          const started = Date.now();
          const events = await readProfessionalEvents(await token, job.calendar_id, started);
          await rpc("google_staff_import", {
            p_actor: job.actor,
            p_shop: job.shop_id,
            p_staff: job.staff_id,
            p_link: job.link_id,
            p_started: new Date(started).toISOString(),
            p_events: events,
          });
          done++;
        } catch {
          // Não registrar o conteúdo do evento, o endereço ou o erro do provedor.
        }
      }),
    );
  }
  return { claimed: jobs.length, done, failed: jobs.length - done };
}

export type StaffRequest = {
  shop_id?: string;
  staff_id?: string;
  link_id?: string | null;
  calendar_id?: string;
  copy?: boolean;
  operation?: "list" | "save" | "unlink" | "sync";
};
type StaffLink = { id?: string; staff_id: string; calendar_id: string };
type Snapshot = { links: StaffLink[]; reserved: string[]; events: unknown[]; timezone: string };
type RPC = (name: string, args: Record<string, unknown>) => Promise<unknown>;
export async function staffRequest(
  body: StaffRequest,
  actor: string,
  connection: string,
  token: () => Promise<string>,
  rpc: RPC,
) {
  const { shop_id: shop, staff_id: staff, link_id: link, operation } = body;
  if (!shop || !uuid.test(shop) || (link != null && !uuid.test(link)))
    throw new Error("GOOGLE_STALE_BINDING");
  const ctx = { p_actor: actor, p_shop: shop };
  const snapshot = async (id: string | null) =>
    (await rpc("google_staff_snapshot", { ...ctx, p_link: id })) as Snapshot;
  if (operation === "list") return await snapshot(link ?? null);
  if (
    !staff ||
    !uuid.test(staff) ||
    !(await rpc("google_staff_allowed", { ...ctx, p_staff: staff }))
  )
    throw new Error("GOOGLE_FORBIDDEN");
  if (operation === "sync") {
    if (!link) throw new Error("GOOGLE_STALE_BINDING");
    const before = await snapshot(link);
    const scoped = before.links.find((row) => row.id === link && row.staff_id === staff);
    if (!scoped?.calendar_id) throw new Error("GOOGLE_STALE_BINDING");
    const start = Date.now();
    const events = await readProfessionalEvents(await token(), scoped.calendar_id, start);
    const imported = await rpc("google_staff_import", {
      ...ctx,
      p_staff: staff,
      p_link: link,
      p_started: new Date(start).toISOString(),
      p_events: events,
    });
    return { ...(await snapshot(link)), imported };
  }
  const target = { ...ctx, p_staff: staff, p_connection: connection, p_expected: link ?? null };
  if (operation === "unlink" && link) {
    await rpc("google_staff_configure", {
      ...target,
      p_calendar: null,
      p_label: null,
      p_copy: false,
    });
    return await snapshot(null);
  }
  if (operation !== "save" || !body.calendar_id || typeof body.copy !== "boolean")
    throw new Error("GOOGLE_STALE_BINDING");
  // A permissão de escrita não é a informada pelo navegador.
  const calendars = await calendarsOf(await token());
  const cal = calendars.find((item) => item.id === body.calendar_id);
  if (
    !cal?.id ||
    cal.id === "primary" ||
    (!canWriteCalendar(cal.accessRole) &&
      cal.accessRole !== "reader" &&
      cal.accessRole !== "writerWithoutPrivateAccess")
  )
    throw new Error("GOOGLE_READ_FAILED");
  if (body.copy && !canWriteCalendar(cal.accessRole)) throw new Error("GOOGLE_READ_ONLY");
  const id = (await rpc("google_staff_configure", {
    ...target,
    p_calendar: cal.id,
    p_label: cal.summary?.trim() || cal.id,
    p_copy: body.copy,
  })) as string;
  return await snapshot(id);
}

export type StaffJob = { job: string; ticket: string; version: number };
export type StaffTarget = {
  connection_id: string;
  calendar_id: string;
  event_id: string;
  remove: boolean;
  shop: string;
  professional: string;
  start: string;
  end: string;
  timezone: string;
};

type EventDetails = {
  shop: string;
  professional: string | null;
  service: string | null;
  customer: string | null;
  nickname: string | null;
  timezone: string;
  start: string;
  end: string;
  pending: boolean;
  can_cancel: boolean;
};

// A chave original fica somente em memória até a gravação do evento. Nunca usar
// query string, logs, notificações, carga da fila nem os campos privados do Google.
export async function professionalEventDetails(
  rpc: RPC,
  calendar: string,
  destination: StaffJob | { push: string },
) {
  const hex = (a: Uint8Array) => Array.from(a, (n) => n.toString(16).padStart(2, "0")).join("");
  const key = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = hex(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))),
  );
  const job = "job" in destination ? destination : null;
  const data = (await rpc("google_event_for_delivery", {
    p_job: job?.job ?? null,
    p_ticket: job?.ticket ?? null,
    p_version: job?.version ?? null,
    p_push: "push" in destination ? destination.push : null,
    p_calendar: calendar,
    p_digest: digest,
  })) as EventDetails | null;
  if (!data) throw new Error("GOOGLE_STALE_EVENT");

  const clean = (value?: string | null) => value?.replace(/[\r\n<>]+/g, " ").trim() ?? "";
  const name = clean(data.customer) || "Cliente";
  const nick = clean(data.nickname);
  const customer = nick && nick.toLowerCase() !== name.toLowerCase() ? `${nick} (${name})` : name;
  const service = clean(data.service) || "Atendimento";
  const staff = clean(data.professional);
  const shop = clean(data.shop) || "Aurset";
  const timeZone = data.timezone || "America/Sao_Paulo";
  const lines = [
    `Cliente: ${customer}`,
    `Serviço: ${service}`,
    ...(staff ? [`Profissional: ${staff}`] : []),
    `Estabelecimento: ${shop}`,
    "",
    "Excluir este evento do Google Agenda não cancela a reserva na Aurset.",
  ];
  if (data.can_cancel === true)
    lines.push(
      "",
      "Precisa cancelar? Abra o link e confirme antes do início do atendimento.",
      "Quem tiver o link poderá cancelar sem entrar na conta. Não compartilhe.",
      `https://aurset.app/agenda/cancelar#${key}`,
    );
  return {
    summary: `${customer} · ${service}${data.pending ? " (a confirmar)" : ""}`,
    description: lines.join("\n"),
    visibility: "private" as const,
    start: { dateTime: data.start, timeZone },
    end: { dateTime: data.end, timeZone },
  };
}

export async function writeProfessionalEvent(
  target: StaffTarget,
  token: string,
  details?: Awaited<ReturnType<typeof professionalEventDetails>>,
) {
  const url = calendarApi + "/calendars/" + encodeURIComponent(target.calendar_id) + "/events";
  const path = url + "/" + encodeURIComponent(target.event_id);
  const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const send = (url: string, method: string, body?: string) =>
    fetch(url, { method, headers, body, signal: AbortSignal.timeout(9000) });
  if (target.remove) {
    const res = await send(path, "DELETE");
    return res.ok || res.status === 404 || res.status === 410;
  }
  if (!details) throw new Error("GOOGLE_MISSING_DETAILS");
  const body = JSON.stringify({
    id: target.event_id,
    ...details,
    extendedProperties: { private: { barbaCabeloAppointmentId: target.event_id } },
  });
  let res = await send(path, "PUT", body);
  if (res.status === 404) {
    res = await send(url, "POST", body);
    if (res.status === 409) res = await send(path, "PUT", body);
  }
  return res.ok;
}

export async function dispatchStaff(rpc: RPC, getToken: (connection: string) => Promise<string>) {
  const jobs = (await rpc("google_staff_claim", { p_limit: 12 })) as StaffJob[];
  const tokens = new Map<string, string>();
  let done = 0;
  for (const job of jobs) {
    const args = { p_job: job.job, p_ticket: job.ticket, p_version: job.version };
    let ok = false;
    try {
      const first = (await rpc("google_staff_prepare", args)) as StaffTarget | null;
      if (first) {
        let token = tokens.get(first.connection_id);
        if (!token) {
          token = await getToken(first.connection_id);
          tokens.set(first.connection_id, token);
        }
        const current = (await rpc("google_staff_prepare", args)) as StaffTarget | null;
        if (
          current &&
          current.connection_id === first.connection_id &&
          current.calendar_id === first.calendar_id
        ) {
          const details = current.remove
            ? undefined
            : await professionalEventDetails(rpc, current.calendar_id, job);
          ok = await writeProfessionalEvent(current, token, details);
        }
      }
    } catch {
      // A falha fica restrita à tarefa. Não registrar tokens ou corpo do evento.
    }
    await rpc("google_staff_finish", { ...args, p_ok: ok });
    if (ok) done++;
  }
  return { claimed: jobs.length, done, failed: jobs.length - done };
}
