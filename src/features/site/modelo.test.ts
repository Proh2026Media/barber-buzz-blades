import test from "node:test";
import { fecharPorFora } from "./fechar-por-fora.ts";
import assert from "node:assert/strict";
import {
  formatoInicial,
  equipeParaAgendar,
  modelosSite,
  modeloDaEntrada,
  escopoDaFonte,
  dadosIniciais,
  mostrarGesto,
  formatos,
  linkAgenda,
  menuPublico,
  vitrineDeTrabalhos,
  previa,
  totais,
  trabalhos,
  type Editor,
  type Pagina,
  type Pessoa,
  type Linha,
} from "./modelo.ts";

test("a entrada respeita o modelo da loja mesmo pelo ícone e nunca aceita o de outra loja", () => {
  for (const modelo of modelosSite) {
    const pagina = { loja: "loja", modelo, abertura: "agenda", formato: "agenda" };
    assert.equal(modeloDaEntrada(pagina, "loja"), modelo);
    assert.equal(modeloDaEntrada(pagina, "outra"), null);
  }
  assert.equal(modeloDaEntrada(null, "loja"), null);
  assert.equal(modeloDaEntrada({ loja: "loja", modelo: "inválido" }, "loja"), "continua");
  assert.equal(modeloDaEntrada({ loja: null }, null), null);
});

test("títulos seguem a escolha da própria loja, inclusive no link do profissional e no login", () => {
  for (const modelo of modelosSite) {
    const dados = { loja: "loja", modelo, font_scope: "titles" };
    assert.equal(escopoDaFonte(dados, "loja"), "titles");
    assert.equal(escopoDaFonte(dados, "outra"), "header");
    for (const font_scope of [undefined, null, 1, "todos", "header"]) {
      assert.equal(escopoDaFonte({ ...dados, font_scope }, "loja"), "header");
    }
  }
  assert.equal(escopoDaFonte(null, null), "header");
  assert.equal(escopoDaFonte({ loja: "a", agenda: true }, "a"), undefined);
  assert.equal(escopoDaFonte({ loja: "a", agenda: false }, "a"), "header");
  assert.equal(escopoDaFonte({ loja: "a", agenda: true }, "b"), "header");
});

test("cada formato do navegador abre na agenda pelo ícone, até com reserva já existente", () => {
  for (const formato of formatos) {
    const pagina = { loja: "a", formato } as Pagina;
    assert.equal(formatoInicial(pagina, "a", false), formato);
    assert.equal(formatoInicial(pagina, "a", true), "agenda");
    assert.equal(formatoInicial(pagina, "b", false), "agenda");
  }
  assert.equal(formatoInicial(null, "a", false), "agenda");
  assert.equal(
    formatoInicial({ loja: "a", formato: "invalido" } as unknown as Pagina, "a", false),
    "agenda",
  );
});
const siteComEquipe = {
  loja: "loja",
  formato: "integrado",
  agenda: true,
  equipe: [
    { slug: "ana", servicos: [{ id: "corte" }] },
    { slug: "bia", servicos: [{ id: "corte" }, { id: "barba" }] },
  ],
} as Pagina;
const catalogoDaAgenda = {
  loja: "loja",
  profissional: null,
  opcoes: [
    { profissional: "ana", servico: "corte" },
    { profissional: "bia", servico: "corte" },
    { profissional: "bia", servico: "barba" },
  ],
};

test("Nossa equipe filtra pelo serviço escolhido e volta a oferecer a troca após a seleção", () => {
  const consulta = { ...catalogoDaAgenda, servico: "barba" };
  assert.deepEqual(
    equipeParaAgendar(siteComEquipe, consulta)?.map((p) => p.slug),
    ["bia"],
  );
  assert.equal(
    equipeParaAgendar(siteComEquipe, { ...consulta, profissional: "bia" }),
    siteComEquipe.equipe,
  );
  assert.equal(equipeParaAgendar(siteComEquipe, catalogoDaAgenda), siteComEquipe.equipe);
});

test("o seletor da agenda continua disponível se faltar algum perfil agendável na vitrine", () => {
  for (const equipe of [
    [],
    siteComEquipe.equipe.slice(0, 1),
    siteComEquipe.equipe.map((p) => ({ ...p, servicos: [] })),
  ]) {
    assert.equal(equipeParaAgendar({ ...siteComEquipe, equipe }, catalogoDaAgenda), null);
  }
  assert.equal(equipeParaAgendar(siteComEquipe, null), null);
  assert.equal(equipeParaAgendar(siteComEquipe, { ...catalogoDaAgenda, opcoes: [] }), null);
});

test("só o site integrado daquela unidade pode usar os cartões como seletor", () => {
  assert.equal(equipeParaAgendar(siteComEquipe, catalogoDaAgenda, "ana"), null);
  assert.equal(equipeParaAgendar(siteComEquipe, { ...catalogoDaAgenda, loja: "outra" }), null);
  assert.equal(equipeParaAgendar({ ...siteComEquipe, agenda: false }, catalogoDaAgenda), null);
  for (const formato of ["agenda", "site"] as const) {
    assert.equal(equipeParaAgendar({ ...siteComEquipe, formato }, catalogoDaAgenda), null);
  }
});

