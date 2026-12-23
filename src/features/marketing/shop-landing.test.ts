import {
  ilustracaoDoServico,
  lerIlustracoes,
  descricaoDoServico,
  modeloDaFoto,
  modeloDoServico,
  fotoDoModelo,
} from "../../lib/shop/modelos-servico.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_LANDING,
  contatosDaVitrine,
  instagramPublico,
  whatsappPublico,
  resumirServicosDaEquipe,
  servicosAgendaveisDaVitrine,
  cleanLandingConfig,
  endedToday,
  groupHours,
  instagramUrl,
  nextOpeningAfterToday,
  openStateAt,
  sortStaffByAvailability,
  splitClosedToday,
  parseLandingConfig,
  parseLandingData,
  validateLandingConfig,
  weekDayRanges,
  whatsappUrl,
} from "./shop-landing.ts";

test("landing config falls back to defaults", () => {
  assert.deepEqual(parseLandingConfig(null), DEFAULT_LANDING);
  assert.equal(parseLandingConfig({ show_today: false }).show_today, false);
  assert.equal(parseLandingConfig({ show_today: "no" }).show_today, true);
});

test("landing data needs a shop", () => {
  assert.equal(parseLandingData(null), null);
  assert.equal(parseLandingData({ shop: null }), null);
  const data = parseLandingData({
    shop: { id: "s1", name: "Loja", slug: "loja" },
    staff: [{ name: "Ana", free_today: ["10:00", 3, "10:30"] }],
    services: [
      { name: "Corte", icon: "Scissors" },
      { name: "Barba", icon: "" },
    ],
  });
  assert.equal(data?.shop.timezone, "America/Sao_Paulo");
  assert.deepEqual(data?.staff[0].free_today, ["10:00", "10:30"]);
  assert.equal(data?.staff[0].offers_services, true);
  assert.equal(data?.staff[0].min_duration_minutes, null);
  const team = parseLandingData({
    shop: { id: "s1", name: "Loja", slug: "loja" },
    staff: [
      { name: "Ana", free_today: ["18:30"], offers_services: true, min_duration_minutes: 30 },
      { name: "Bia", free_today: [], offers_services: false, min_duration_minutes: null },
    ],
  });
  assert.equal(team?.staff[0].min_duration_minutes, 30);
  assert.equal(team?.staff[1].offers_services, false);
  assert.equal(data?.services[0].icon, "Scissors");
  assert.equal(data?.services[1].icon, null);
});

test("landing validation mirrors the database", () => {
  assert.equal(validateLandingConfig(DEFAULT_LANDING), null);
  assert.equal(validateLandingConfig({ ...DEFAULT_LANDING, instagram: "ab cd" }), "instagram");
  assert.equal(validateLandingConfig({ ...DEFAULT_LANDING, whatsapp: "12" }), "whatsapp");
  assert.equal(validateLandingConfig({ ...DEFAULT_LANDING, headline: "a".repeat(81) }), "length");
  assert.equal(cleanLandingConfig({ ...DEFAULT_LANDING, headline: "  Oi  " }).headline, "Oi");
});

test("open state follows today's hours", () => {
  const today = { date: "", weekday: 1, is_open: true, opens_at: "09:00", closes_at: "19:00" };
  assert.deepEqual(openStateAt(today, "08:30"), { kind: "later", opens: "09:00" });
  assert.deepEqual(openStateAt(today, "12:00"), { kind: "open", until: "19:00" });
  assert.deepEqual(openStateAt(today, "19:00"), { kind: "closed" });
  assert.deepEqual(openStateAt({ ...today, is_open: false }, "12:00"), { kind: "closed" });
});

