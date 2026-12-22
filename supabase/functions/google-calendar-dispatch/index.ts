import { dispatchStaff, professionalEventDetails } from "../_shared/google-staff.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { corsHeaders, ensureFreshAccessToken, googleOAuthConfig, json } from "../_shared/google.ts";

/** Marca gravada nos eventos criados pelo app; a importação da agenda ignora esses eventos. */
export const APP_EVENT_MARK = "barbaCabeloAppointmentId";

type Push = {
  id: string;
  appointment_id: string;
  user_id: string;
  calendar_id: string | null;
  op: "upsert" | "delete";
};

const CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars";

/** Id estável por agendamento + pessoa: repetir o envio nunca duplica o evento. */
async function eventIdFor(appointmentId: string, userId: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-1",
    new TextEncoder().encode(`${appointmentId}:${userId}`),
  );
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return `bc${hex}`;
}

async function googleError(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  return data.error?.message || `${fallback} (HTTP ${res.status})`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return json({ error: "Missing Supabase env" }, 500);
  }
  if (req.headers.get("Authorization") !== `Bearer ${serviceKey}`) {
    return json({ error: "Not allowed" }, 403);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let oauth: ReturnType<typeof googleOAuthConfig>;
  try {
    oauth = googleOAuthConfig();
  } catch {
    return json({ ok: true, skipped: "google_not_configured" });
  }

  const { data: batch, error: claimError } = await admin.rpc("claim_google_calendar_pushes", {
    p_limit: 20,
  });
  if (claimError) return json({ error: claimError.message }, 500);

  const calendarRpc = async (fn: string, args: Record<string, unknown>) => {
    const { data, error } = await admin.rpc(fn, args);
    if (error) throw new Error("GOOGLE_STAFF_QUEUE");
    return data;
  };
  const pushes = (batch ?? []) as Push[];
  const tokens = new Map<
    string,
    { token: string; calendarId: string; canCopy: boolean } | { error: string }
  >();
  let done = 0;
  let failed = 0;

  for (const push of pushes) {
    const finish = async (ok: boolean, extra: Record<string, unknown> = {}) => {
      await admin.rpc("complete_google_calendar_push", { p_id: push.id, p_ok: ok, ...extra });
      if (ok) done += 1;
      else failed += 1;
    };

    try {
      if (!tokens.has(push.user_id)) {
        const { data: connection } = await admin
          .from("google_connections")
          .select("*")
          .eq("user_id", push.user_id)
          .maybeSingle();
        const calendarId = connection?.selected_calendar_id?.trim();
        if (!connection || !calendarId) {
          tokens.set(push.user_id, {
            error: "Agenda Google desconectada ou sem agenda escolhida.",
          });
        } else {
          try {
            const token = await ensureFreshAccessToken(
              admin,
              connection,
              oauth.clientId,
              oauth.clientSecret,
            );
            tokens.set(push.user_id, {
              token,
              calendarId,
              canCopy: connection.push_scope === "mine" || connection.push_scope === "shop",
            });
          } catch (err) {
            tokens.set(push.user_id, {
              error: err instanceof Error ? err.message : "Conexão Google expirada.",
            });
          }
        }
      }
      const auth = tokens.get(push.user_id)!;
      if ("error" in auth) {
        await finish(false, { p_error: auth.error });
        continue;
      }

      const eventId = await eventIdFor(push.appointment_id, push.user_id);
      const headers = {
        Authorization: `Bearer ${auth.token}`,
        "Content-Type": "application/json",
      };

      if (push.op === "delete") {
        const calendarId = push.calendar_id || auth.calendarId;
        const res = await fetch(
          `${CALENDAR_API}/${encodeURIComponent(calendarId)}/events/${eventId}`,
          { method: "DELETE", headers },
        );
        if (res.ok || res.status === 404 || res.status === 410) await finish(true);
        else
          await finish(false, {
            p_error: await googleError(res, "Falha ao retirar da Agenda Google"),
          });
        continue;
      }

      // Uma tarefa pessoal que ficou na fila antes da delegação não pode
      // cair na agenda de um profissional. Exclusões acima mantêm o destino original.
      if (!auth.canCopy) {
        await finish(false, { p_error: "Cópia pessoal desativada." });
        continue;
      }
      const details = await professionalEventDetails(calendarRpc, auth.calendarId, {
        push: push.id,
      });
      const event = {
        id: eventId,
        status: "confirmed",
        ...details,
        extendedProperties: { private: { [APP_EVENT_MARK]: push.appointment_id } },
      };

      if (push.calendar_id && push.calendar_id !== auth.calendarId) {
        await fetch(`${CALENDAR_API}/${encodeURIComponent(push.calendar_id)}/events/${eventId}`, {
          method: "DELETE",
          headers,
        }).catch(() => undefined);
      }

      const base = `${CALENDAR_API}/${encodeURIComponent(auth.calendarId)}/events`;
      let res = await fetch(`${base}/${eventId}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(event),
      });
      if (res.status === 404) {
        res = await fetch(base, { method: "POST", headers, body: JSON.stringify(event) });
      }
      if (res.ok) {
        await finish(true, { p_calendar_id: auth.calendarId, p_event_id: eventId });
      } else {
        await finish(false, {
          p_error: `Falha ao copiar para a Agenda Google (HTTP ${res.status})`,
        });
      }
    } catch (err) {
      await finish(false, {
        p_error: err instanceof Error ? err.message : "Falha ao copiar para a Agenda Google",
      });
    }
  }

  try {
    const staff = await dispatchStaff(calendarRpc, async (id) => {
      const { data: connection, error } = await admin
        .from("google_connections")
        .select("*")
        .eq("id", id)
        .single();
      if (error || !connection) throw new Error("GOOGLE_STAFF_ACCOUNT");
      return ensureFreshAccessToken(admin, connection, oauth.clientId, oauth.clientSecret);
    });
    return json({
      ok: true,
      claimed: pushes.length + staff.claimed,
      done: done + staff.done,
      failed: failed + staff.failed,
      staff,
    });
  } catch {
    return json(
      { ok: false, error: "GOOGLE_STAFF_QUEUE", claimed: pushes.length, done, failed },
      500,
    );
  }
});