test("link de um profissional não aceita um trabalho de outro nem abre seleção de colegas", () => {
  assert.equal(linkAgenda({ barber: "outra", service: "2" }, "ana"), "/app?tab=agendar&barber=ana");
  assert.equal(
    linkAgenda({ barber: "ana", service: "1" }, "ana"),
    "/app?tab=agendar&barber=ana&service=1",
  );
  assert.equal(linkAgenda(), "/app?tab=agendar");
});
test("a prévia respeita herança, os dois interruptores e a restrição geral", () => {
  const e = {
    loja: "a",
    padrao: "integrado",
    equipe: [{ nome: "Profissional" }],
    cadastro: { enabled: true, show_services: true, show_staff: true, show_today: true },
    equipeAgenda: true,
    extras: {},
    formato: null,
  } as unknown as Editor;
  assert.equal(previa(e, e).formato, "integrado");
  assert.equal(previa(e, { ...e, equipeSite: false }).equipe.length, 0);
  assert.equal(previa(e, { ...e, equipeSite: true }).equipe.length, 1);
  assert.equal(previa(e, { ...e, equipeAgenda: false }).agenda, false);
  assert.equal(
    previa({ ...e, cadastro: { ...e.cadastro, show_staff: false } }, { ...e, equipeSite: true })
      .equipe.length,
    0,
  );
});
test("portfólio desaparece ao retirar a oferta e segue o valor vigente", () => {
  const p = {
    servicos: [{ id: "1", centavos: 4400 }],
    extras: {
      portfolio: [
        { foto: "a", servico: "1" },
        { foto: "b", servico: "2" },
      ],
    },
  } as Pessoa;
  assert.equal(trabalhos(p).length, 1);
  assert.equal(trabalhos(p)[0].oferta.centavos, 4400);
  assert.deepEqual(trabalhos({ ...p, servicos: [] }), []);
});
test("duas reservas em uma visita contam uma conversão e sem visitas não há taxa", () => {
  assert.equal(totais([]).taxa, null);
  const dados = [
    { visitas: 350, inicios: 350, convertidas: 180, reservas: 181 },
    { visitas: 650, inicios: 0, convertidas: 0, reservas: 0 },
  ] as Linha[];
  assert.deepEqual(totais(dados), {
    taxa: 0.18,
    visitas: 1000,
    inicios: 350,
    convertidas: 180,
    reservas: 181,
  });
});

test("o catálogo da loja permanece sem os dados dos profissionais ocultos", () => {
  const e = {
    loja: "a",
    padrao: "site",
    cadastro: { enabled: true, show_staff: true, show_services: true, show_today: true },
    equipe: [{ nome: "Ana", slug: "ana" }],
    catalogo: [{ id: "corte", nome: "Corte", centavos: 4500, centavos_max: 5100 }],
    equipeSite: false,
    equipeAgenda: true,
    formato: null,
    extras: {},
  } as unknown as Editor;
  const pagina = previa(e, e);
  assert.equal(pagina.catalogo?.[0].centavos_max, 5100);
  assert.equal(pagina.equipe.length, 0);
  assert.equal(pagina.agenda, true);
  assert.equal(
    previa({ ...e, cadastro: { ...e.cadastro, show_services: false } }, e).catalogo,
    undefined,
  );
  assert.equal(previa(e, { ...e, equipeSite: true }).catalogo, undefined);
});
test("voltar ao formato herdado acompanha a loja, mantendo a exceção individual enquanto configurada", () => {
  const e = {
    loja: "a",
    padrao: "site",
    formato: "agenda",
    cadastro: { enabled: true, show_staff: true, show_services: true, show_today: true },
    perfil: { nome: "Ana" },
    slug: "ana",
    equipeSite: true,
    equipeAgenda: true,
    extras: {},
  } as unknown as Editor;
  assert.equal(previa(e, e).formato, "agenda");
  const volta = { ...e, formato: null };
  assert.equal(previa(e, volta).formato, "site");
  assert.equal(previa({ ...e, padrao: "integrado" }, volta).formato, "integrado");
  assert.deepEqual(
    previa(e, volta).equipe.map((p) => p.slug),
    ["ana"],
  );
});

