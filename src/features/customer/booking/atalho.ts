import type { LandingConfig, LandingStaff } from "@/features/marketing/shop-landing";

/** O horário geral da vitrine não garante disponibilidade para um serviço específico. */
export function vagasDoAtalho({
  data,
  agora,
  habilitados,
  profissional,
  servicoEscolhido,
  gradeDoDia,
  hoje = true,
}: {
  data?: {
    landing: Pick<LandingConfig, "enabled" | "show_today">;
    staff: Pick<LandingStaff, "offers_services" | "booking_slug" | "free_today">[];
  } | null;
  agora: string;
  habilitados: (string | null)[];
  profissional?: string | null;
  servicoEscolhido: boolean;
  gradeDoDia: string[];
  hoje?: boolean;
}) {
  // Depois da escolha, somente a grade da data e do profissional vale.
  // Conserve o valor original da RPC para selecionar a mesma vaga na revisão.
  if (servicoEscolhido)
    return gradeDoDia
      .filter((h) => /^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(h) && (!hoje || h.slice(0, 5) > agora))
      .sort();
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

export function sugestaoDoDia(vagas: string[], habitual?: number | null) {
  const distancia = (h: string) =>
    Math.abs(Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) - (habitual ?? 0));
  const preferido =
    habitual != null
      ? vagas.filter((h) => distancia(h) <= 30).sort((a, b) => distancia(a) - distancia(b))[0]
      : undefined;
  return { vaga: preferido ?? vagas[0], preferido: !!preferido };
}
