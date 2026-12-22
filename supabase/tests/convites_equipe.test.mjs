import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";
// O handler executa a lógica real da função num contexto sem fetch. Nenhuma conta ou fila externa.
test("convite adiado, envio posterior, concorrência, autorização e reenvio", async () => {
  let handler;
  const email = "convite-ficticio@example.com";
  let users = [],
    members = [],
    queue = [],
    links = [],
    writes = 0,
    platform = true,
    access = false,
    fail = false,
    paused = false;
  const shop = { id: "a", name: "Barbearia Aurora", slug: "aurora", status: "active" };
  const admin = {
    auth: {
      admin: {
        async listUsers() {
          return { data: { users } };
        },
        async createUser(row) {
          const user = { id: "u1", ...row };
          users.push(user);
          return { data: { user } };
        },
        async getUserById(id) {
          return { data: { user: users.find((u) => u.id === id) } };
        },
      },
    },
    from(table) {
      assert(["barbershops", "email_outbox", "shop_members", "shop_invite_links"].includes(table));
      const checks = [];
      return {
        select() {
          return this;
        },
        eq(k, v) {
          checks.push((row) => row[k] === v);
          return this;
        },
        like(k, v) {
          checks.push((row) => row[k].startsWith(v.slice(0, -1)));
          return this;
        },
        order() {
          return this;
        },
        limit() {
          return this;
        },
        async maybeSingle() {
          const source = {
            barbershops: [
              { ...shop, status: paused ? "suspended" : "active" },
              { ...shop, id: "b" },
            ],
            email_outbox: [...queue].reverse(),
            shop_members: members,
          }[table];
          return { data: source.find((row) => checks.every((f) => f(row))) || null };
        },
        async insert(body) {
          assert.equal(table, "shop_invite_links");
          links.push(body);
          return {};
        },
      };
    },
    async rpc(fn, params) {
      assert.equal(fn, "enqueue_email_message");
      assert.equal(params.p_to_email, email);
      if (fail) return { error: { message: "falha simulada" } };
      if (queue.some((q) => q.dedupe_key === params.p_dedupe_key)) return { data: null };
      const id = "q" + (queue.length + 1);
      queue.push({
        ...params,
        barbershop_id: params.p_shop_id,
        id,
        template_key: params.p_template_key,
        status: "pending",
        dedupe_key: params.p_dedupe_key,
        created_at: new Date().toISOString(),
      });
      return { data: id };
    },
  };
  const auth = {
    auth: {
      async getUser() {
        return { data: { user: { id: "owner" } } };
      },
    },
    async rpc(fn, p) {
      if (fn === "is_platform_admin") return { data: platform };
      if (fn === "is_account_manager_of") return { data: false };
      if (fn === "get_my_shop_permissions")
        return {
          data: {
            role: "owner",
            permissions: {
              individual_access: true,
              minority_read_only: !access,
              manage_team: access,
            },
          },
        };
      assert.equal(fn, "platform_add_shop_member");
      writes++;
      members = [
        {
          id: "m1",
          user_id: p.p_user_id,
          staff_id: p.p_staff_id,
          role: p.p_role,
          barbershop_id: p.p_shop_id,
          active: true,
        },
      ];
      return { data: { status: "applied" } };
    },
  };
  const code = readFileSync("supabase/functions/invite-shop-admin/index.ts", "utf8").replace(
    /^import[^\n]+/,
    "",
  );
  runInNewContext(stripTypeScriptTypes(code), {
    crypto,
    Response,
    Request,
    btoa,
    TextEncoder,
    console: { error() {} },
    createClient: (url, key, opt) => (opt?.global ? auth : admin),
    Deno: {
      env: { get: (k) => (k === "PLATFORM_BASE_HOST" ? "aurset.app" : "x") },
      serve: (fn) => (handler = fn),
    },
  });
  async function call(data, expect = 200, login = true) {
    const res = await handler(
      new Request("https://ficticio.invalid/", {
        method: "POST",
        headers: login ? { Authorization: "Bearer simulado" } : {},
        body: JSON.stringify({ barbershop_id: "a", ...data }),
      }),
    );
    const v = await res.json();
    assert.equal(res.status, expect, JSON.stringify(v));
    return v;
  }
  const add = { action: "defer", role: "associate", staff_id: "ficha", member_email: email };
  await call(add, 401, false);
  platform = false;
  await call(add, 403);
  platform = true;
  const created = await call(add);
  assert.equal(created.email_status, "deferred");
  assert.equal(created.invite_link, null);
  assert.equal(created.temporary_password, null);
  assert.equal(links.length, 0);
  assert.equal(queue.length, 0);
  assert.equal(writes, 1);
  assert.equal(members[0].staff_id, "ficha");
  const status = { action: "invite_status", member_id: "m1", expected_email: email };
  const send = {
    ...status,
    action: "send_invite",
    last_id: null,
    email: "intruso@example.com",
    role: "owner",
  };
  assert.equal((await call(status)).email_status, "none");
  await call({ ...send, barbershop_id: "b" }, 403);
  await call({ ...send, expected_email: "intruso@example.com" }, 403);
  await call({ ...send, member_id: "outra" }, 403);
  paused = true;
  await call(send, 403);
  paused = false;
  members[0].active = false;
  await call(send, 403);
  members[0].active = true;
  platform = false;
  await call(send, 403);
  access = true;
  assert.equal(queue.length, 0);
  assert.equal(links.length, 0);
  const [one, two] = await Promise.all([call(send), call(send)]);
  assert.equal(queue.length, 1);
  assert.equal(one.email_status, "queued");
  assert.equal(two.email_status, "queued");
  assert.equal(one.invite_link, undefined);
  assert.equal(queue[0].p_payload.role, "associate");
  assert.equal(queue[0].p_payload.link_kind, "entry");
  assert(queue[0].p_body.includes("aurora.aurset.app/convite?t="));
  assert.equal((await call(status)).email_status, "queued");
  await call({ ...send, last_id: "q1" });
  assert.equal(queue.length, 1);
  queue[0].status = "sent";
  assert.equal((await call(status)).email_status, "sent");
  assert.equal((await call(send)).email_status, "changed");
  assert.equal(queue.length, 1);
  assert.equal(writes, 1);
  users[0].user_metadata.must_change_password = false;
  const resend = await call({ ...send, last_id: "q1" });
  assert.equal(resend.email_status, "queued");
  assert.equal(queue.length, 2);
  assert.equal(queue[1].p_payload.link_kind, "login");
  assert(!queue[1].p_body.includes("convite?t="));
  queue[1].status = "failed";
  assert.equal((await call(status)).email_status, "uncertain");
  queue[1].smtp_started = false;
  assert.equal((await call(status)).email_status, "failed");
  fail = true;
  assert.equal((await call({ ...send, last_id: "q2" })).email_status, "failed");
  fail = false;
  assert.equal(writes, 1);
  assert.equal(users.length, 1);
  platform = true;
  assert.equal(
    (await call({ role: "associate", staff_id: "ficha", email })).email_status,
    "queued",
  );
  assert.equal(queue.length, 3);
  assert.equal(users.length, 1);
});