test("next opening looks at the following days", () => {
  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    is_open: weekday !== 0,
    opens_at: weekday === 6 ? "08:00" : "09:00",
    closes_at: "19:00",
  }));
  assert.deepEqual(nextOpeningAfterToday(week, 1), { inDays: 1, weekday: 2, opens: "09:00" });
  assert.deepEqual(nextOpeningAfterToday(week, 6), { inDays: 2, weekday: 1, opens: "09:00" });
  assert.deepEqual(nextOpeningAfterToday(week, 5), { inDays: 1, weekday: 6, opens: "08:00" });
  assert.equal(
    nextOpeningAfterToday(
      week.map((row) => ({ ...row, is_open: false })),
      1,
    ),
    null,
  );
  const today = { date: "", weekday: 1, is_open: true, opens_at: "09:00", closes_at: "19:00" };
  assert.equal(endedToday(today, "19:00"), true);
  assert.equal(endedToday(today, "18:59"), false);
  assert.equal(endedToday({ ...today, is_open: false }, "20:00"), false);
});

test("horários iguais ficam na mesma linha inclusive em dias intercalados", () => {
  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    is_open: weekday !== 0,
    opens_at: weekday === 6 ? "08:00" : "09:00",
    closes_at: weekday === 6 ? "14:00" : "19:00",
  }));
  const groups = groupHours(week);
  assert.deepEqual(
    groups.map((group) => group.days),
    [[1, 2, 3, 4, 5], [6], [0]],
  );
  assert.equal(groups[2].is_open, false);
  // Quarta sem expediente fica com domingo. Os dias abertos continuam juntos.
  assert.deepEqual(
    groupHours(week.filter((row) => row.weekday !== 3)).map((group) => group.days),
    [[1, 2, 4, 5], [6], [3, 0]],
  );
  // Segunda e domingo fechados vão para o fim mesmo quando segunda abre o calendário.
  assert.deepEqual(
    groupHours(week.filter((row) => row.weekday !== 1)).map((group) => group.days),
    [[2, 3, 4, 5], [6], [1, 0]],
  );
});

test("fechamento excepcional fica separado e conserva juntos os demais dias", () => {
  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    is_open: weekday !== 0,
    opens_at: "09:00",
    closes_at: "19:00",
  }));
  const groups = groupHours(week);
  // Hoje aberto: nada muda.
  assert.equal(splitClosedToday(groups, 3, true), groups);
  const split = splitClosedToday(groups, 3, false);
  assert.deepEqual(
    split.map((group) => group.days),
    [[1, 2, 4, 5, 6], [3], [0]],
  );
  assert.equal(split[1].is_open, false);
  assert.equal(split[0].opens_at, "09:00");
  assert.equal(splitClosedToday(groups, 0, false), groups);
  // Hoje na ponta do grupo: sem grupo vazio.
  assert.deepEqual(
    splitClosedToday(groups, 1, false).map((group) => group.days),
    [[2, 3, 4, 5, 6], [1], [0]],
  );
});

test("a faixa do rótulo representa somente os dias consecutivos do grupo", () => {
  assert.deepEqual(weekDayRanges([1, 2, 4, 5, 6]), [
    [1, 2],
    [4, 6],
  ]);
  assert.deepEqual(weekDayRanges([1, 3, 0]), [
    [1, 1],
    [3, 3],
    [0, 0],
  ]);
  assert.deepEqual(weekDayRanges([6, 0]), [[6, 0]]);
});

test("staff with free slots come first", () => {
  const member = (name: string, free: string[], offers = true) => ({
    name,
    bio: "",
    avatar_url: null,
    booking_slug: name,
    free_today: free,
    offers_services: offers,
    min_duration_minutes: 30,
  });
  const sorted = sortStaffByAvailability([
    member("sem-agenda", [], false),
    member("lotado", []),
    member("tarde", ["15:00"]),
    member("cedo", ["09:30", "16:00"]),
  ]);
  assert.deepEqual(
    sorted.map((item) => item.name),
    ["cedo", "tarde", "lotado", "sem-agenda"],
  );
});

test("contact links are built safely", () => {
  assert.equal(instagramUrl("@barba.cabelo"), "https://instagram.com/barba.cabelo");
  assert.equal(instagramUrl(""), null);
  assert.equal(whatsappUrl("(11) 99999-0000"), "https://wa.me/5511999990000");
  assert.equal(whatsappUrl("+351 912 345 678"), "https://wa.me/351912345678");
  assert.equal(whatsappUrl("123"), null);
});

