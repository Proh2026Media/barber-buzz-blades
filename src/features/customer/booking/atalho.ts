import type { LandingConfig, LandingStaff } from "@/features/marketing/shop-landing";

/** O horário geral da vitrine não garante disponibilidade para um serviço específico. */
export function vagasDoAtalho({
  data,
  agora,
  habilitados,
  profissional,
  servicoEscolhido,
  gradeHoje,
}: {
  data?: {
    landing: Pick<LandingConfig, "enabled" | "show_today">;
    staff: Pick<LandingStaff, "offers_services" | "booking_slug" | "free_today">[];
  } | null;
  agora: string;
  habilitados: (string | null)[];
  profissional?: string | null;
  servicoEscolhido: boolean;
  gradeHoje: string[];
}) {
  if (servicoEscolhido) return gradeHoje;
  if (!data?.landing.enabled || !data.landing.show_today || profissional === null) return [];
  const permitidos = new Set(habilitados);
  return [
    ...new Set(
      data.staff
        .filter(
          (m) =>
            m.offers_services &&
            m.booking_slug &&
            permitidos.has(m.booking_slug) &&
            (profissional === undefined || m.booking_slug === profissional),
        )
        .flatMap((m) => m.free_today)
        .map((h) => h.slice(0, 5))
        .filter((h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h) && h > agora),
    ),
  ].sort();
}
