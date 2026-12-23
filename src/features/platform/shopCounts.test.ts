import assert from "node:assert/strict";
import test from "node:test";
import { lerSituacaoPlanilha, motivoDaRevisao } from "./externa-sync-status.ts";
import { countByShop, countsFor, uniqueAdmins, type MembershipRow } from "./shopCounts.ts";

const memberships: MembershipRow[] = [
  { barbershop_id: "a", role: "customer", user_id: "c1" },
  { barbershop_id: "a", role: "customer", user_id: "c2" },
  { barbershop_id: "a", role: "shop_admin", user_id: "antigo" },
  { barbershop_id: "b", role: "customer", user_id: "c1" },
];

test("sem a lista do banco, administrador é o papel antigo shop_admin", () => {
  const counts = countByShop(memberships);
  assert.deepEqual(countsFor(counts, "a"), { customers: 2, admins: 1 });
  assert.deepEqual(countsFor(counts, "b"), { customers: 1, admins: 0 });
  assert.equal(uniqueAdmins(memberships), 1);
});

test("com a lista do banco, administrador é dono ou sócio ativo da equipe", () => {
  const owners = [
    { barbershop_id: "b", user_id: "dono1" },
    { barbershop_id: "b", user_id: "socio" },
    { barbershop_id: "c", user_id: "dono1" },
  ];
  const counts = countByShop(memberships, owners);
  assert.deepEqual(countsFor(counts, "a"), { customers: 2, admins: 0 });
  assert.deepEqual(countsFor(counts, "b"), { customers: 1, admins: 2 });
  assert.deepEqual(countsFor(counts, "c"), { customers: 0, admins: 1 });
  assert.equal(uniqueAdmins(memberships, owners), 2);
});

test("lista vazia do banco não volta ao papel antigo", () => {
  const counts = countByShop(memberships, []);
  assert.equal(countsFor(counts, "a").admins, 0);
  assert.equal(uniqueAdmins(memberships, []), 0);
});

test("o monitor distingue pendências de importação das reservas já existentes", () => {
  const dados = {
    estado: "revisar",
    tentativa: null,
    sucesso: null,
    mudanca: null,
    linhas: 8,
    vinculadas: 6,
    pendentes: 1,
    ausentes: 0,
    excluidas: 1,
    revisao: [{ linha: 3, motivo: "revisar_reserva_protegida" }],
    agendasAtrasadas: 1,
    coincidencias: 2,
    intervalosIguais: 1,
  };
  const atual = lerSituacaoPlanilha(dados);
  assert.equal(atual?.pendentes, 1);
  assert.equal(atual?.coincidencias, 2);
  assert.equal(motivoDaRevisao(dados.revisao[0].motivo), "externaSync.protected");
  assert.throws(() => lerSituacaoPlanilha({ ...dados, intervalosIguais: 3 }), TypeError);
  assert.throws(() => lerSituacaoPlanilha({ ...dados, agendasAtrasadas: -1 }), TypeError);
});
