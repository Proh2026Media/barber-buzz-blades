import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type InviteBody = {
  email?: string;
  action?: "defer" | "invite_status" | "send_invite";
  member_email?: string;
  member_id?: string;
  expected_email?: string;
  last_id?: string | null;
  barbershop_id?: string;
  password?: string;
  full_name?: string;
  role?: "owner" | "partner" | "associate" | "employee";
  ownership_percent?: number;
  /** Quando true, cria/vincula gerente de conta (sem papel de equipe na loja). */
  as_account_manager?: boolean;
  can_view_dashboard?: boolean;
  /** "Dar acesso ao painel" pelo cartão do profissional: liga a conta a esse cartão (P-08). */
  staff_id?: string;
};

const ROLE_LABEL: Record<string, string> = {
  owner: "Dono",
  partner: "Dono",
  associate: "Parceiro",
  employee: "Contratado",
};

/** Domínios reservados para teste (RFC 2606/6761): nunca recebem e-mail de verdade. */
function isTestAddress(email: string) {
  return /\.(invalid|test|example|localhost)$/i.test(email);
}

function newInviteToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Endereço da loja: domínio próprio ativo ou o subdomínio na plataforma. */
function shopOrigin(shop: {
  slug: string;
  custom_domain?: string | null;
  custom_domain_status?: string | null;
}) {
  if (shop.custom_domain && shop.custom_domain_status === "active") {
    return `https://${shop.custom_domain}`;
  }
  // No servidor, PLATFORM_BASE_HOST aponta para o alvo dos domínios próprios
  // ("dominios.<base>"), que não atende as lojas pelo subdomínio.
  const base = (Deno.env.get("PLATFORM_BASE_HOST") ?? "aurset.app")
    .trim()
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^dominios\./, "");
  return `https://${shop.slug}.${base}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceKey || !anonKey) {
      return json({ error: "Missing Supabase env on edge runtime" }, 500);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Missing authorization" }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();
    if (userError || !user) {
      return json({ error: "Invalid session" }, 401);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const body = (await req.json()) as InviteBody;
    if (
      body.action !== undefined &&
      !["defer", "invite_status", "send_invite"].includes(body.action)
    )
      return json({ error: "Ação inválida." }, 400);
    const defer = body.action === "defer";
    const existingMember = body.action === "invite_status" || body.action === "send_invite";
    // Sem "email" no fluxo silencioso para uma função antiga falhar sem enviar.
    const email = (defer ? body.member_email : body.email)?.trim().toLowerCase();
    const barbershopId = body.barbershop_id?.trim();
    const fullName = body.full_name?.trim() || null;
    const asAccountManager = body.as_account_manager === true;
    const roleRaw = body.role ?? "employee";
    // "partner" legado = co-dono (owner).
    const role = roleRaw === "partner" ? "owner" : roleRaw;
    let ownershipPercent = role === "owner" ? Number(body.ownership_percent) : null;
    const staffId = body.staff_id?.trim() || null;
    const password =
      body.password?.trim() || crypto.randomUUID().replace(/-/g, "").slice(0, 16) + "Aa1!";

    if ((!email && !existingMember) || !barbershopId) {
      return json({ error: "email and barbershop_id are required" }, 400);
    }

    // Autoriza o convite antes de consultar a loja, listar contas ou criar um usuário.
    // A verificação usa o token da pessoa. shop_add_member confere outra vez ao gravar.
    if (!["owner", "associate", "employee"].includes(role)) {
      return json({ error: "Papel inválido." }, 400);
    }
    const shopArgs = { p_shop_id: barbershopId };
    const { data: platform, error: platformError } = await userClient.rpc("is_platform_admin");
    if (platformError) return json({ error: "Não foi possível verificar o acesso." }, 503);
    const isPlatformAdmin = platform === true;
    let isShopAccountManager = false;
    const forbidden = () => json({ error: "Você não pode enviar este convite." }, 403);
    if (!isPlatformAdmin) {
      if (asAccountManager) return forbidden();
      const manager = await userClient.rpc("is_account_manager_of", shopArgs);
      if (manager.error) return json({ error: "Não foi possível verificar o acesso." }, 503);
      isShopAccountManager = manager.data === true;
      if (!isShopAccountManager) {
        const access = await userClient.rpc("get_my_shop_permissions", shopArgs);
        const privileges = access.data?.permissions;
        if (
          access.error ||
          !["owner", "partner"].includes(access.data?.role) ||
          privileges?.individual_access !== true ||
          privileges?.minority_read_only !== false ||
          privileges?.manage_team !== true
        )
          return forbidden();
      }
    }

    const { data: shop, error: shopError } = await admin
      .from("barbershops")
      .select("id, name, slug, custom_domain, custom_domain_status, status")
      .eq("id", barbershopId)
      .maybeSingle();

    if (shopError) return json({ error: shopError.message }, 500);
    if (!shop) return json({ error: "Barbershop not found" }, 404);

    if (!asAccountManager && shop.status !== "active") return forbidden();

    const withoutLink = (email_status: "deferred" | "failed" | "queued") => ({
      email_status,
      invite_link: null,
      link_kind: null,
    });
    const delivery = async (
      userId: string,
      email: string,
      role: string,
      stillTemporary: boolean,
      fullName: string | null,
      pending: boolean,
      checkOnly = false,
    ) => {
      const prefix = `team.invite:${shop.id}:${userId}:`;
      const { data: last, error: readError } = await admin
        .from("email_outbox")
        .select("id,status,created_at,sent_at,smtp_started")
        .eq("barbershop_id", shop.id)
        .eq("template_key", "team.invite")
        .like("dedupe_key", prefix + "%")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (readError) return withoutLink("failed");
      const inQueue = last?.status === "pending" || last?.status === "sending";
      if (checkOnly)
        return {
          email_status: !last
            ? "none"
            : inQueue
              ? "queued"
              : last.status === "sent"
                ? "sent"
                : last.smtp_started !== false
                  ? "uncertain"
                  : "failed",
          last_id: last?.id ?? null,
          at: last?.sent_at ?? last?.created_at ?? null,
        };
      // A segunda aba pode estar confirmando uma tela que já ficou desatualizada.
      if (inQueue) return withoutLink("queued");
      if (body.action === "send_invite" && body.last_id !== (last?.id ?? null))
        return { email_status: "changed" };
      // P-15: link de entrada no domínio da loja. Conta nova (ou que ainda usa a senha temporária)
      // recebe um link que entra sem senha e pede a senha nova; quem já tinha conta recebe o
      // endereço da loja para entrar com a senha de sempre.
      const origin = shopOrigin(shop);
      let inviteLink = `${origin}/auth?next=${encodeURIComponent("/shop")}`;
      let linkKind: "entry" | "login" = "login";
      if (stillTemporary) {
        const token = newInviteToken();
        const { error: linkError } = await admin.from("shop_invite_links").insert({
          token_hash: await sha256Hex(token),
          barbershop_id: barbershopId,
          user_id: userId,
          role,
          created_by: user.id,
        });
        if (!linkError) {
          inviteLink = `${origin}/convite?t=${token}`;
          linkKind = "entry";
        } else {
          return withoutLink("failed");
        }
      }

      let emailStatus: "queued" | "skipped_test" | "failed" = "failed";
      if (isTestAddress(email)) {
        emailStatus = "skipped_test";
      } else {
        const roleLabel = ROLE_LABEL[role] ?? "Equipe";
        const greeting = fullName ? `Olá, ${fullName}!` : "Olá!";
        const lines =
          linkKind === "entry"
            ? [
                greeting,
                "",
                `Você foi convidado para a equipe da ${shop.name} como ${roleLabel}.`,
                pending ? "O convite ainda espera a aprovação dos donos." : "",
                "Toque no link para entrar e criar sua senha (vale por 7 dias):",
                inviteLink,
              ]
            : [
                greeting,
                "",
                pending
                  ? `Você foi convidado para a equipe da ${shop.name} como ${roleLabel}. O convite ainda espera a aprovação dos donos.`
                  : `Você agora faz parte da equipe da ${shop.name} como ${roleLabel}.`,
                "Entre com o seu e-mail e a senha que você já usa:",
                inviteLink,
              ];
        const { data: queued, error: queueError } = await admin.rpc("enqueue_email_message", {
          p_shop_id: barbershopId,
          p_to_email: email,
          p_template_key: "team.invite",
          p_subject: `Convite para a equipe — ${shop.name}`,
          p_body: lines.filter((line, index) => line !== "" || index === 1).join("\n"),
          p_dedupe_key: `${prefix}${last?.id ?? "first"}`,
          p_payload: { role, link_kind: linkKind },
        });
        if (!queueError && !queued) return withoutLink("queued");
        emailStatus = !queueError ? "queued" : "failed";
        if (queueError)
          console.error("invite-shop-admin: e-mail não enfileirado", queueError.message);
      }

      return { email_status: emailStatus, invite_link: inviteLink, link_kind: linkKind };
    };

    if (existingMember) {
      if (asAccountManager || !body.member_id || !body.expected_email) return forbidden();
      const { data: member, error: memberError } = await admin
        .from("shop_members")
        .select("id,user_id,role,staff_id")
        .eq("id", body.member_id)
        .eq("barbershop_id", shop.id)
        .eq("active", true)
        .maybeSingle();
      if (memberError || !member || !(member.role in ROLE_LABEL)) return forbidden();
      const { data: account, error: accountError } = await admin.auth.admin.getUserById(
        member.user_id,
      );
      const address = account?.user?.email?.trim().toLowerCase();
      if (accountError || !address || address !== body.expected_email.trim().toLowerCase())
        return forbidden();
      // O papel e o destinatário vêm do vínculo ativo. Nunca devolver uma chave de acesso pelo reenvio.
      const result = await delivery(
        member.user_id,
        address,
        member.role,
        account.user.user_metadata?.must_change_password === true,
        null,
        false,
        body.action === "invite_status",
      );
      if (body.action === "invite_status" && !("last_id" in result))
        return json({ error: "Consulta indisponível." }, 503);
      if ("last_id" in result) return json(result);
      return json({ email_status: result.email_status });
    }
    if (!email) return json({ error: "E-mail obrigatório." }, 400);

    if (!asAccountManager && role === "owner") {
      // Loja sem dono ativo (criada pela plataforma): o primeiro dono entra com 100% (P-06).
      const { count: activeOwners } = await admin
        .from("shop_members")
        .select("id", { count: "exact", head: true })
        .eq("barbershop_id", barbershopId)
        .eq("active", true)
        .in("role", ["owner", "partner"]);
      if (!activeOwners) {
        if (body.ownership_percent != null && ownershipPercent !== 100) {
          return json({ error: "O primeiro dono da barbearia entra com 100%." }, 400);
        }
        ownershipPercent = 100;
      } else if (
        !Number.isFinite(ownershipPercent) ||
        ownershipPercent! <= 0 ||
        ownershipPercent! >= 100
      ) {
        return json({ error: "ownership_percent must be between 0 and 100 for co-owners" }, 400);
      }
    }

    let userId: string | null = null;
    let created = false;
    let tempPassword: string | null = null;
    // Conta de um convite anterior que ainda não trocou a senha temporária também recebe link.
    let stillTemporary = false;

    // Percorre todas as páginas do Auth: acima de 1000 contas o e-mail pode
    // não estar na primeira página.
    const perPage = 1000;
    let existing: { id: string; user_metadata?: Record<string, unknown> } | undefined;
    for (let page = 1; page <= 200; page++) {
      const { data: listed, error: listError } = await admin.auth.admin.listUsers({
        page,
        perPage,
      });
      if (listError) return json({ error: listError.message }, 500);
      existing = listed.users.find((u) => u.email?.toLowerCase() === email);
      if (existing || listed.users.length < perPage) break;
    }

    if (existing) {
      userId = existing.id;
      stillTemporary = existing.user_metadata?.must_change_password === true;
    } else {
      const { data: createdUser, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        // Senha temporária repassada à mão: o app pede uma senha própria no primeiro acesso
        // (src/lib/auth/password-change.ts).
        user_metadata: {
          ...(fullName ? { full_name: fullName } : {}),
          must_change_password: true,
        },
      });
      if (createError || !createdUser.user) {
        return json({ error: createError?.message ?? "Failed to create user" }, 400);
      }
      userId = createdUser.user.id;
      created = true;
      tempPassword = password;
    }

    // Só define o nome global do perfil em conta criada agora. Em conta que já
    // existia, o nome é do próprio usuário; o nome na loja vai em p_display_name.
    if (fullName && created) {
      await admin.from("profiles").update({ full_name: fullName }).eq("id", userId);
    }

    if (asAccountManager) {
      const { data: amMembership } = await admin
        .from("memberships")
        .select("id")
        .eq("user_id", userId)
        .eq("role", "account_manager")
        .maybeSingle();
      if (!amMembership) {
        const { error: memError } = await admin.from("memberships").insert({
          user_id: userId,
          barbershop_id: null,
          role: "account_manager",
        });
        if (memError) {
          if (created) await admin.auth.admin.deleteUser(userId);
          return json({ error: memError.message }, 400);
        }
      }

      const { error: assignError } = await admin.from("account_manager_shops").upsert(
        {
          user_id: userId,
          barbershop_id: barbershopId,
          can_view_dashboard: body.can_view_dashboard === true,
          assigned_by: user.id,
        },
        { onConflict: "user_id,barbershop_id" },
      );
      if (assignError) {
        if (created) await admin.auth.admin.deleteUser(userId);
        return json({ error: assignError.message }, 400);
      }

      return json({
        ok: true,
        user_id: userId,
        email,
        barbershop: shop,
        created,
        temporary_password: tempPassword,
        role: "account_manager",
        can_view_dashboard: body.can_view_dashboard === true,
      });
    }

    // Admin/gerente aplicam direto; dono usa shop_add_member (pode ficar pending em sociedade igualitária).
    const rpcName =
      isPlatformAdmin || isShopAccountManager ? "platform_add_shop_member" : "shop_add_member";
    const memberArgs: Record<string, unknown> = {
      p_shop_id: barbershopId,
      p_user_id: userId,
      p_role: role,
      p_ownership_percent: ownershipPercent,
      p_display_name: fullName,
    };
    const { data: memberResult, error: memberError } = await userClient.rpc(rpcName, {
      ...memberArgs,
      ...(staffId ? { p_staff_id: staffId } : {}),
    });
    // Nunca repetir sem a ficha escolhida. Isso criaria uma segunda agenda.
    if (memberError) {
      if (created) await admin.auth.admin.deleteUser(userId);
      return json({ error: memberError.message, hint: memberError.hint ?? undefined }, 400);
    }

    const status =
      typeof memberResult === "object" && memberResult && "status" in memberResult
        ? (memberResult as { status?: string }).status
        : "applied";
    const pending = status === "pending";

    const deliveryResult = defer
      ? withoutLink("deferred")
      : await delivery(userId, email, role, created || stillTemporary, fullName, pending).catch(
          () => withoutLink("failed"),
        );

    return json({
      ok: true,
      user_id: userId,
      email,
      barbershop: shop,
      created,
      temporary_password: defer ? null : tempPassword,
      role,
      ownership_percent: ownershipPercent,
      status: status ?? "applied",
      member_result: memberResult,
      ...deliveryResult,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return json({ error: message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
