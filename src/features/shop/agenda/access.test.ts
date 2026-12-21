import assert from "node:assert/strict";
import { test } from "node:test";
import { agendaChanges, agendaTeam, inheritedLevel, parseAgendaView } from "./access.ts";

test("Parceiro começa em disponibilidade, contratado em privado e a gestão não é implícita por ordem", () => {
  assert.equal(inheritedLevel("associate", false, undefined, false), "availability");
  assert.equal(inheritedLevel("associate", true, false, false), "private");
  assert.equal(inheritedLevel("employee", false, undefined, false), "private");
  assert.equal(inheritedLevel("owner", true, undefined, false), "manage");
  assert.equal(inheritedLevel("owner", true, undefined, true), "shared");
});
test("O filtro da equipe inclui consultas, o de nova reserva só inclui as agendas gerenciáveis", () => {
  const people = ["eu", "a", "b", "c", "d"].map((id) => ({ id }));
  const scope = agendaTeam(
    people,
    { eu: "manage", a: "availability", b: "shared", c: "manage" },
    "eu",
  );
  assert.deepEqual(
    scope.visible.map((p) => p.id),
    ["eu", "a", "b", "c"],
  );
  assert.deepEqual(
    scope.manageable.map((p) => p.id),
    ["eu", "c"],
  );
  assert.equal(scope.bookForOthers, true);
  const reverse = agendaTeam(people, { a: "manage", eu: "availability" }, "a");
  assert.equal(reverse.seeTeam, true);
  assert.equal(reverse.bookForOthers, false);
  assert.equal(agendaTeam(people, { b: "manage" }, "b").seeTeam, false);
  assert.equal(agendaTeam(people, {}, "a").visible.length, 0);
});
test("Um dia vazio mantém a visibilidade dos profissionais autorizados", () => {
  const levels = { a: "availability", b: "shared" };
  assert.deepEqual(parseAgendaView({ levels, appointments: [] }), { levels, appointments: [] });
  assert.equal(parseAgendaView({ levels: { b: "unknown" }, appointments: [] }), null);
  assert.equal(parseAgendaView([]), null);
});
test("A tela rejeita dados privados inesperados e não aumenta o acesso se a API for incompatível", () => {
  const row = {
    staff_id: "a",
    starts_at: "2030-01-01T13:00Z",
    ends_at: "2030-01-01T13:30Z",
    visibility: "busy",
  };
  const call = (level: string, change: Record<string, unknown> = {}) =>
    parseAgendaView({ levels: { a: level }, appointments: [{ ...row, ...change }] });
  assert.ok(call("availability"));
  for (const field of [
    "customer_name",
    "customer_id",
    "shop_client_id",
    "service_name",
    "price_cents",
    "id",
    "customer_nickname",
    "series_id",
  ]) {
    assert.equal(call("availability", { [field]: "não autorizado" }), null);
  }
  assert.equal(call("shared", { visibility: "full", id: "a" }), null);
  assert.equal(call("shared", { visibility: "shared", price_cents: 100 }), null);
  assert.ok(
    call("shared", { visibility: "shared", customer_name: "Cliente", service_name: "Corte" }),
  );
  assert.equal(call("manage", { visibility: "full", staff_id: "b", id: "a" }), null);
  assert.ok(call("manage", { visibility: "full", id: "a" }));
});
test("Voltar ao padrão desfaz inclusive exceções direcionais sem alterar o sentido inverso", () => {
  const blank = { default: null, levels: {} };
  const saved = { default: "shared", levels: { a: "manage", b: "private" } } as const;
  assert.equal(agendaChanges(saved, blank), 3);
  assert.equal(agendaChanges(saved, { ...saved, levels: { b: "private", a: "manage" } }), 0);
  assert.equal(agendaChanges(saved, { ...saved, levels: { b: "private", a: "shared" } }), 1);
});