test("fotos de exemplo respeitam o nome, a escolha explícita e a ilustração exclusiva de cada seção", () => {
  const combo = modeloDoServico("  CABELO + BARBA 💈  ");
  assert.equal(combo?.id, "cabelo-e-barba");
  assert.equal(modeloDoServico("Depilação do nariz com cera")?.id, "depilacao-nasal");
  assert.equal(modeloDoServico("Corte infantil com desenho"), undefined);
  assert.equal(modeloDoServico("Combo Premium"), undefined);
  assert.equal(modeloDaFoto("https://barbearia.example/foto.webp"), undefined);
  assert.ok(combo);
  assert.equal(modeloDaFoto(fotoDoModelo(combo)), combo);
  assert.equal(ilustracaoDoServico("Corte", "glyph:comb"), "glyph:comb");
  assert.equal(ilustracaoDoServico("Corte", "👨🏾‍🦱"), "/images/servicos-modelo/corte.webp");
  assert.equal(ilustracaoDoServico("Ritual", "💈"), "Scissors");
  const secoes = lerIlustracoes({
    loja: "Eye",
    profissional: fotoDoModelo(combo),
    agendamento: null,
    outro: "Smile",
  });
  assert.deepEqual({ ...secoes }, { loja: "Eye", profissional: fotoDoModelo(combo) });
  assert.equal(
    ilustracaoDoServico("Corte", secoes.agendamento),
    "/images/servicos-modelo/corte.webp",
  );
});

test("a descrição da barbearia precede o modelo e serviços desconhecidos mantêm seu texto próprio", () => {
  const traduzir = (chave: string) => "texto " + chave;
  assert.equal(descricaoDoServico("Corte", "  Corte à tesoura.  ", traduzir), "Corte à tesoura.");
  assert.equal(
    descricaoDoServico("Cabelo + Barba", "   ", traduzir),
    "texto modelo.descricao.cabelo-e-barba",
  );
  assert.equal(descricaoDoServico("Pacote pessoal", null, traduzir), "");
  assert.equal(descricaoDoServico("Pacote pessoal", "Duas sessões.", traduzir), "Duas sessões.");
});

test("a ficha só resume os serviços do profissional na loja consultada", () => {
  const catalogo = {
    marca: { id: "externa" },
    opcoes: [
      { profissional: "bia", nome: "Barba" },
      { profissional: "caio", nome: "Barba" },
      { profissional: "caio", nome: " Corte " },
      { profissional: "caio", nome: "Corte" },
      { profissional: "bia", nome: " " },
    ],
  };
  assert.deepEqual(
    [...resumirServicosDaEquipe("externa", catalogo, "pt-BR")],
    [
      ["bia", "Barba"],
      ["caio", "Barba e Corte"],
    ],
  );
  assert.equal(resumirServicosDaEquipe("outra", catalogo, "pt-BR").size, 0);
  assert.equal(resumirServicosDaEquipe("externa", null, "pt-BR").size, 0);
});

test("a ficha aberta inclui todos os serviços do profissional e a compacta resume seis", () => {
  const nomes = ["Barba", "Corte", "Lavagem", "Escova", "Pezinho", "Sobrancelha", "Hidratação"];
  const catalogo = {
    marca: { id: "loja" },
    opcoes: nomes.map((nome) => ({ profissional: "bia", nome })),
  };
  const formato = new Intl.ListFormat("pt-BR");
  assert.equal(
    resumirServicosDaEquipe("loja", catalogo, "pt-BR", Infinity).get("bia"),
    formato.format(nomes),
  );
  assert.equal(
    resumirServicosDaEquipe("loja", catalogo, "pt-BR").get("bia"),
    formato.format(nomes.slice(0, 6)),
  );
});

