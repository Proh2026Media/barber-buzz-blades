import test from "node:test";
import assert from "node:assert/strict";
import {
  calendarsOf,
  readProfessionalEvents,
  refreshStaffCalendars,
  staffRequest,
  dispatchStaff,
  professionalEventDetails,
  writeProfessionalEvent,
  type StaffTarget,
} from "./google-staff.ts";

const shop_id = crypto.randomUUID(),
  staff_id = crypto.randomUUID(),
  link_id = crypto.randomUUID();
const base = { shop_id, staff_id, link_id };
const actor = crypto.randomUUID();
const account = crypto.randomUUID();
const oauth = () => Promise.resolve("ficticio");
const event: StaffTarget = {
  connection_id: account,
  calendar_id: "a+um@example.invalid",
  event_id: "bc23",
  remove: false,
  shop: "Loja",
  professional: "Teste",
  start: "2026-12-02T10:00:00Z",
  end: "2026-12-02T10:30:00Z",
  timezone: "America/Sao_Paulo",
};

test("nem o ator nem o profissional vêm de um campo de autorização da interface", async () => {
  let token = false;
  await assert.rejects(
    staffRequest(
      { ...base, operation: "save", calendar_id: "falsa", copy: true },
      actor,
      account,
      async () => {
        token = true;
        return "";
      },
      async (name, args) => {
        assert.equal(name, "google_staff_allowed");
        assert.deepEqual(args, { p_actor: actor, p_staff: staff_id, p_shop: shop_id });
        return false;
      },
    ),
    /GOOGLE_FORBIDDEN/,
  );
  assert.equal(token, false);
});

test("permissão de leitura nunca habilita envio, mesmo com cópia solicitada", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ items: [{ id: "leitura", accessRole: "reader" }] }),
  );
  await assert.rejects(
    staffRequest(
      { ...base, operation: "save", calendar_id: "leitura", copy: true },
      actor,
      account,
      oauth,
      async (name) => {
        assert.equal(name, "google_staff_allowed");
        return true;
      },
    ),
    /GOOGLE_READ_ONLY/,
  );
});

test("escolha entre agendas compartilhadas usa todas as páginas do Google", async (t) => {
  let seen = 0;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    seen++;
    return Response.json(
      url.includes("pageToken=segunda")
        ? { items: [{ id: "B", accessRole: "writer" }] }
        : { items: [{ id: "A" }], nextPageToken: "segunda" },
    );
  });
  assert.deepEqual(
    (await calendarsOf("teste")).map((c) => c.id),
    ["A", "B"],
  );
  assert.equal(seen, 2);
});

test("não aceita uma agenda que não pertence à autorização", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ items: [{ id: "permitida", accessRole: "owner" }] }),
  );
  await assert.rejects(
    staffRequest(
      { ...base, operation: "save", calendar_id: "outra", copy: false },
      actor,
      account,
      oauth,
      async (name) => {
        assert.equal(name, "google_staff_allowed");
        return true;
      },
    ),
    /GOOGLE_READ_FAILED/,
  );
});

test("a sincronização usa somente a agenda do vínculo gravado", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string) => {
    assert.ok(url.includes("/calendars/destino%40example.invalid/events"));
    return Response.json({
      items: [
        {
          id: "ag",
          summary: "Evento",
          description: "privada",
          attendees: ["a"],
          start: { date: "2026-12-08" },
          end: { date: "2026-12-09" },
        },
        { id: "cancel", status: "cancelled" },
        {
          id: "do-app",
          start: { date: "2026-12-08" },
          end: { date: "2026-12-09" },
          extendedProperties: { private: { barbaCabeloAppointmentId: "bc23" } },
        },
      ],
    });
  });
  const result = await staffRequest(
    { ...base, operation: "sync", calendar_id: "outra" },
    actor,
    account,
    oauth,
    async (name, args) => {
      if (name === "google_staff_allowed") return true;
      if (name === "google_staff_snapshot")
        return { links: [{ id: link_id, staff_id, calendar_id: "destino@example.invalid" }] };
      assert.equal(name, "google_staff_import");
      assert.equal(args.p_link, link_id);
      assert.deepEqual(args.p_events, [
        {
          id: "ag",
          title: "Evento",
          all_day: true,
          starts_at: "2026-12-08T00:00:00.000Z",
          ends_at: "2026-12-09T00:00:00.000Z",
        },
      ]);
      return 1;
    },
  );
  assert.equal("imported" in result && result.imported, 1);
});

