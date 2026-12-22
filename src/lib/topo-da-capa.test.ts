import assert from "node:assert/strict";
import test from "node:test";
import { visibilidadeDoTopo } from "./topo-da-capa.ts";

test("topo da capa permanece inteiro no início, no gesto de puxar e enquanto há espaço", () => {
  assert.equal(visibilidadeDoTopo(0, 0), 1);
  assert.equal(visibilidadeDoTopo(-16, -6), 1);
  assert.equal(visibilidadeDoTopo(120, 80), 1);
});

test("controles se recolhem e voltam sem cruzar o texto, mesmo em uma capa curta", () => {
  for (const altura of [12, 40, 260]) {
    const transicao = Math.min(altura, 40);
    const amostras = [1, 0.75, 0.5, 0.25, 0, 0.25, 0.5, 0.75, 1];
    for (const fracao of amostras) {
      const livre = transicao * fracao;
      assert.equal(visibilidadeDoTopo(altura - livre, livre), fracao);
    }
    assert.equal(visibilidadeDoTopo(altura + 1, -1), 0);
  }
});