test("a vitrine vincula serviços pelos IDs públicos da própria loja", () => {
  const barba = {
    name: "Barba",
    description: "Completa",
    icon: null,
    duration_minutes: 30,
    price_cents: 4200,
  };
  const barbeador = { ...barba, description: "Com máquina" };
  const duplicada = { ...barba, id: "outra-barba" };
  const indisponivel = { ...barba, id: "indisponível" };
  const catalogo = {
    marca: { id: "loja" },
    opcoes: [
      { servico: "barba", nome: "Barba", descricao: "Completa" },
      { servico: "barba", nome: "Barba", descricao: "Completa" },
      { servico: "máquina", nome: "Barba", descricao: "Com máquina" },
    ],
  };
  assert.deepEqual(
    [...servicosAgendaveisDaVitrine("loja", [barba, barbeador], catalogo).values()],
    ["barba", "máquina"],
  );
  assert.equal(servicosAgendaveisDaVitrine("outra-loja", [barba], catalogo).size, 0);
  assert.equal(servicosAgendaveisDaVitrine("loja", [barba, duplicada], catalogo).size, 0);
  assert.equal(servicosAgendaveisDaVitrine("loja", [indisponivel], catalogo).size, 0);
  catalogo.opcoes.push({ servico: "outra-barba", nome: "Barba", descricao: "Completa" });
  assert.equal(servicosAgendaveisDaVitrine("loja", [barba], catalogo).size, 0);
  assert.equal(
    servicosAgendaveisDaVitrine("loja", [barba, duplicada], catalogo).get(duplicada),
    "outra-barba",
  );
});

import { horarioPreferido } from "./horario-preferido.ts";

test("horário habitual exige três dias distintos anteriores na loja", () => {
  const visitas = ["2026-12-10T12:00Z", "2026-12-11T12:10Z", "2026-12-11T12:30Z"];
  const calcular = (dados: string[]) => horarioPreferido(dados, "2026-12-16", "America/Sao_Paulo");
  assert.equal(calcular([...visitas, "2026-12-16T12:00Z", "inválido"]), null);
  assert.equal(calcular([...visitas, "2026-12-12T11:55Z"]), 540);
  assert.equal(calcular([...visitas, "2026-12-12T19:00Z"]), null);
  assert.equal(
    calcular([
      ...visitas,
      "2026-12-12T11:55Z",
      "2026-12-13T18:00Z",
      "2026-12-14T19:00Z",
      "2026-12-15T20:00Z",
    ]),
    null,
  );
});

import { assinaturaDaAgenda } from "./identidade-agenda.ts";

test("A assinatura da Externa só acompanha a identidade cadastrada correspondente", () => {
  const logo = "/a5c2b03b-1e30-4446-b013-8cb8a9d8c447/logo?v=1791047183369";
  const nome = "EXTERNA BARBEARIA";
  assert.equal(
    assinaturaDaAgenda("externabarbearia", logo, nome, "agenda"),
    "/images/agenda-externa/marca.png",
  );
  for (const formato of ["site", "integrado"] as const) {
    assert.equal(assinaturaDaAgenda("externabarbearia", logo, nome, formato), null);
  }
  assert.equal(assinaturaDaAgenda("outra", logo, nome, "agenda"), null);
  assert.equal(assinaturaDaAgenda("externabarbearia", "/nova.svg", nome, "agenda"), null);
  assert.equal(assinaturaDaAgenda("externabarbearia", logo, "Outro nome", "agenda"), null);
});

test("contatos do perfil aceitam DDD, código de país, @ ou link de perfil sem parâmetros", () => {
  assert.equal(whatsappPublico("(11) 99999-0000"), "+5511999990000");
  assert.equal(whatsappPublico("5511999990000"), "+5511999990000");
  assert.equal(whatsappPublico("+351 912 345 678"), "+351912345678");
  assert.equal(whatsappPublico(" +1 (202) 555-0143 "), "+12025550143");
  for (const dado of [
    "",
    "(00)",
    "99999-0000",
    "+55 12345678",
    "1+2025550143",
    "texto11999990000",
    "+1234567890123456",
  ])
    assert.equal(whatsappPublico(dado), null, dado);
  assert.equal(instagramPublico(" @Primeiro.B "), "primeiro.b");
  assert.equal(instagramPublico("https://www.instagram.com/perfil_um/?igsh=teste"), "perfil_um");
  for (const dado of [
    "",
    "https://instagram.com.evil.invalid/alguem",
    "https://instagram.com/p/id",
    "..",
    "a..b",
    "@a b",
    "nome.",
    "a".repeat(31),
  ])
    assert.equal(instagramPublico(dado), null, dado);
});

