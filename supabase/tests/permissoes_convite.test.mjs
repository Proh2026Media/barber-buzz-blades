// Executa a entrada real da função com clientes simulados, sem acesso a rede nem envio de convite.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";

const texto = readFileSync(
  new URL("../functions/invite-shop-admin/index.ts", import.meta.url),
  "utf8",
);
const codigo = stripTypeScriptTypes(texto.replace(/^import .*supabase-js.*;$/m, ""));
const dono = {
  role: "owner",
  permissions: { individual_access: true, minority_read_only: false, manage_team: true },
};

async function ensaiar({
  dados = dono,
  admin = false,
  gerente = false,
  convidarGerente = false,
  falha = false,
}) {
  let handler;
  const acessos = [];
  const usuario = {
    auth: { getUser: async () => ({ data: { user: { id: "gestao" } } }) },
    rpc: async (nome, args) => {
      if (nome === "is_platform_admin") return { data: admin };
      assert.equal(args.p_shop_id, "a");
      if (nome === "is_account_manager_of") return { data: gerente };
      assert.equal(nome, "get_my_shop_permissions");
      return falha ? { error: { code: "42501" } } : { data: dados };
    },
  };
  const servico = {
    from(alvo) {
      acessos.push(alvo);
      return this;
    },
    select() {
      return this;
    },
    eq() {
      return this;
    },
    // Loja fictícia inexistente para parar antes de qualquer escrita, mesmo no caso autorizado.
    maybeSingle: async () => ({ data: null }),
    auth: {
      admin: {
        listUsers() {
          acessos.push("usuarios");
          throw new Error("Consulta indevida");
        },
      },
    },
  };
  runInNewContext(codigo, {
    Response,
    crypto,
    createClient: (_, k) => (k === "SUPABASE_ANON_KEY" ? usuario : servico),
    Deno: {
      env: { get: (chave) => chave },
      serve: (fn) => {
        handler = fn;
      },
    },
  });
  const r = await handler(
    new Request("https://example.invalid/convite", {
      method: "POST",
      headers: { Authorization: "Bearer ficticio" },
      body: JSON.stringify({
        barbershop_id: "a",
        email: "equipe@example.invalid",
        as_account_manager: convidarGerente,
      }),
    }),
  );
  return [r.status, acessos];
}
for (const [nome, opcoes] of Object.entries({
  minoritário: {
    dados: { ...dono, permissions: { ...dono.permissions, minority_read_only: true } },
  },
  "equipe bloqueada": {
    dados: { ...dono, permissions: { ...dono.permissions, manage_team: false } },
  },
  "parceiro com edição de perfis": { dados: { ...dono, role: "associate" } },
  "contratado com edição de perfis": { dados: { ...dono, role: "employee" } },
  "base sem versão individual": { dados: { role: "owner", permissions: { manage_team: true } } },
  "falha na autorização": { falha: true },
  "dono convidando gerente da plataforma": { convidarGerente: true },
  "gerente nomeando outro gerente": { gerente: true, convidarGerente: true },
})) {
  test("Convite barrado antes de consultar a loja e as contas · " + nome, async () => {
    assert.deepEqual(await ensaiar(opcoes), [403, []]);
  });
}
for (const [nome, opcoes] of Object.entries({
  "dono autorizado": {},
  "sócio equiparado": { dados: { ...dono, role: "partner" } },
  "gerente da loja": { gerente: true },
  "admin da plataforma": { admin: true, convidarGerente: true },
})) {
  test("Convite autorizado a consultar a loja · " + nome, async () => {
    assert.deepEqual(await ensaiar(opcoes), [404, ["barbershops"]]);
  });
}