test("a vitrine respeita a autoria, o serviço ativo e o preço de cada profissional", () => {
  const equipe = [
    {
      slug: "renato",
      servicos: [{ id: "a", centavos: 5500, minutos: 40 }],
      extras: {
        portfolio: [
          { servico: "a", foto: "1" },
          { servico: "b", foto: "removida" },
          { servico: "a", foto: "3" },
        ],
      },
    },
    {
      slug: "vicente",
      servicos: [{ id: "a", centavos: 4500, minutos: 50 }],
      extras: { portfolio: [{ servico: "a", foto: "2" }] },
    },
  ] as unknown as Pessoa[];
  const fotos = vitrineDeTrabalhos(equipe);
  assert.deepEqual(
    fotos.map(({ foto, pessoa, oferta }) => [foto, pessoa.slug, oferta.centavos]),
    [
      ["1", "renato", 5500],
      ["2", "vicente", 4500],
      ["3", "renato", 5500],
    ],
  );
  const pagina = { equipe } as Pagina;
  const [s] = menuPublico(pagina);
  assert.deepEqual([s.centavos, s.centavos_max, s.minutos, s.minutos_max], [4500, 5500, 40, 50]);
  assert.deepEqual(menuPublico(pagina, "renato"), equipe[0].servicos);
  assert.equal(equipe[0].servicos[0].centavos, 5500);
  assert.deepEqual(menuPublico(pagina, "inativo"), []);
  assert.deepEqual(menuPublico({ ...pagina, equipe: [], catalogo: [s] }, "renato"), []);
  assert.deepEqual(vitrineDeTrabalhos([]), []);
});
test("quatro modelos com herança, exceção individual e abertura independente pelo ícone", () => {
  assert.deepEqual(modelosSite, ["continua", "scrooll", "editorial", "galeria"]);
  for (const modelo of modelosSite) {
    const padrao = {
      loja: "a",
      pessoa: "1",
      padrao: "integrado",
      modeloPadrao: modelo,
      aberturaPadrao: "link",
      cadastro: { enabled: true },
      extras: {},
      formato: null,
    } as Editor;
    const dados = dadosIniciais(padrao);
    const pagina = previa(padrao, dados);
    assert.equal(pagina.modelo, modelo);
    assert.equal(formatoInicial(pagina, "a", true), "integrado");
    assert.equal(formatoInicial(pagina, "b", true), "agenda");
    const individual = previa(padrao, { ...dados, modelo: "galeria", abertura: "agenda" });
    assert.equal(individual.modelo, "galeria");
    assert.equal(formatoInicial(individual, "a", true), "agenda");
    assert.equal(formatoInicial(individual, "a", false), "integrado");
  }
});
test("Scrooll separa primeira abertura e link externo de atualização e histórico", () => {
  assert.ok(mostrarGesto(true, "navigate", false));
  assert.ok(mostrarGesto(false, "navigate", true));
  assert.ok(!mostrarGesto(false, "navigate", false));
  assert.ok(!mostrarGesto(true, "reload", true));
  assert.ok(!mostrarGesto(false, "back_forward", true));
});

test("menu e Instagram fecham pelo fundo e preservam toques no conteúdo e nas margens internas", () => {
  let fechamentos = 0;
  const janela = {
    getBoundingClientRect: () => ({ left: 12, top: 20, right: 360, bottom: 380 }),
    close: () => fechamentos++,
  };
  function tocar(clientX: number, clientY: number, target: object = janela) {
    fecharPorFora({ currentTarget: janela, target, clientX, clientY } as unknown as Parameters<
      typeof fecharPorFora
    >[0]);
  }
  tocar(12, 20);
  tocar(360, 380);
  tocar(16, 26);
  tocar(0, 0, {});
  assert.equal(fechamentos, 0);
  tocar(11, 180);
  tocar(361, 180);
  tocar(200, 19);
  tocar(200, 381);
  assert.equal(fechamentos, 4);
});

import { origemVitrine, linkVitrine, faixaDeHora, custoPorPrimeira } from "./aquisicao.ts";
import {
  vitrinePt,
  vitrinePtPT,
  vitrineEs,
  vitrineEn,
} from "../../lib/i18n/inteligencia-vitrine.ts";

test("vitrine descarta texto livre e gera uma campanha com origem permitida", () => {
  const url = linkVitrine("https://teste.example/antigo?utm_source=livre#dados", "google", "a");
  assert.equal(url, "https://teste.example/?via=google&campanha=a");
  assert.deepEqual(origemVitrine(new URL(url).search), { canal: "google", campanha: "a" });
  assert.deepEqual(origemVitrine("?via=livre&campanha=a&utm_source=qualquer"), {
    canal: "sem_marcacao",
    campanha: "geral",
  });
  assert.deepEqual(origemVitrine("?via=indicacao&campanha=nome"), {
    canal: "indicacao",
    campanha: "geral",
  });
});
test("vitrine separa turnos na hora civil da loja e não estima custo sem primeira presença", () => {
  assert.equal(faixaDeHora("11:59"), "manha");
  assert.equal(faixaDeHora("12:00"), "tarde");
  assert.equal(faixaDeHora("18:00"), "noite");
  assert.equal(custoPorPrimeira("19,90", 2), 9.95);
  assert.equal(custoPorPrimeira("19.90", 0), null);
  assert.equal(custoPorPrimeira("-20", 3), null);
  assert.equal(custoPorPrimeira("1e5", 3), null);
});
test("vitrine mantém chaves e variáveis nas traduções", () => {
  const vars = (s: string) => s.match(/\{\w+\}/g)?.sort() ?? [];
  for (const idioma of [vitrinePtPT, vitrineEs, vitrineEn]) {
    assert.deepEqual(Object.keys(idioma).sort(), Object.keys(vitrinePt).sort());
    for (const chave of Object.keys(vitrinePt) as (keyof typeof vitrinePt)[])
      assert.deepEqual(vars(idioma[chave]), vars(vitrinePt[chave]), chave);
  }
});
