import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { recuperarModulosDaVitrine } from "./recuperar-vitrine.ts";

function ensaio(
  caminho = "/",
  opcoes: {
    dominio?: string;
    status?: number;
    tipo?: string;
    sair?: boolean;
    online?: boolean;
  } = {},
) {
  const origem = "https://" + (opcoes.dominio ?? "externabarbearia.aurset.app");
  const url = new URL(caminho, origem);
  const pedidos: string[] = [];
  let recargas = 0;
  const mem = new Map<string, string>();
  const location = {
    href: url.href,
    origin: origem,
    hostname: url.hostname,
    pathname: url.pathname,
    reload: () => {
      recargas++;
    },
  };
  const env = {
    window: { location },
    navigator: { onLine: opcoes.online ?? true },
    URL,
    AbortSignal,
    Error,
    document: {
      querySelectorAll: () =>
        [
          "/assets/loja.js",
          "https://outra.example/assets/a.js",
          "/conta/dados",
          "/assets/equipe.js",
        ].map((href) => ({ href })),
    },
    sessionStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => mem.set(k, v),
    },
    fetch: async (u: URL) => {
      pedidos.push(u.pathname);
      if (opcoes.sair) location.href = origem + "/app?tab=agendar";
      return new Response("export default 1;", {
        status: opcoes.status ?? 200,
        headers: { "Content-Type": opcoes.tipo ?? "application/javascript" },
      });
    },
  };
  const abrir = (msg = "Importing a module script failed.") =>
    runInNewContext(
      "(" +
        recuperarModulosDaVitrine.toString() +
        ")(new Error(" +
        JSON.stringify(msg) +
        "),'aurset.app')",
      env,
    );
  return { abrir, pedidos, recargas: () => recargas };
}

test("após falha de importação, revalida apenas os módulos públicos da loja e recarrega uma vez", async () => {
  const e = ensaio();
  await Promise.all([e.abrir(), e.abrir()]);
  await e.abrir();
  assert.deepEqual(e.pedidos, ["/assets/loja.js", "/assets/equipe.js"]);
  assert.equal(e.recargas(), 1);
});

test("erro de rede, acesso recusado ou resposta HTML preservam a página e evitam recargas sucessivas", async () => {
  for (const opcoes of [
    { status: 403 },
    { status: 503 },
    { tipo: "text/html" },
    { sair: true },
    { online: false },
  ]) {
    const e = ensaio("/", opcoes);
    await e.abrir();
    await e.abrir();
    assert.equal(e.recargas(), 0);
  }
});

test("a recuperação é exclusiva da vitrine e de falhas no carregamento de módulos", async () => {
  for (const e of [
    ensaio("/app?tab=agendar"),
    ensaio("/auth"),
    ensaio("/", { dominio: "aurset.app" }),
  ]) {
    await e.abrir();
    assert.deepEqual(e.pedidos, []);
    assert.equal(e.recargas(), 0);
  }
  const e = ensaio();
  await e.abrir("Sem horários disponíveis");
  assert.deepEqual(e.pedidos, []);
});