test("o contato exige a loja e a escolha certas, acompanha a troca de profissional e mantém um endereço", () => {
  const dados = parseLandingData({
    shop: { id: "loja1", name: "Oficina" },
    landing: { whatsapp: "(11) 99999-0000", instagram: "@oficina", address: "Rua A" },
  });
  assert.ok(dados);
  const primeiro = {
    loja: { id: "loja1" },
    profissional: { slug: "um", nome: "Primeiro", whatsapp: "+5511999990001", instagram: "@um" },
  };
  const segundo = {
    loja: { id: "loja1" },
    profissional: { slug: "dois", nome: "Segundo", whatsapp: "+5511999990002", instagram: "@dois" },
  };
  const loja = contatosDaVitrine(dados, null);
  assert.deepEqual(loja.whatsapp, [{ nome: "Oficina", href: "https://wa.me/5511999990000" }]);
  assert.deepEqual(contatosDaVitrine(dados, null, primeiro), loja);
  assert.deepEqual(contatosDaVitrine(dados, "um", { ...primeiro, loja: { id: "loja2" } }), loja);
  assert.deepEqual(contatosDaVitrine(dados, "dois", primeiro), loja);
  assert.deepEqual(
    contatosDaVitrine(dados, "um", primeiro).whatsapp.map((c) => c.href),
    ["https://wa.me/5511999990001", "https://wa.me/5511999990000"],
  );
  assert.deepEqual(
    contatosDaVitrine(dados, "dois", segundo).instagram.map((c) => c.usuario),
    ["dois", "oficina"],
  );
  assert.equal(dados.landing.address, "Rua A");
  dados.landing.show_staff = false;
  assert.deepEqual(contatosDaVitrine(dados, "um", primeiro), loja);
  dados.landing.enabled = false;
  assert.deepEqual(contatosDaVitrine(dados, "dois", segundo), { instagram: [], whatsapp: [] });
});

test("contatos duplicados aparecem uma vez, sem contato pessoal o link fica com os da loja", () => {
  const dados = parseLandingData({
    shop: { id: "a", name: "Oficina" },
    landing: { whatsapp: "(11) 99999-0000", instagram: "@OFICINA" },
  });
  assert.ok(dados);
  const base = { slug: "um", nome: "Primeiro" };
  const igual = contatosDaVitrine(dados, "um", {
    loja: { id: "a" },
    profissional: { ...base, whatsapp: "+5511999990000", instagram: "oficina" },
  });
  assert.equal(igual.instagram.length, 1);
  assert.equal(igual.whatsapp.length, 1);
  assert.deepEqual(
    contatosDaVitrine(dados, "um", { loja: { id: "a" }, profissional: base }),
    contatosDaVitrine(dados, null),
  );
  dados.landing.instagram = "";
  dados.landing.whatsapp = "";
  assert.equal(
    contatosDaVitrine(dados, "um", {
      loja: { id: "a" },
      profissional: { ...base, instagram: "um" },
    }).instagram[0].usuario,
    "um",
  );
});

test("a configuração simples mantém as restrições salvas quando há opções do site", async () => {
  const { parseLandingConfig } = await import("./shop-landing.ts");
  const antes = parseLandingConfig({ show_staff: false, show_hours: false, show_services: false });
  const depois = parseLandingConfig({
    ...antes,
    formato: "integrado",
    equipeSite: true,
    equipeAgenda: true,
  });
  assert.deepEqual(depois, antes);
});
