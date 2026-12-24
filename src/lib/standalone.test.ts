import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { destaOrigem, observarConvite } from "./pwa-install.ts";
import { prepararEntradaInstalada, profissionalDoManifesto } from "./standalone.ts";

test("a instalação só usa o profissional resolvido pela rota pública, mesmo após recalcular a identidade", () => {
  const context = { perfil: { profissional: { slug: "renato" } } };
  const perfil = { routeId: "/$barberSlug", context };
  assert.equal(profissionalDoManifesto([{ routeId: "__root__" }, perfil]), "renato");
  assert.equal(
    profissionalDoManifesto([{ routeId: "/$barberSlug", context: { missingInShop: "loja" } }]),
    undefined,
  );
  assert.equal(profissionalDoManifesto([{ routeId: "/", context }]), undefined);
});

type Opcoes = {
  aoMarcar?: (chave: string) => void;
  instalada?: boolean;
  dominio?: string;
  servidor?: string;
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
  runInNewContext(
    "(" + prepararEntradaInstalada.toString() + ")('aurset.app', 'retorno', servidor)",
    {
      servidor: opcoes.servidor,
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
            opcoes.aoMarcar?.(chave);
            if (chave === "data-resolver-entrada") espera = true;
          },
        },
      },
      performance: { getEntriesByType: () => [{ type: opcoes.navegacao ?? "navigate" }] },
      localStorage: {
        getItem: (chave: string) => (opcoes.chaves?.includes(chave) ? "guardado" : null),
      },
    },
  );
  return { destino, espera };
}

test("oculta a página recebida de outro domínio até resolver a loja certa, sem mudar a URL", () => {
  for (const instalada of [false, true]) {
    for (const dominio of ["externabarbearia.aurset.app", "estudio.example"]) {
      assert.deepEqual(abrir("/", { dominio, instalada, servidor: "aurset.app" }), {
        destino: undefined,
        espera: true,
      });
      assert.equal(abrir("/", { dominio, instalada, servidor: dominio }).espera, false);
      assert.equal(
        abrir("/?origem=link", { dominio, instalada, servidor: "outra.aurset.app" }).espera,
        true,
      );
      assert.equal(abrir("/tiago", { dominio, instalada, servidor: "aurset.app" }).espera, false);
    }
  }
});

test("a marca recebida de outro domínio fica oculta também no link do profissional", () => {
  const marcadores = new Set<string>();
  const aoMarcar = (chave: string) => marcadores.add(chave);
  abrir("/tiago", { servidor: "aurset.app", aoMarcar });
  assert.ok(marcadores.has("data-dominio-loja"));
  assert.ok(marcadores.has("data-corrigir-dominio"));
  assert.ok(!marcadores.has("data-resolver-entrada"));
  marcadores.clear();
  abrir("/", { dominio: "aurset.app", servidor: "aurset.app", aoMarcar });
  assert.ok(!marcadores.has("data-dominio-loja"));
  assert.ok(!marcadores.has("data-corrigir-dominio"));
});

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

test("o anúncio de um aplicativo só vale para o manifesto da própria loja", () => {
  const origem = "https://loja-a.aurset.app";
  const url = "/identidade/manifesto?dominio=loja-a.aurset.app";
  const app = { platform: "webapp", id: origem + "/", url };
  assert.ok(destaOrigem(app, origem));
  assert.ok(destaOrigem({ platform: "webapp", url }, origem));
  assert.ok(!destaOrigem({ ...app, platform: "play" }, origem));
  assert.ok(!destaOrigem({ ...app, url: "/outro" }, origem));
  assert.ok(!destaOrigem({ ...app, url: url.replace("loja-a", "loja-b") }, origem));
  assert.ok(!destaOrigem(app, "https://loja-b.aurset.app"));
});

test("a instalação fecha o convite em definitivo mesmo se uma consulta anterior terminar depois", async (t) => {
  const origem = "https://loja-a.aurset.app";
  const janela = new EventTarget();
  const documento = new EventTarget();
  const local = new Map<string, string>();
  const navegador = {
    userAgent: "Android",
    standalone: false,
    getInstalledRelatedApps: async (): Promise<{ platform: string; id: string }[]> => [],
  };
  for (const [chave, valor] of Object.entries({
    window: janela,
    document: documento,
    location: { origin: origem },
    navigator: navegador,
    localStorage: {
      getItem: (k: string) => local.get(k),
      setItem: (k: string, v: string) => local.set(k, v),
    },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, chave);
    Object.defineProperty(globalThis, chave, { configurable: true, value: valor });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, chave, original);
      else Reflect.deleteProperty(globalThis, chave);
    });
  }
  let visivel = false;
  const observar = () =>
    observarConvite((convite) => {
      visivel = !!convite;
    });
  const oferecer = async () => {
    janela.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true }));
    await new Promise<void>((resolve) => setImmediate(resolve));
  };
  for (const caso of ["instalado", "safari", "detectado", "novo"]) {
    navegador.standalone = caso === "instalado";
    navegador.userAgent = caso === "safari" ? "iPhone" : "Android";
    navegador.getInstalledRelatedApps = async () =>
      caso === "detectado" ? [{ platform: "webapp", id: origem + "/" }] : [];
    const parar = observar();
    assert.equal(visivel, false);
    await oferecer();
    assert.equal(visivel, caso === "novo", caso);
    if (caso === "novo") {
      let concluir!: (apps: []) => void;
      const consulta = new Promise<[]>((resolve) => {
        concluir = resolve;
      });
      navegador.getInstalledRelatedApps = () => consulta;
      janela.dispatchEvent(new Event("pageshow"));
      janela.dispatchEvent(new Event("appinstalled"));
      concluir([]);
      await oferecer();
      assert.equal(visivel, false);
    }
    parar();
  }
});
