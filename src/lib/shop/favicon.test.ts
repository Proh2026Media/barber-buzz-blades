import assert from "node:assert/strict";
import test from "node:test";
import { applyShopFavicon, enderecoDoIcone } from "./favicon.ts";

test("applyShopFavicon is a no-op without document (SSR-safe)", () => {
  assert.equal(typeof applyShopFavicon, "function");
  assert.doesNotThrow(() => applyShopFavicon("https://example.com/logo.png"));
  assert.doesNotThrow(() => applyShopFavicon(null));
});

// Exercita a rota real com dados de identidade fictícios. O Vite resolve os mesmos módulos WASM do servidor.
test("ícones da loja preservam pontas da arte, proporção e área segura no manifesto e no iPhone", async (t) => {
  const { createServer } = await import("vite");
  const { decode } = await import("fast-png");
  const api = "https://supabase-barbearia.proh.media";
  const servidor = await createServer({
    define: { "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(api) },
    configFile: false,
    server: { middlewareMode: true, ws: false, watch: null },
    appType: "custom",
    logLevel: "silent",
  });
  t.after(() => servidor.close());
  const { shopIdentity } = await servidor.ssrLoadModule("/src/lib/shop/installation.ts");
  const antiga = process.env.SUPABASE_URL;
  process.env.SUPABASE_URL = api;
  t.after(() => {
    if (antiga === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = antiga;
  });
  const endereco = (rota: string) => new URL(rota, "https://marca-ficticia.aurset.app");
  const loja = {
    shop_id: "loja-de-teste",
    shop_name: "Marca fictícia",
    logo_url: api + "/storage/v1/object/public/barbershop-logos/loja-de-teste/logo",
    logo_background_color: "#000000",
  };
  let respostaDoArquivo = 200;
  let arquivoForaDoAr = false;
  let lojaAtiva = true;
  let arte: BodyInit =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 40"><rect width="20" height="40" fill="white"/></svg>';
  let tipo = "image/svg+xml";
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    if (url.pathname.includes("/rpc/")) return Response.json(lojaAtiva ? loja : null);
    if (arquivoForaDoAr) throw new TypeError("Arquivo indisponível");
    return new Response(arte, { status: respostaDoArquivo, headers: { "Content-Type": tipo } });
  });
  const manifesto = await (await shopIdentity(endereco("/identidade/manifesto"))).json();
  assert.equal(manifesto.start_url, "/");
  assert.equal(manifesto.scope, "/");
  assert.equal(manifesto.id, "/");
  const perfil = await (
    await shopIdentity(endereco("/identidade/manifesto?profissional=ana-silva"))
  ).json();
  assert.equal(perfil.start_url, "/ana-silva");
  for (const [app, caminho] of [
    [manifesto, "/"],
    [perfil, "/ana-silva"],
  ] as const) {
    const [relacao] = app.related_applications;
    assert.equal(relacao.platform, "webapp");
    assert.equal(relacao.id, endereco(caminho).href);
    const declaracao = endereco(relacao.url);
    assert.equal(declaracao.pathname, "/identidade/manifesto");
    assert.equal(declaracao.searchParams.get("dominio"), endereco("/").hostname);
    assert.equal(declaracao.searchParams.get("profissional"), caminho.slice(1) || null);
  }
  assert.equal(perfil.id, "/ana-silva");
  assert.equal(perfil.scope, "/");
  const invalido = await (
    await shopIdentity(endereco("/identidade/manifesto?profissional=//outro.test"))
  ).json();
  assert.equal(invalido.start_url, "/");
  const { marcaDaPagina } = await servidor.ssrLoadModule("/src/lib/shop/marca-da-pagina.ts");
  const dominio = endereco("/").hostname;
  const marca = marcaDaPagina(dominio, manifesto.name, manifesto.aurset_marca);
  assert.equal(marca.logo, loja.logo_url);
  const { enderecoPublicoDaLogo, enderecoDaFotoDeServico } = await servidor.ssrLoadModule(
    "/src/lib/shop/logo-publica.ts",
  );
  const antigo = "https://supabasebeauty.contheiner.digital";
  const arquivo = "/storage/v1/object/public/barbershop-logos/loja-de-teste/logo";
  const versao = "?v=15";
  assert.equal(enderecoPublicoDaLogo(antigo + arquivo + versao, api), api + arquivo + versao);
  for (const preservar of [
    "https://outra.example" + arquivo,
    antigo + "/storage/v1/object/sign/barbershop-logos/loja/logo",
    antigo + arquivo.replace("barbershop-logos", "barbershop-fonts"),
    antigo + arquivo.replace("barbershop-logos/loja-de-teste", "barbershop-logos/../privado"),
    "blob:https://loja.example/previa",
    "data:image/png;base64,AA==",
  ])
    assert.equal(enderecoPublicoDaLogo(preservar, api), preservar);
  const foto = "/storage/v1/object/public/barbershop-services/loja-de-teste/corte.webp?v=26";
  assert.equal(enderecoDaFotoDeServico(antigo + foto, api), api + foto);
  assert.equal(enderecoPublicoDaLogo(antigo + foto, api), antigo + foto);
  for (const preservar of [
    antigo + arquivo,
    antigo + foto.replace("/public/", "/sign/"),
    antigo + foto.replace("/loja-de-teste/", "/../privado/"),
    "https://outra.example" + foto,
    "/images/servicos-modelo/corte.webp",
  ])
    assert.equal(enderecoDaFotoDeServico(preservar, api), preservar);
  const logoAnterior = loja.logo_url;
  loja.logo_url = antigo + arquivo + versao;
  const legado = await (await shopIdentity(endereco("/identidade/manifesto"))).json();
  assert.equal(legado.aurset_marca.logo, api + arquivo + versao);
  loja.logo_url = logoAnterior;

  assert.match(marca.selo, /^data:image\/svg\+xml/);
  assert.equal(marcaDaPagina("outra.aurset.app", manifesto.name, manifesto.aurset_marca), null);
  const semLogo = marcaDaPagina(dominio, manifesto.name, { ...manifesto.aurset_marca, logo: null });
  assert.deepEqual(semLogo, { ...marca, logo: null });
  assert.equal(
    marcaDaPagina(dominio, manifesto.name, { ...manifesto.aurset_marca, logo: "endereco invalido" })
      .logo,
    null,
  );
  assert.deepEqual(
    manifesto.icons.map((i: { sizes: string; purpose: string }) => [i.sizes, i.purpose]),
    [
      ["192x192", "any"],
      ["192x192", "maskable"],
      ["512x512", "any"],
      ["512x512", "maskable"],
    ],
  );

  async function conferir(src: string, lado: number, mascara: boolean, proporcao: number) {
    const resposta = await shopIdentity(endereco(src));
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get("Content-Type"), "image/png");
    const { data, width, height, channels } = decode(new Uint8Array(await resposta.arrayBuffer()));
    assert.equal(width, lado);
    assert.equal(height, lado);
    let xmin = lado,
      ymin = lado,
      xmax = -1,
      ymax = -1;
    for (let y = 0; y < lado; y++) {
      for (let x = 0; x < lado; x++) {
        if (data[(y * lado + x) * channels] < 128) continue;
        assert.ok(
          Math.hypot(x + 0.5 - lado / 2, y + 0.5 - lado / 2) <= lado * (mascara ? 0.4 : 0.5),
        );
        xmin = Math.min(x, xmin);
        xmax = Math.max(x, xmax);
        ymin = Math.min(y, ymin);
        ymax = Math.max(y, ymax);
      }
    }
    assert.ok(xmax > xmin && ymax > ymin);
    assert.ok(Math.abs((xmax - xmin + 1) / (ymax - ymin + 1) - proporcao) < 0.06);
    assert.ok(Math.abs(xmax + xmin - (lado - 1)) <= 2 && Math.abs(ymax + ymin - (lado - 1)) <= 2);
  }

  for (const icone of manifesto.icons) {
    await conferir(icone.src, Number(icone.sizes.split("x")[0]), icone.purpose === "maskable", 0.5);
  }
  await conferir("/apple-touch-icon.png", 180, false, 0.5);
  const atalho = enderecoDoIcone(dominio, loja.logo_url + "?v=15", 180);
  const link = new URL(atalho, "https://aurset.app");
  assert.equal(link.pathname, "/identidade/icone");
  assert.equal(link.searchParams.get("dominio"), dominio);
  assert.equal(link.searchParams.get("v"), "15");
  await conferir(link.href, 180, false, 0.5);
  await conferir("/identidade/icone?tamanho=32", 32, false, 0.5);
  // WEBP quadrado branco em fundo preto: os quatro vértices precisam estar dentro da máscara.
  tipo = "image/webp";
  arte = Buffer.from("UklGRh4AAABXRUJQVlA4TBEAAAAvC8ACAAfQ//73v/+BiOh/AAA=", "base64");
  await conferir("/identidade/icone?tamanho=192&mascara=1", 192, true, 1);
  const toque = endereco("/apple-touch-icon.png");
  const imagemValida = await (await shopIdentity(toque)).arrayBuffer();
  async function conferirReserva() {
    const resposta = await shopIdentity(toque);
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get("Content-Type"), "image/png");
    assert.equal(resposta.headers.get("Cache-Control"), "no-store");
    const bytes = await resposta.arrayBuffer();
    assert.notDeepEqual(new Uint8Array(bytes), new Uint8Array(imagemValida));
    const png = decode(new Uint8Array(bytes));
    assert.deepEqual([png.width, png.height], [180, 180]);
    return bytes;
  }
  respostaDoArquivo = 403;
  const seloDaLoja = await conferirReserva();
  respostaDoArquivo = 200;
  arquivoForaDoAr = true;
  assert.deepEqual(await conferirReserva(), seloDaLoja);
  arquivoForaDoAr = false;
  assert.deepEqual(await (await shopIdentity(toque)).arrayBuffer(), imagemValida);

  lojaAtiva = false;
  assert.equal((await shopIdentity(toque)).status, 404);
});

