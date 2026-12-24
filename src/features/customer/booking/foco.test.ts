import assert from "node:assert/strict";
import test from "node:test";
import { topoDaEtapa } from "./foco.ts";

test("a etapa fica no centro da área livre entre cabeçalho e rodapé", () => {
  assert.equal(topoDaEtapa(90, 690, 300), 240);
  assert.equal(topoDaEtapa(90, 590, 300), 190);
});

test("ao tocar no profissional, o resumo e os serviços cabem juntos quando há espaço", () => {
  const topo = topoDaEtapa(70, 770, 400, 150);
  assert.equal(topo - 150 - 70, 770 - (topo + 400));
  assert.equal(topoDaEtapa(70, 620, 430, 150), 190);
});

test("a lista extensa de horários mantém título e primeiras vagas fora do recorte", () => {
  assert.equal(topoDaEtapa(71, 560, 667), 71);
  assert.equal(topoDaEtapa(71, 560, 489), 71);
});

test("em telas baixas o contexto anterior não esconde a etapa atual", () => {
  assert.equal(topoDaEtapa(65, 365, 418, 156), 65);
  assert.equal(topoDaEtapa(65, 365, 180, 156), 185);
});

test("ao recolher as barras o último item não fica atrás da margem inferior", () => {
  for (const fim of [560, 600, 650, 710, 780]) {
    const topo = topoDaEtapa(71, fim, 418, 155);
    assert.ok(topo >= 71);
    assert.ok(topo + 418 <= fim);
  }
});

test("enquadra o atalho com a data e conserva o calendário quando o dia está sem vagas", () => {
  const calendario = topoDaEtapa(70, 910, 324, 80);
  assert.equal(calendario - 80 - 70, 910 - (calendario + 324));
  const semVagas = topoDaEtapa(70, 910, 94, 404);
  assert.ok(semVagas - 404 >= 70 && semVagas + 94 <= 910);
  assert.equal(topoDaEtapa(70, 510, 94, 404) + 94, 510);
});
