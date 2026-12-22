import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { prepararEntradaInstalada } from "./standalone.ts";

type Opcoes = {
  instalada?: boolean;
  dominio?: string;
  referencia?: string;
  navegacao?: string;
  estado?: string;
  chaves?: string[];
};

function abrir(caminho: string, opcoes: Opcoes = {}) {
  const dominio = opcoes.dominio ?? "externabarbearia.aurset.app";
  const endereco = new URL(caminho, "https://" + dominio);
  let destino: string | undefined;
  let espera = false;
  runInNewContext("(" + prepararEntradaInstalada.toString() + ")('aurset.app', 'retorno')", {
    window: {
      location: {
        hostname: dominio,
        pathname: endereco.pathname,
        search: endereco.search,
        hash: endereco.hash,
        replace: (alvo: string) => {
          destino = alvo;
        },
      },
    },
    document: {
      readyState: opcoes.estado ?? "loading",
      referrer: opcoes.referencia ?? "",
      documentElement: {
        getAttribute: () => (opcoes.instalada === false ? null : "sim"),
        setAttribute: (chave: string) => {
          if (chave === "data-resolver-entrada") espera = true;
        },
      },
    },
    performance: { getEntriesByType: () => [{ type: opcoes.navegacao ?? "navigate" }] },
    localStorage: {
      getItem: (chave: string) => (opcoes.chaves?.includes(chave) ? "guardado" : null),
    },
  });
  return { destino, espera };
}

test("ícone antigo abre a vitrine no subdomínio e no domínio próprio da loja", () => {
  for (const dominio of ["externabarbearia.aurset.app", "minhabarbearia.example"]) {
    assert.equal(abrir("/app", { dominio }).destino, "/");
    assert.equal(abrir("/app", { dominio, instalada: false }).destino, undefined);
  }
  for (const dominio of ["aurset.app", "localhost", "127.0.0.1"]) {
    assert.equal(abrir("/app", { dominio }).destino, undefined);
  }
});

test("reservas, toques em avisos, login e navegação interna mantêm seu destino", () => {
  for (const link of [
    "/",
    "/app?tab=agendar",
    "/app?barber=tiago",
    "/app?tab=reservas&reserva=1",
    "/app#bc-toque=123",
    "/app?origem=aviso",
    "/avisos/toque?t=123",
    "/auth/retorno",
    "/shop",
  ]) {
    assert.equal(abrir(link).destino, undefined, link);
  }
  for (const opcoes of [
    { referencia: "https://externabarbearia.aurset.app/" },
    { navegacao: "reload" },
    { navegacao: "back_forward" },
    { estado: "complete" },
  ]) {
    assert.equal(abrir("/app", opcoes).destino, undefined);
  }
});

test("uma sessão da loja não esconde a vitrine durante a abertura pelo ícone ou Safari", () => {
  const chaves = ["sb-supabasebeauty-auth-token"];
  for (const instalada of [false, true]) {
    assert.deepEqual(abrir("/", { instalada, chaves }), { destino: undefined, espera: false });
  }
  assert.equal(abrir("/", { chaves: ["retorno"] }).espera, true);
  assert.equal(abrir("/", { instalada: false, chaves: ["retorno"] }).espera, false);
  assert.equal(abrir("/", { dominio: "aurset.app", chaves }).espera, true);
});

test("a entrada instalada respeita os links do site em domínio próprio e no subdomínio", () => {
  for (const dominio of ["estudio.aurset.app", "estudio.example"]) {
    const chaves = ["sb-supabasebeauty-auth-token"];
    assert.equal(abrir("/app", { dominio, chaves }).destino, "/");
    for (const link of [
      "/renato",
      "/app?tab=agendar&barber=renato&service=corte",
      "/auth?next=%2Fapp%3Ftab%3Dagendar",
      "/avisos/toque?t=demonstracao",
    ]) {
      assert.equal(abrir(link, { dominio, chaves }).destino, undefined);
    }
  }
});
