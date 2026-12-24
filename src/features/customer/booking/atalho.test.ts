import assert from "node:assert/strict";
import { test } from "node:test";
import { vagasDoAtalho, sugestaoDoDia } from "./atalho.ts";
import { horarioPreferido } from "../../marketing/horario-preferido.ts";

const data = {
  landing: { enabled: true, show_today: true },
  staff: [
    {
      booking_slug: "a",
      offers_services: true,
      free_today: ["08:00", "10:00:00", "11:30", "26:00"],
    },
    { booking_slug: "b", offers_services: true, free_today: ["10:00", "09:30"] },
    { booking_slug: "c", offers_services: true, free_today: ["09:05"] },
    { booking_slug: "d", offers_services: false, free_today: ["09:15"] },
  ],
};
const opcoes = {
  data,
  agora: "09:00",
  habilitados: ["a", "b", "d"],
  servicoEscolhido: false,
  gradeDoDia: [],
};

test("o atalho filtra o catálogo da loja e ignora horários passados, repetidos ou inválidos", () => {
  assert.deepEqual(vagasDoAtalho(opcoes), ["09:30", "10:00", "11:30"]);
});
test("o link de um profissional nunca sugere a vaga de outro nem aceita vínculo ausente", () => {
  assert.deepEqual(vagasDoAtalho({ ...opcoes, profissional: "a" }), ["10:00", "11:30"]);
  for (const profissional of ["c", "d", null])
    assert.deepEqual(vagasDoAtalho({ ...opcoes, profissional }), []);
});
test("sem vitrine ativa, não anuncia horários gerais", () => {
  for (const landing of [
    { enabled: false, show_today: true },
    { enabled: true, show_today: false },
  ])
    assert.deepEqual(vagasDoAtalho({ ...opcoes, data: { ...data, landing } }), []);
  assert.deepEqual(vagasDoAtalho({ ...opcoes, data: null }), []);
});
test("depois de escolher um serviço só vale a grade da combinação atual", () => {
  const escolha = { ...opcoes, servicoEscolhido: true };
  assert.deepEqual(vagasDoAtalho(escolha), []);
  assert.deepEqual(vagasDoAtalho({ ...escolha, gradeDoDia: ["13:15"] }), ["13:15"]);
});
test("o atalho pessoal exige três dias de atendimento no padrão local da loja", () => {
  const visitas = ["2026-10-02T16:00Z", "2026-11-01T16:15Z", "2026-11-01T16:20Z"];
  const sugestao = (datas: string[]) => horarioPreferido(datas, "2026-12-15", "America/Sao_Paulo");
  assert.equal(sugestao(visitas), null);
  assert.equal(sugestao([...visitas, "2026-12-01T15:55Z"]), 13 * 60);
  assert.equal(sugestao([...visitas, "2026-12-01T22:00Z"]), null);
});

test("o próximo horário do serviço ignora o horário geral, preserva segundos e muda com o dia", () => {
  const consulta = {
    ...opcoes,
    servicoEscolhido: true,
    gradeDoDia: ["17:10", "08:00", "10:15:00", "09:00", "27:10"],
  };
  assert.deepEqual(vagasDoAtalho(consulta), ["10:15:00", "17:10"]);
  assert.equal(vagasDoAtalho({ ...consulta, hoje: false })[0], "08:00");
  assert.deepEqual(vagasDoAtalho({ ...consulta, gradeDoDia: ["08:20"] }), []);
});
test("uma sugestão pessoal sempre pertence às vagas da combinação escolhida", () => {
  assert.deepEqual(sugestaoDoDia(["10:00", "15:10", "15:30"], 15 * 60), {
    vaga: "15:10",
    preferido: true,
  });
  assert.deepEqual(sugestaoDoDia(["10:00", "16:10"], 15 * 60), { vaga: "10:00", preferido: false });
  assert.deepEqual(sugestaoDoDia([], 15 * 60), { vaga: undefined, preferido: false });
});