test("a aba mantém o selo da loja se o PNG falhar e recupera a logo quando ela voltar", (t) => {
  const dominio = "loja-ficticia.aurset.app";
  const padrao = enderecoDoIcone(dominio);
  const reserva = "data:image/svg+xml,%3Csvg%2F%3E";
  const atributos = new Map<string, string>([["href", padrao]]);
  const link = {
    dataset: { iconeLoja: padrao, seloLoja: reserva },
    type: "",
    setAttribute: (nome: string, valor: string) => atributos.set(nome, valor),
    getAttribute: (nome: string) => atributos.get(nome),
    hasAttribute: (nome: string) => atributos.has(nome),
    removeAttribute: (nome: string) => atributos.delete(nome),
  };
  const imagens: Imagem[] = [];
  class Imagem {
    naturalWidth = 32;
    naturalHeight = 32;
    src = "";
    onload?: () => void;
    onerror?: () => void;
    constructor() {
      imagens.push(this);
    }
  }
  for (const [nome, valor] of Object.entries({
    Image: Imagem,
    document: { head: { querySelector: () => link } },
    window: { location: { hostname: dominio } },
  })) {
    const anterior = Object.getOwnPropertyDescriptor(globalThis, nome);
    Object.defineProperty(globalThis, nome, { configurable: true, value: valor });
    t.after(() =>
      anterior
        ? Object.defineProperty(globalThis, nome, anterior)
        : Reflect.deleteProperty(globalThis, nome),
    );
  }
  applyShopFavicon(null);
  applyShopFavicon(null);
  assert.equal(imagens.length, 1);
  assert.equal(imagens[0].src, padrao);
  imagens[0].onerror?.();
  assert.equal(atributos.get("href"), reserva);
  applyShopFavicon(null);
  imagens[1].onload?.();
  assert.equal(atributos.get("href"), padrao);
  const nova = "https://loja.example/logo?v=2";
  applyShopFavicon(nova);
  imagens[0].onerror?.();
  imagens[2].onload?.();
  assert.equal(atributos.get("href"), enderecoDoIcone(dominio, nova));
  assert.match(atributos.get("href") ?? "", /dominio=loja-ficticia\.aurset\.app&v=2$/);
});