test("falha na segunda página preserva a leitura anterior", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string) =>
    url.includes("pageToken=")
      ? new Response("", { status: 503 })
      : Response.json({ items: [], nextPageToken: "2" }),
  );
  await assert.rejects(readProfessionalEvents("teste", "agenda", Date.now()), /GOOGLE_READ_FAILED/);
});

test("o mesmo token atende agendas distintas, inclusive em cancelamento", async (t) => {
  const sent: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, opt: RequestInit) => {
    sent.push(opt.method + " " + url.split("/calendars/")[1]);
    if (opt.body) {
      const fields = JSON.parse(String(opt.body));
      assert.equal(fields.visibility, "private");
      assert.equal(fields.attendees, undefined);
      assert.equal(fields.summary, "João · Corte");
      assert.match(fields.description, /https:\/\/aurset\.app\/agenda\/cancelar#[0-9a-f]{64}$/);
    }
    return new Response("ok");
  });
  let tokens = 0;
  const result = await dispatchStaff(
    async (name, args) => {
      if (name === "google_staff_claim")
        return [
          { job: "1", ticket: "v1", version: 1 },
          { job: "2", ticket: "v2", version: 1 },
        ];
      if (name === "google_staff_prepare")
        return args.p_job === "1" ? event : { ...event, calendar_id: "B", remove: true };
      if (name === "google_event_for_delivery") {
        assert.equal(args.p_job, "1");
        assert.equal(args.p_ticket, "v1");
        assert.equal(args.p_calendar, event.calendar_id);
        return { ...event, customer: "João", service: "Corte", can_cancel: true };
      }
      assert.equal(name, "google_staff_finish");
      assert.equal(args.p_ok, true);
    },
    async (id) => {
      assert.equal(id, account);
      tokens++;
      return "teste";
    },
  );
  assert.equal(tokens, 1);
  assert.equal(result.done, 2);
  assert.deepEqual(sent, ["PUT a%2Bum%40example.invalid/events/bc23", "DELETE B/events/bc23"]);
});

test("uma troca durante a renovação do token invalida o envio", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () => new Response("ok"));
  let n = 0;
  await dispatchStaff(async (name, args) => {
    if (name === "google_staff_claim") return [{ job: "1", ticket: "v", version: 1 }];
    if (name === "google_staff_prepare") return ++n === 1 ? event : null;
    assert.equal(args.p_ok, false);
  }, oauth);
  assert.equal(f.mock.callCount(), 0);
});

test("nova tentativa reutiliza o id sem duplicar a reserva", async (t) => {
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, opt: RequestInit) => {
    const body = JSON.parse(String(opt.body));
    calls.push(opt.method + " " + body.id);
    return new Response("", { status: [404, 409, 200][calls.length - 1] });
  });
  const info = await professionalEventDetails(
    async () => ({ ...event, can_cancel: false }),
    event.calendar_id,
    { push: "profissional" },
  );
  assert.ok(await writeProfessionalEvent(event, "teste", info));
  assert.deepEqual(calls, ["PUT bc23", "POST bc23", "PUT bc23"]);
});

test("salvar vincula o profissional ao calendário validado com o mesmo login", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ items: [{ id: "B", summary: "Agenda B", accessRole: "writer" }] }),
  );
  const result = await staffRequest(
    { shop_id, staff_id, operation: "save", calendar_id: "B", copy: true },
    actor,
    account,
    oauth,
    async (name, args) => {
      if (name === "google_staff_allowed") return true;
      if (name === "google_staff_configure") {
        assert.deepEqual(args, {
          p_actor: actor,
          p_shop: shop_id,
          p_staff: staff_id,
          p_connection: account,
          p_expected: null,
          p_copy: true,
          p_label: "Agenda B",
          p_calendar: "B",
        });
        return link_id;
      }
      assert.equal(name, "google_staff_snapshot");
      assert.equal(args.p_link, link_id);
      return { links: [{ id: link_id, staff_id, calendar_id: "B" }] };
    },
  );
  assert.equal(result.links[0].calendar_id, "B");
});

