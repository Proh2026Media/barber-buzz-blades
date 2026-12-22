import test from "node:test";
import assert from "node:assert/strict";
import { etapaDoPrazo, relogio, limiteLocal, mesmoHorario, type Prazo } from "./prazo.ts";

test("exibe minutos inteiros antes da contagem final, inclusive após login ou volta do segundo plano", () => {
  for (const limite of [300_000, 480_000]) {
    for (let minutos = limite / 60_000; minutos > 1; minutos--) {
      const virada = limite - minutos * 60_000;
      assert.deepEqual(etapaDoPrazo(limite, virada), { etapa: "aviso", minutos, esperar: 60_000 });
      assert.deepEqual(etapaDoPrazo(limite, virada + 59_999), {
        etapa: "aviso",
        minutos,
        esperar: 1,
      });
    }
    assert.deepEqual(etapaDoPrazo(limite, limite - 60_001), {
      etapa: "aviso",
      minutos: 2,
      esperar: 1,
    });
    assert.deepEqual(etapaDoPrazo(limite, limite - 60_000), { etapa: "contagem", esperar: 1000 });
    assert.equal(relogio(limite, limite - 60_000), "01:00");
    assert.deepEqual(etapaDoPrazo(limite, limite - 34_407), { etapa: "contagem", esperar: 407 });
    assert.deepEqual(etapaDoPrazo(limite, limite - 1), { etapa: "contagem", esperar: 1 });
    assert.deepEqual(etapaDoPrazo(limite, limite), { etapa: "fim", esperar: 0 });
    assert.equal(etapaDoPrazo(limite, limite + 5000).etapa, "fim");
  }
});
test("a pílula arredonda os segundos, zera sem ficar negativa e desconta o login", () => {
  assert.equal(relogio(480000, 0), "08:00");
  assert.equal(relogio(480000, 245000), "03:55");
  assert.equal(relogio(300000, 0), "05:00");
  assert.equal(relogio(300000, 299999), "00:01");
  assert.equal(relogio(300000, 315000), "00:00");
});
test("diferença entre relógios não estende o prazo do servidor", () => {
  const agora = "2031-02-02T12:00:00Z";
  const t = limiteLocal("2031-02-02T12:05:00Z", agora, 1500);
  assert.equal(t, 301500);
  assert.throws(() => limiteLocal(agora, agora, 0));
  assert.throws(() => limiteLocal("2031-02-02T12:09:00Z", agora, 0));
  assert.throws(() => limiteLocal("invalido", agora, 0));
});
test("não reutiliza a reserva em outra loja, serviço, horário ou profissional", () => {
  const p = { loja: "a", profissional: "p", inicio: "12", servico: "s" } as Prazo;
  assert.ok(mesmoHorario(p, "a", "s", "12", "p"));
  assert.ok(!mesmoHorario(p, "b", "s", "12", "p"));
  assert.ok(!mesmoHorario(p, "a", "t", "12", "p"));
  assert.ok(!mesmoHorario(p, "a", "s", "13", "p"));
  assert.ok(!mesmoHorario(p, "a", "s", "12", "q"));
});
