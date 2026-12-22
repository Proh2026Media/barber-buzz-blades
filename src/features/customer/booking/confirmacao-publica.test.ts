import { test } from "node:test";
import assert from "node:assert/strict";
import { acessoDaVitrine, ofertaConferida, erroDaConfirmacao } from "./confirmacao-publica.ts";

test("A vitrine só conclui para cliente da loja conferida", () => {
  const v = { found: true, shop_id: "a", shop_slug: "loja-a", is_member: true };
  const avaliar = (resposta: unknown, admin: unknown = false) =>
    acessoDaVitrine("a", "loja-a", resposta, admin);
  assert.equal(avaliar(v), "confirmar");
  assert.equal(avaliar({ ...v, is_member: false }), "painel");
  assert.equal(avaliar(v, true), "painel");
  for (const recusa of [
    null,
    {},
    { ...v, shop_id: "b" },
    { ...v, shop_slug: "loja-b" },
    { ...v, is_member: "true" },
    { ...v, found: false },
  ])
    assert.equal(avaliar(recusa), "indisponivel");
  assert.equal(avaliar(v, null), "indisponivel");
});
test("Valor, duração, loja, profissional e serviço precisam coincidir com o resumo", () => {
  const item = { profissional: "um", servico: "corte", preco: 6500, duracao: 30 };
  const catalogo = { marca: { id: "a" }, opcoes: [item] };
  assert.ok(ofertaConferida("a", item, catalogo));
  for (const mudanca of [
    { profissional: "dois" },
    { servico: "barba" },
    { preco: 7000 },
    { duracao: 45 },
  ])
    assert.ok(!ofertaConferida("a", { ...item, ...mudanca }, catalogo));
  assert.ok(!ofertaConferida("b", item, catalogo));
  assert.ok(!ofertaConferida("a", item, null));
});
test("Não confundir uma falha de rede com uma negativa do banco", () => {
  assert.equal(erroDaConfirmacao({ code: "23P01" }), "booking.errorTaken");
  assert.equal(erroDaConfirmacao({ message: "PRAZO_ENCERRADO" }), "prazo.fim");
  assert.equal(erroDaConfirmacao({ message: "AGENDA_RODADA_ATUALIZADA" }), "rodizio.mudou");
  assert.equal(erroDaConfirmacao({ code: "42501" }), "booking.errorShopUnavailable");
  assert.equal(erroDaConfirmacao(new Error("conexão perdida")), "booking.uncertainTitle");
});
