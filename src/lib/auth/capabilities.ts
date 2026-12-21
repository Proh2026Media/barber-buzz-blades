export type ShopCapabilities = {
  individualAccess: boolean;
  agendaScopes: boolean;
  routineDirect: boolean;
  minorityReadOnly: boolean;
  receiveAdminNotices: boolean;
  viewOwnScore: boolean;
  viewGlobalReports: boolean;
  viewFullShop: boolean;
  viewMoney: boolean;
  /** Relatórios financeiros completos da loja (permissão `view_financial_all`). */
  viewShopFinancials: boolean;
  editOwnCatalog: boolean;
  /** Editar o catálogo geral da unidade (permissão `manage_services`). */
  manageCatalog: boolean;
  /** Gerenciar equipe (permissão `manage_team`). */
  manageTeam: boolean;
  /** Gerenciar funcionamento e ajustes (permissão `manage_operations`). */
  manageOperations: boolean;
  /** Receber indicadores gerais da loja sem identificação (permissão `view_reports_anonymized`). */
  viewReportsAnonymized: boolean;
  manageSociety: boolean;
  canProposeOperations: boolean;
  canApplyOperations: boolean;
  requiresApproval: boolean;
  viewTeamSchedule: boolean;

  /* ---- Capacidades com nome (a tela pergunta por elas, nunca pelo nome do papel) ---- */

  /** Faz parte da sociedade: decisões entre donos, pessoas e %, clientes da loja toda. */
  society: boolean;
  /** Conexão de recebimento própria do Parceiro independente; não concede poder financeiro. */
  ownPayments: boolean;
  /**
   * Catálogo próprio por cima do da loja ("Meus serviços"): preço, duração e "você atende".
   * Grava só nas próprias linhas (`staff_services`), sem pedir aprovação.
   */
  ownCatalog: boolean;
  /** Sugere preço/duração aos outros parceiros (o banco só aceita do Parceiro). */
  suggestToPeers: boolean;
  /** Cria e remove só os próprios bloqueios (folga, almoço), sem pedir aprovação. */
  ownBlocks: boolean;
  /** Edita o próprio perfil público (nome e "sobre") e vê o próprio link. */
  ownProfile: boolean;
  /** Troca a própria foto (o banco ainda não aceita foto do Contratado sem serviços próprios). */
  ownPhoto: boolean;
  /** Carteira própria: valores dos próprios atendimentos ("Meu link e carteira"). */
  ownWallet: boolean;
  /** Pede para sair da barbearia. */
  leaveShop: boolean;
  /** Ao sair, pode levar os próprios clientes para outra barbearia. */
  takeClientsOnLeave: boolean;
  /** Liga o Google só com a própria agenda. */
  googleOwnAgenda: boolean;
  /** Copia todos os atendimentos da loja para o Google (o banco só aceita de dono ou sócio). */
  googleWholeShop: boolean;
};

export type ProfessionalActor = {
  role: "owner" | "partner" | "associate" | "employee";
};

/** Permissões efetivas vindas do banco, no formato `{ permissao: concedida }`. */
export type ShopPermissionMap = Record<string, boolean>;

/** Para contratados, estas áreas ficam fora da matriz geral. A gestão de acessos
 * continua protegida. As outras três só podem ser liberadas por pessoa. */
export const EMPLOYEE_LOCKED_PERMISSIONS = [
  "manage_services",
  "manage_operations",
  "manage_team",
  "manage_permissions",
] as const;

export function permissionLockedForRole(role: string, permission: string): boolean {
  return (
    role === "employee" && (EMPLOYEE_LOCKED_PERMISSIONS as readonly string[]).includes(permission)
  );
}

