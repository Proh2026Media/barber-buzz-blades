import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";
import { despachar, type Pendente } from "./fila.ts";
import { montarEmail, type Loja } from "./mensagem.ts";
import { preferencia } from "./ilustracao.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_KEY");
  if (!supabaseUrl || !serviceKey || req.headers.get("authorization") !== "Bearer " + serviceKey) {
    return Response.json({ ok: false }, { status: 403 });
  }
  const host = Deno.env.get("SMTP_HOST") ?? Deno.env.get("GOTRUE_SMTP_HOST");
  const port = Number(Deno.env.get("SMTP_PORT") ?? Deno.env.get("GOTRUE_SMTP_PORT") ?? "587");
  const user = Deno.env.get("SMTP_USER") ?? Deno.env.get("GOTRUE_SMTP_USER");
  const pass = Deno.env.get("SMTP_PASS") ?? Deno.env.get("GOTRUE_SMTP_PASS");
  const from = Deno.env.get("SMTP_ADMIN_EMAIL") ?? Deno.env.get("GOTRUE_SMTP_ADMIN_EMAIL") ?? user;
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let client: SMTPClient | undefined;
  try {
    // O agendador regular continua responsável por estender as séries uma vez por minuto.
    if (req.headers.get("x-aurset-fila") !== "rapida") {
      try {
        const { error } = await admin.rpc("extend_booking_series");
        if (error) console.warn("Verificar extensão das séries.");
      } catch {
        console.warn("Extensão das séries indisponível.");
      }
    }
    if (!host || !pass || !user || !from || !Number.isInteger(port) || port < 1 || port > 65535)
      return Response.json({ ok: false, skipped: true }, { status: 503 });

    const origem = new URL(Deno.env.get("NOTICE_PUBLIC_ORIGIN") || "https://aurset.app").origin;
    const lojas = new Map<string, Loja>();
    async function identificar(id: string) {
      const atual = lojas.get(id);
      if (atual) return atual;
      const { data: loja, error } = await admin
        .from("barbershops")
        .select("name,slug,custom_domain,custom_domain_status")
        .eq("id", id)
        .single();
      if (error || !loja) throw new Error("Loja indisponível.");
      const { data: marca, error: falha } = await admin
        .from("barbershop_settings")
        .select("display_name,primary_color,corner_style")
        .eq("barbershop_id", id)
        .maybeSingle();
      if (falha) throw new Error("Marca indisponível.");
      const dados = { ...loja, ...marca };
      lojas.set(id, dados);
      return dados;
    }

    async function ilustracao(loja: string, reserva: string) {
      // A ilustração é complementar. A indisponibilidade do catálogo não pode
      // bloquear o aviso nem consumir nova tentativa de SMTP.
      const timeout = AbortSignal.timeout(2200);
      try {
        const { data: a } = await admin
          .from("appointments")
          .select("service_id,staff_id")
          .eq("id", reserva)
          .eq("barbershop_id", loja)
          .abortSignal(timeout)
          .maybeSingle();
        if (!a) return;
        const [{ data: servico }, { data: pessoal }] = await Promise.all([
          admin
            .from("services")
            .select("name,icon,midia_secoes")
            .eq("id", a.service_id)
            .eq("barbershop_id", loja)
            .abortSignal(timeout)
            .maybeSingle(),
          admin
            .from("staff_services")
            .select("icon,midia_secoes")
            .eq("staff_id", a.staff_id)
            .eq("service_id", a.service_id)
            .eq("barbershop_id", loja)
            .eq("active", true)
            .abortSignal(timeout)
            .maybeSingle(),
        ]);
        if (servico) return preferencia(loja, servico, pessoal);
      } catch {
        return;
      }
    }

    const resumo = await despachar<ReturnType<typeof montarEmail>>({
      async reservar() {
        const { data, error } = await admin.rpc("claim_email_dispatch", { p_limit: 1 });
        if (error) throw new Error("Fila indisponível.");
        return (data?.[0] ?? null) as Pendente | null;
      },
      async preparar(item) {
        const loja = await identificar(item.barbershop_id);
        let abertura, arte;
        if (item.template_key.startsWith("booking.")) {
          if (!item.payload?.appointment_id) throw new Error("Reserva ausente.");
          // A função compara a loja e o destinatário atual da reserva.
          const { data: token, error } = await admin.rpc("email_open_token", { p_id: item.id });
          if (error || !token) throw new Error("Reserva ou destinatário indisponível.");
          abertura = { origem, token };
          arte = await ilustracao(item.barbershop_id, item.payload.appointment_id);
        }
        const email = montarEmail(item, loja, from, abertura, arte);
        client ??= new SMTPClient({
          connection: {
            hostname: host,
            port,
            tls: port === 465,
            auth: { username: user, password: pass },
          },
        });
        return email;
      },
      async iniciar(alvo) {
        const { data, error } = await admin.rpc("start_email_smtp", alvo);
        if (error) throw new Error("Falha ao reservar o envio.");
        return data === true;
      },
      async enviar(email) {
        await client!.send(email);
      },
      async concluir(alvo, estado) {
        const { data, error } = await admin.rpc("finish_email_dispatch", {
          ...alvo,
          p_result: estado,
        });
        return !error && data === true;
      },
    });
    return Response.json(resumo, { status: resumo.ok ? 200 : 503 });
  } catch {
    return Response.json(
      { ok: false, error: "Não foi possível processar a fila." },
      { status: 503 },
    );
  } finally {
    try {
      await client?.close();
    } catch {
      /* O encerramento não altera o resultado do envio. */
    }
  }
});
