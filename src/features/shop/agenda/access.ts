/** O sentido é sempre pessoa que consulta → agenda. Ausência na resposta não concede acesso. */
export const agendaLevels = ["private", "availability", "shared", "manage"] as const;
export type AgendaLevel = (typeof agendaLevels)[number];
export type VisibleLevels = Record<string, Exclude<AgendaLevel, "private">>;
export type AgendaChoices = { default: AgendaLevel | null; levels: Record<string, AgendaLevel> };
export type AgendaConfig = AgendaChoices & { staff: { id: string; name: string }[] };

export function inheritedLevel(
  role: string,
  full: boolean,
  explicit: boolean | undefined,
  minority: boolean,
): AgendaLevel {
  if (explicit ?? full) return minority ? "shared" : "manage";
  return role === "associate" && explicit === undefined ? "availability" : "private";
}

export function agendaChanges(original: AgendaChoices, draft: AgendaChoices) {
  const keys = new Set([...Object.keys(original.levels), ...Object.keys(draft.levels)]);
  return (
    Number(original.default !== draft.default) +
    [...keys].filter((k) => original.levels[k] !== draft.levels[k]).length
  );
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** O servidor já autorizou cada item. Em caso de contrato incompatível, não usa a consulta antiga. */
export function parseAgendaView(data: unknown) {
  if (!record(data) || !record(data.levels) || !Array.isArray(data.appointments)) return null;
  const levels: VisibleLevels = {};
  for (const [staff, level] of Object.entries(data.levels)) {
    if (!staff || (level !== "availability" && level !== "shared" && level !== "manage"))
      return null;
    levels[staff] = level;
  }
  for (const row of data.appointments) {
    if (
      !record(row) ||
      typeof row.staff_id !== "string" ||
      !Object.hasOwn(levels, row.staff_id) ||
      typeof row.starts_at !== "string" ||
      typeof row.ends_at !== "string"
    )
      return null;
    const level = levels[row.staff_id];
    if (level === "manage" && (row.visibility !== "full" || typeof row.id !== "string"))
      return null;
    if (level === "shared" && row.visibility !== "shared") return null;
    if (
      level === "availability" &&
      (row.visibility !== "busy" || row.customer_name != null || row.service_name != null)
    )
      return null;
    if (
      level !== "manage" &&
      [
        row.id,
        row.customer_id,
        row.shop_client_id,
        row.customer_nickname,
        row.price_cents,
        row.series_id,
      ].some((v) => v != null)
    )
      return null;
  }
  return { levels, appointments: data.appointments as Record<string, unknown>[] };
}

export function agendaTeam<T extends { id: string }>(
  staff: T[],
  levels: VisibleLevels,
  own: string | null,
) {
  const visible = staff.filter((s) => Object.hasOwn(levels, s.id));
  const manageable = visible.filter((s) => levels[s.id] === "manage");
  return {
    visible,
    manageable,
    seeTeam: visible.some((s) => s.id !== own),
    bookForOthers: manageable.some((s) => s.id !== own),
  };
}