export function capabilitiesFor(
  actor: ProfessionalActor | null,
  governanceMode: "single" | "equal" | "majority" | null = null,
  canApplyFromDatabase?: boolean,
  permissions?: ShopPermissionMap | null,
): ShopCapabilities | null {
  if (!actor) return null;
  const role = actor.role;
  const full = role === "owner" || role === "partner";
  const equalSociety = governanceMode === "equal";
  const individualAccess = permissions?.individual_access === true;
  const minorityReadOnly = permissions?.minority_read_only === true;
  const routineDirect =
    individualAccess && !minorityReadOnly && permissions?.routine_direct === true;
  const canApply = canApplyFromDatabase ?? (full && governanceMode !== "equal");

  // Sem a matriz carregada valem os padrões por papel, que reproduzem o
  // comportamento anterior. Com a matriz, ela decide as capacidades abaixo.
  const allowed = (permission: string, fallback: boolean) => {
    if (minorityReadOnly && permission.startsWith("manage_")) return false;
    if (permissionLockedForRole(role, permission) && !individualAccess) return false;
    if (individualAccess) return permissions?.[permission] === true;
    return permissions && typeof permissions[permission] === "boolean"
      ? permissions[permission]!
      : fallback;
  };

  const viewMoney = allowed("view_money", role !== "employee");
  const editOwnCatalog = allowed("manage_own_services", role === "associate");
  // Bloqueio da própria agenda: permissão própria (`manage_own_blocks`, 20261013210000). Sem
  // ela no banco, vale a regra antiga (junto com "serviços próprios").
  const manageCatalog = allowed("manage_services", full);
  const manageTeam = allowed("manage_team", full);
  const manageOperations = allowed("manage_operations", full);
  const ownBlocks =
    (!full || (individualAccess && !manageOperations)) &&
    allowed("manage_own_blocks", editOwnCatalog);
  // A mesma migration abriu a pasta da própria foto a qualquer profissional da equipe.
  const ownPhotoFolder = !!permissions && typeof permissions.manage_own_blocks === "boolean";

  return {
    individualAccess,
    agendaScopes: individualAccess && permissions?.agenda_scopes === true,
    minorityReadOnly,
    routineDirect,
    receiveAdminNotices: allowed("receive_admin_notices", full || role === "associate"),
    viewOwnScore: allowed("view_own_score", true),
    viewGlobalReports: allowed("view_reports_global", full),
    viewFullShop: allowed("view_agenda_all", full),
    // Valores do dia e o próprio recebimento (dono, sócio e parceiro no padrão).
    viewMoney,
    // Relatórios financeiros completos da loja, que liberam a RPC de indicadores.
    viewShopFinancials: viewMoney && allowed("view_financial_all", full),
    editOwnCatalog,
    manageCatalog,
    manageTeam,
    manageOperations,
    viewReportsAnonymized: allowed("view_reports_anonymized", role === "associate"),
    // Governança societária continua dependendo do papel e do modo da sociedade,
    // não da matriz: é uma decisão de sociedade, não uma capacidade de trabalho.
    manageSociety: canApply,
    canProposeOperations:
      !minorityReadOnly &&
      (full || (routineDirect && (manageCatalog || manageTeam || manageOperations))),
    canApplyOperations: canApply,
    requiresApproval: full && equalSociety,
    viewTeamSchedule: true,

    society: full,
    ownPayments: role === "associate",
    ownCatalog: (!full || individualAccess) && editOwnCatalog && !manageCatalog,
    suggestToPeers: role === "associate" && editOwnCatalog,
    ownBlocks,
    ownProfile: !minorityReadOnly,
    // Envio de foto: dono, sócio e parceiro, quem tem serviços próprios ou, com a pasta
    // própria no banco, também o Contratado (só a própria foto).
    ownPhoto: role !== "employee" || editOwnCatalog || ownPhotoFolder,
    ownWallet: !full && viewMoney,
    leaveShop: true,
    // O Contratado sai sem levar clientes (decisão do dono, plano de ambientes, decisão 7).
    takeClientsOnLeave: role !== "employee",
    googleOwnAgenda: true,
    googleWholeShop: full && allowed("view_agenda_all", full),
  };
}