test("lista sem autorização solicita reconexão sem expor detalhes do Google", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("detalhes privados", { status: 401 }),
  );
  await assert.rejects(calendarsOf("teste"), { message: "Invalid Credentials" });
});

test("a cópia de gestão não tem link e um envio desatualizado para antes da gravação", async () => {
  const result = await professionalEventDetails(
    async () => ({ ...event, can_cancel: false }),
    "agenda",
    { push: "gestao" },
  );
  assert.doesNotMatch(result.description, /agenda\/cancelar/);
  await assert.rejects(
    professionalEventDetails(async () => null, "agenda", { push: "revogado" }),
    /GOOGLE_STALE_EVENT/,
  );
});

test("só o resumo da chave chega ao banco e cada evento recebe uma chave nova", async () => {
  let fingerprint = "";
  const prepare = () =>
    professionalEventDetails(
      async (name, args) => {
        assert.equal(name, "google_event_for_delivery");
        assert.equal(args.p_push, "individual");
        assert.equal(args.p_job, null);
        fingerprint = String(args.p_digest);
        return {
          ...event,
          customer: "João",
          nickname: "Juca",
          service: "Barba",
          pending: true,
          can_cancel: true,
        };
      },
      "agenda",
      { push: "individual" },
    );
  const result = await prepare();
  assert.equal(result.summary, "Juca (João) · Barba (a confirmar)");
  const key = result.description.split("#").at(-1)!;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  assert.equal(Buffer.from(digest).toString("hex"), fingerprint);
  assert.equal(JSON.stringify(result).includes(fingerprint), false);
  assert.notEqual((await prepare()).description, result.description);
});

test("leitura automática isola falhas, expande recorrências e ignora horários livres", async (t) => {
  const jobs = ["boa", "incompleta", "outra"].map((calendar_id) => ({
    actor,
    connection_id: account,
    shop_id,
    staff_id: crypto.randomUUID(),
    link_id: crypto.randomUUID(),
    calendar_id,
  }));
  const saved: Record<string, unknown>[] = [];
  const get = t.mock.fn(async () => "teste");
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, opts: RequestInit) => {
    requests.push(opts.method ?? "GET");
    const params = new URL(url).searchParams;
    if (params.get("singleEvents") !== "true" || !params.get("fields")?.includes("transparency"))
      throw new Error("Campos");
    if (url.includes("/incompleta/"))
      return Response.json({
        items: [{ id: "acaba antes", start: { date: "2026-12-12" }, end: { date: "2026-12-11" } }],
      });
    if (!params.get("pageToken"))
      return Response.json({
        items: [
          { id: "livre", transparency: "transparent" },
          { id: "cancelado", status: "cancelled" },
        ],
        nextPageToken: "mais",
      });
    return Response.json({
      items: [
        {
          id: "repeticao",
          start: { dateTime: "2026-12-15T08:00:00-03:00" },
          end: { dateTime: "2026-12-15T08:30:00-03:00" },
        },
      ],
    });
  });
  const calls: string[] = [];
  const result = await refreshStaffCalendars(async (fn, args) => {
    calls.push(fn);
    if (fn === "google_staff_due_reads") return jobs;
    saved.push(args);
    return 1;
  }, get);
  assert.deepEqual(result, { claimed: 3, done: 2, failed: 1 });
  assert.equal(get.mock.callCount(), 1);
  assert.deepEqual(requests, Array(5).fill("GET"));
  assert.deepEqual(calls, ["google_staff_due_reads", "google_staff_import", "google_staff_import"]);
  assert.deepEqual(
    new Set(saved.map((x) => x.p_link)),
    new Set([jobs[0].link_id, jobs[2].link_id]),
  );
  for (const entry of saved) {
    assert.equal(entry.p_staff, jobs.find((x) => x.link_id === entry.p_link)?.staff_id);
    assert.deepEqual(entry.p_events, [
      {
        id: "repeticao",
        title: null,
        starts_at: "2026-12-15T11:00:00.000Z",
        ends_at: "2026-12-15T11:30:00.000Z",
        all_day: false,
      },
    ]);
  }
});
