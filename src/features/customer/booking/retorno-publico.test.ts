import assert from "node:assert/strict";
import { test } from "node:test";
import { retomarAgendaPublica, type RetornoAgendaPublica } from "./retorno-publico.ts";

const catalogo = {
  inicio: "2030-03-05",
  fim: "2030-03-20",
  opcoes: [
    { profissional: "ana", servico: "corte" },
    { profissional: "bia", servico: "barba" },
  ],
};
const salvo: RetornoAgendaPublica = {
  lojaId: "loja-a",
  endereco: "/app?tab=agendar",
  profissional: { slug: "ana", turno: "primeiro" },
  servico: "corte",
  dia: "2030-03-10",
  hora: "14:15",
};

test("a volta do login recupera o profissional, o serviço, o dia e a hora escolhidos", () => {
  assert.deepEqual(retomarAgendaPublica(salvo, "loja-a", salvo.endereco, catalogo), {
    profissional: salvo.profissional,
    servico: "corte",
    dia: "2030-03-10",
    hora: "14:15",
  });
});

test("outra loja, outro link ou uma visita nova não herdam escolhas", () => {
  assert.equal(retomarAgendaPublica(salvo, "loja-b", salvo.endereco, catalogo), undefined);
  assert.equal(retomarAgendaPublica(salvo, "loja-a", "/app?barber=bia", catalogo), undefined);
  assert.equal(retomarAgendaPublica(undefined, "loja-a", salvo.endereco, catalogo), undefined);
});

test("somente o horário da dupla original e de uma data ainda oferecida pode ser recuperado", () => {
  const por = (opcoes: typeof catalogo.opcoes) =>
    retomarAgendaPublica(salvo, "loja-a", salvo.endereco, { ...catalogo, opcoes });
  const semProfissional = por([{ profissional: "bia", servico: "corte" }]);
  assert.equal(semProfissional?.profissional, null);
  assert.equal(semProfissional?.servico, "corte");
  assert.equal(semProfissional?.hora, undefined);
  const outroServico = por([
    { profissional: "ana", servico: "barba" },
    { profissional: "bia", servico: "corte" },
  ]);
  assert.equal(outroServico?.servico, undefined);
  assert.equal(outroServico?.hora, undefined);
  const vencido = retomarAgendaPublica(salvo, "loja-a", salvo.endereco, {
    ...catalogo,
    inicio: "2030-03-11",
  });
  assert.equal(vencido?.dia, "2030-03-11");
  assert.equal(vencido?.hora, undefined);
});

test("entrar pelo cabeçalho com a escolha incompleta preserva somente os passos preenchidos", () => {
  const parcial = { ...salvo, profissional: null, hora: undefined };
  assert.deepEqual(retomarAgendaPublica(parcial, "loja-a", salvo.endereco, catalogo), {
    profissional: null,
    servico: "corte",
    dia: salvo.dia,
    hora: undefined,
  });
});

test("a volta de um trabalho do portfólio não reaplica a dupla em outro link individual", () => {
  const entrada = { ...salvo, endereco: "/ana", profissional: { slug: "ana" } };
  assert.equal(retomarAgendaPublica(entrada, "loja-a", "/ana", catalogo)?.servico, "corte");
  assert.equal(retomarAgendaPublica(entrada, "loja-a", "/bia", catalogo), undefined);
  assert.equal(retomarAgendaPublica(entrada, "loja-b", "/ana", catalogo), undefined);
});
