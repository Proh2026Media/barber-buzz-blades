import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { montarEmail, type Loja } from "./mensagem.ts";
import { despachar, type Resultado, type Pendente } from "./fila.ts";
import { preferencia, arteServico } from "./ilustracao.ts";
import catalogo from "./catalogo.json" with { type: "json" };

const loja: Loja = {
  slug: "sala",
  name: "Sala & Lago",
  primary_color: "#FFF000",
  corner_style: "soft",
};
const url = "https://sala.aurset.app/app?tab=reservas&reserva=abc";
const de = "noreply@aurset.app";
const item: Pendente = {
  id: "ensaio",
  barbershop_id: "loja",
  attempts: 1,
  template_key: "booking.confirmed",
  subject: "Horário confirmado — Sala & Lago",
  to_email: "teste@example.invalid",
  body:
    "Olá Pessoa,\n\nSeu horário está confirmado.\nCorte com Profissional\n12/03/2027 às 14h15\n\nGerenciar reserva:\n" +
    url,
};
const abertura = { origem: "https://aurset.app", token: "teste" };
test("Confirmação preserva horário local, loja, alternativa de texto e sinal de abertura", () => {
  const msg = montarEmail(item, loja, de, abertura);
  assert.equal(msg.content, item.body);
  assert.equal(msg.from, "Sala & Lago <noreply@aurset.app>");
  assert.match(msg.html, /Sala &amp; Lago/);
  assert.match(msg.html, /12\/03\/2027[\s\S]*14h15/);
  assert.match(msg.html, /data\.png/);
  assert.match(msg.html, /hora\.png/);
  assert.match(msg.html, /confirmado\.png/);
  assert.match(msg.html, /corte\.webp/);
  assert.match(msg.html, /Corte com Profissional/);
  assert.match(msg.html, /href="https:\/\/sala\.aurset\.app\/app\?tab=reservas&amp;reserva=abc"/);
  assert.match(msg.html, /dominio=sala\.aurset\.app/);
  assert.match(msg.html, /sinal de abertura/);
  assert.match(msg.html, /avisos\/abertura\/email\?t=teste/);
  assert.match(msg.html, /color:#000000/);
});
test("Os três estilos de canto e a marca escolhida acompanham a loja", () => {
  for (const [corner_style, r] of [
    ["square", 0],
    ["soft", 9],
    ["round", 32],
  ]) {
    const msg = montarEmail(item, { ...loja, display_name: "Barbearia B", corner_style }, de);
    assert.ok(msg.from.startsWith("Barbearia B <"));
    assert.ok(msg.html.includes("border-radius:" + r + "px;"));
  }
});
test("Remarcação, cancelamento e lembrete preservam os detalhes", () => {
  for (const [key, frase, servico] of [
    ["rescheduled", "foi remarcado", "Corte com Profissional\nNovo horário: "],
    ["cancelled", "foi cancelado", "Corte — "],
    ["reminder", "Lembrete do seu horário", "Corte com Profissional\n"],
  ]) {
    const body =
      "Olá Pessoa,\n\n" +
      (key === "reminder" ? "" : "Seu horário ") +
      frase +
      ".\n" +
      servico +
      "20/12/2026 às 09h30\n\n" +
      url;
    const msg = montarEmail({ ...item, template_key: "booking." + key, body }, loja, de, abertura);
    assert.match(msg.html, /20\/12\/2026[\s\S]*09h30/);
    assert.match(msg.content, /20\/12\/2026 às 09h30/);
    assert.match(msg.html, /Corte/);
    assert.equal(msg.content, body);
    assert.match(msg.html, /<a href=/);
  }
});
test("Escapa campos, impede outros destinatários e não fabrica links para outro domínio", () => {
  const msg = montarEmail(
    {
      ...item,
      subject: "Olá\r\nBcc: invasor",
      body: "<script>alert(1)</script>\n\nhttps://sala.aurset.app.outro.invalid/app",
    },
    { ...loja, name: "Loja\r\n<X>", primary_color: "#fff;display:none" },
    de,
  );
  assert.doesNotMatch(msg.html, /<script>|<a href=|#fff;display/);
  assert.doesNotMatch(msg.from + msg.subject, /[\r\n]/);
  assert.match(msg.html, /&lt;script&gt;/);
  assert.throws(() => montarEmail({ ...item, to_email: "a@b.com,c@d.com" }, loja, de));
});
test("Convite sai sem rastreamento com um único botão do domínio autorizado", () => {
  const convite = {
    ...item,
    template_key: "team.invite",
    body: "Você foi convidado.\nhttps://site.invalid/convite?t=abc",
  };
  const html = montarEmail(
    convite,
    { ...loja, custom_domain: "site.invalid", custom_domain_status: "active" },
    de,
    abertura,
  ).html;
  assert.doesNotMatch(html, /avisos\/abertura/);
  assert.equal(html.split("convite?t=abc").length, 2);
  assert.ok(html.includes("Acessar a equipe"));
  assert.doesNotMatch(
    montarEmail(
      convite,
      { ...loja, custom_domain: "site.invalid", custom_domain_status: "pending" },
      de,
    ).html,
    /<a href=/,
  );
});
test("A logo e o nome abrem cada mensagem sem faixa colorida no topo", () => {
  for (const template_key of [
    "booking.confirmed",
    "test.booking.confirmed",
    "team.invite",
    "notice.shop_hello",
  ]) {
    const { html } = montarEmail({ ...item, template_key }, loja, de);
    const topo = html.split("<h1")[0];
    assert.doesNotMatch(topo, /border-top\s*:/i);
    assert.match(topo, /identidade\/icone/);
    assert.match(topo, /Sala &amp; Lago/);
  }
});

test("A amostra fica identificada e não gera sinal de abertura", () => {
  const amostra = montarEmail(
    { ...item, template_key: "test.booking.confirmed" },
    loja,
    de,
    abertura,
  );
  assert.match(amostra.html, /Nenhum horário foi reservado/);
  assert.match(amostra.content, /Nenhum horário foi reservado/);
  assert.doesNotMatch(amostra.html, /avisos\/abertura/);
});
test("Cadastro, recuperação, convite e alteração de e-mail preservam as variáveis do Auth", () => {
  for (const nome of [
    "confirmar-cadastro",
    "recuperar-senha",
    "convite",
    "trocar-email",
    "link-de-acesso",
  ]) {
    const html = readFileSync(
      new URL("../../../public/email/" + nome + ".html", import.meta.url),
      "utf8",
    );
    assert.match(html, /Aurset/);
    assert.doesNotMatch(html, /Barba (?:&|&amp;) Cabelo|avisos\/abertura|<script/);
    assert.match(html, /href="{{ \.ConfirmationURL }}"/);
    assert.match(html, /{{ \.Email }}/);
    if (nome === "trocar-email") assert.match(html, /{{ \.NewEmail }}/);
    if (nome === "link-de-acesso") {
      const codigo = html.split("{{ else }}")[0];
      assert.match(codigo, /{{ if \.Barbearia }}/);
      assert.match(codigo, /{{ \.Token }}/);
      assert.doesNotMatch(codigo, /ConfirmationURL/);
      assert.doesNotMatch(html.split("{{ else }}")[1], /\.Token/);
    } else assert.doesNotMatch(html, /\.Token|\.Barbearia/);
  }
});
function fila(tamanho = 2) {
  const pendentes = Array.from({ length: tamanho }, (_, i) => ({ ...item, id: String(i) }));
  const finais: Resultado[] = [],
    envios: string[] = [];
  const acoes = {
    reservar: async () => pendentes.shift() ?? null,
    preparar: async (i: Pendente) => i.id,
    iniciar: async () => true,
    enviar: async (id: string) => {
      envios.push(id);
    },
    concluir: async (_alvo: { p_id: string; p_attempt: number }, estado: Resultado) => {
      finais.push(estado);
      return true;
    },
  };
  return { acoes, pendentes, finais, envios };
}
test("Falha antes do SMTP não gasta tentativas dos próximos e-mails", async () => {
  const f = fila();
  f.acoes.preparar = async () => {
    throw Error("falha simulada");
  };
  const resumo = await despachar(f.acoes);
  assert.equal(resumo.failed, 1);
  assert.equal(resumo.ok, false);
  assert.equal(f.pendentes.length, 1);
  assert.deepEqual(f.finais, ["antes_smtp"]);
  assert.deepEqual(f.envios, []);
});
test("Falha após início do SMTP isola o envio incerto e preserva o próximo", async () => {
  const f = fila();
  f.acoes.enviar = async (id) => {
    f.envios.push(id);
    throw Error("conexão encerrada");
  };
  const resumo = await despachar(f.acoes);
  assert.equal(resumo.pendentesDeConferencia, 1);
  assert.equal(f.pendentes.length, 1);
  assert.deepEqual(f.finais, ["incerto"]);
  assert.deepEqual(f.envios, ["0"]);
});
test("Uma resposta perdida na baixa só repete a baixa do mesmo envio", async () => {
  const f = fila();
  f.acoes.concluir = async (alvo, estado) => {
    f.finais.push(estado);
    assert.equal(alvo.p_attempt, 1);
    if (f.finais.length === 1) throw Error("queda");
    return true;
  };
  const resumo = await despachar(f.acoes);
  assert.equal(resumo.sent, 2);
  assert.equal(resumo.ok, true);
  assert.deepEqual(f.envios, ["0", "1"]);
  assert.deepEqual(f.finais, ["aceito", "aceito", "aceito"]);
});
test("Tentativa sem autorização para iniciar não envia e não libera a reserva de outro processo", async () => {
  const f = fila();
  f.acoes.iniciar = async () => false;
  const resumo = await despachar(f.acoes);
  assert.equal(resumo.ok, false);
  assert.deepEqual(f.envios, []);
  assert.deepEqual(f.finais, []);
});
test("Respeita tempo e limite antes de retirar novas mensagens", async () => {
  const f = fila(23);
  const resumo = await despachar(f.acoes);
  assert.equal(resumo.sent, 20);
  assert.equal(f.pendentes.length, 3);
  let t = 0;
  const segundo = await despachar(f.acoes, () => {
    t += 16000;
    return t;
  });
  assert.equal(segundo.sent, 1);
  assert.equal(f.pendentes.length, 2);
});

test("A ilustração acompanha a preferência de agendamento do profissional e da loja", () => {
  const servico = {
    name: "Corte",
    icon: "Eye",
    midia_secoes: { agendamento: "/images/servicos-modelo/corte.webp" },
  };
  const pessoal = { icon: "Star", midia_secoes: { agendamento: "glyph:beard" } };
  const foto = arteServico("Corte com Pessoa", preferencia("loja", servico, { icon: "Eye" }));
  assert.equal(foto.url, "https://aurset.app/images/servicos-modelo/corte.webp");
  assert.equal(foto.foto, true);
  const icone = arteServico("Corte com Pessoa", preferencia("loja", servico, pessoal));
  assert.match(icone.url, /servico-glyph-beard\.png$/);
  assert.equal(icone.foto, false);
  const msg = montarEmail(item, loja, de, abertura, preferencia("loja", servico, pessoal));
  assert.ok(msg.html.includes(icone.url));
  assert.doesNotMatch(msg.html, /corte\.webp/);
  assert.match(msg.html, /com Profissional/);
  assert.equal(msg.content, item.body);
});
test("Uploads só entram na própria loja, sem identificadores extras nem servidores de terceiros", () => {
  const base =
    "https://supabase-barbearia.proh.media/storage/v1/object/public/barbershop-services/";
  const arte = (opcao: string) => arteServico("Corte", { nome: "Corte", loja: "loja", opcao });
  assert.deepEqual(arte(base + "loja/a.webp?v=123"), { url: base + "loja/a.webp", foto: true });
  for (const opcao of [
    base + "outra/a.png",
    base + "loja/../outra/a.png",
    base + "loja/a.svg",
    "https://externo.invalid/a.png",
    "data:image/png;base64,abc",
    "<img onerror=x>",
  ]) {
    assert.equal(arte(opcao).url, "https://aurset.app/email/icones/servico-Scissors.png");
  }
  assert.doesNotMatch(
    arteServico("Barba", { nome: "Corte", loja: "loja", opcao: base + "loja/a.png" }).url,
    /loja\/a\.png/,
  );
});
test("As fotos e os ícones do e-mail existem e correspondem ao catálogo do agendamento", async () => {
  const { modelosDeServico, normalizarServico } =
    await import("../../../src/lib/shop/modelos-servico.ts");
  const modelos = Object.fromEntries(
    modelosDeServico.flatMap((m) => m.nomes.map((n) => [normalizarServico(n), m.id])),
  );
  assert.deepEqual(catalogo.modelos, modelos);
  for (const nome of new Set(Object.values(modelos))) {
    const foto = readFileSync(
      new URL("../../../public/images/servicos-modelo/" + nome + ".webp", import.meta.url),
    );
    assert.equal(foto.subarray(8, 12).toString(), "WEBP");
  }
  for (const nome of [
    "data",
    "hora",
    "confirmado",
    "remarcado",
    "cancelado",
    "lembrete",
    "equipe",
    "aviso",
    "acesso",
    "cadastro",
    "convite",
    "senha",
    "troca",
    ...catalogo.icones.map((id) => "servico-" + id.replaceAll(":", "-")),
  ]) {
    const arquivo = readFileSync(
      new URL("../../../public/email/icones/" + nome + ".png", import.meta.url),
    );
    assert.equal(arquivo.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(arquivo.readUInt32BE(16), 96);
  }
});
