import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { ensureFreshAccessToken, googleOAuthConfig, json } from "../_shared/google.ts";
import { refreshStaffCalendars } from "../_shared/google-staff.ts";

// Caminho exclusivo de leitura, independente das filas de publicação.
Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_KEY");
  if (!key || !url || req.headers.get("Authorization") !== "Bearer " + key)
    return json({ ok: false }, 403);
  try {
    const admin = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const oauth = googleOAuthConfig();
    const result = await refreshStaffCalendars(
      async (name, args) => {
        const { data, error } = await admin.rpc(name, args);
        if (error) throw new Error("GOOGLE_STAFF_READ");
        return data;
      },
      async (connection, actor) => {
        const { data, error } = await admin
          .from("google_connections")
          .select("*")
          .eq("id", connection)
          .eq("user_id", actor)
          .single();
        if (error || !data) throw new Error("GOOGLE_STAFF_ACCOUNT");
        return ensureFreshAccessToken(admin, data, oauth.clientId, oauth.clientSecret);
      },
    );
    return json({ ok: result.failed === 0, ...result }, result.failed ? 503 : 200);
  } catch {
    return json({ ok: false }, 503);
  }
});
