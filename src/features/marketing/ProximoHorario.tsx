import { useDemo } from "@/features/demo/context";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { useI18n } from "@/lib/i18n";
import { formatClock, type LandingData } from "./shop-landing";
import { useHoraNaLoja } from "./useHoraNaLoja";
import { horarioPreferido } from "./horario-preferido";
import { CalendarDays, Clock3, RefreshCw, UserRound } from "lucide-react";
import { vagasDoAtalho, sugestaoDoDia } from "../customer/booking/atalho";
import { orientar } from "../customer/booking/foco";

type Estado = "geral" | "profissional" | "carregando" | "erro" | "grade";
type Atalho = {
  estado: Estado;
  dia: string;
  hoje: string;
  horaAtalho?: string;
  proximo: (hora?: string) => void;
  atualizar: () => void;
};

export function ProximaVagaVitrine({
  data,
  atual,
  habilitados,
  profissional,
  grade,
  ...atalho
}: Omit<Atalho, "hoje"> & {
  data: LandingData;
  atual: boolean;
  habilitados: string[];
  profissional?: string;
  grade: string[];
}) {
  const agora = useHoraNaLoja(data.shop.timezone);
  const { session } = useAuthSession();
  const demo = useDemo();
  const usuario = demo ? undefined : session?.user.id;
  const { shop, today, landing } = data;
  const permite = atual && landing.show_today && landing.enabled && !!today.date;
  const ritmo = useQuery({
    queryKey: ["agenda-ritmo", shop.id, usuario, today.date],
    enabled: !!usuario && permite,
    retry: false,
    queryFn: async ({ signal }) => {
      if (demo || !usuario) return null;
      const resposta = await supabase
        .from("appointments")
        .select("starts_at")
        .eq("barbershop_id", shop.id)
        .eq("customer_id", usuario)
        .eq("status", "completed")
        .order("starts_at", { ascending: false })
        .limit(50)
        .abortSignal(signal);
      if (resposta.error) return null;
      return horarioPreferido(
        resposta.data.map((v) => v.starts_at),
        today.date,
        shop.timezone,
      );
    },
  });

  const vagas = vagasDoAtalho({
    data: permite ? data : null,
    agora,
    habilitados,
    profissional,
    servicoEscolhido: atalho.estado !== "geral",
    gradeDoDia: atalho.estado === "grade" ? grade : [],
    hoje: atalho.dia === today.date,
  });
  return <ProximoHorario {...atalho} vagas={vagas} hoje={today.date} habitual={ritmo.data} />;
}

export function ProximoHorario({
  estado,
  vagas,
  dia,
  hoje,
  horaAtalho,
  proximo,
  atualizar,
  habitual,
}: Atalho & { vagas: string[]; habitual?: number | null }) {
  const { t, intlLocale } = useI18n();
  const data = estado === "geral" ? hoje : dia;
  const { vaga, preferido } = sugestaoDoDia(vagas, data === hoje ? habitual : null);
  const quando =
    data === hoje
      ? t("shopLanding.today")
      : new Date(data + "T12:00:00Z").toLocaleDateString(intlLocale, {
          timeZone: "UTC",
          day: "numeric",
          month: "short",
        });
  const ocupado = estado === "carregando";
  const vazio = estado === "grade" && !vaga;
  const Icone =
    estado === "erro"
      ? RefreshCw
      : estado === "profissional"
        ? UserRound
        : vaga || ocupado
          ? Clock3
          : CalendarDays;
  const titulo =
    estado === "profissional"
      ? t("access.choose")
      : estado === "erro"
        ? t("booking.refreshTimes")
        : ocupado
          ? t("booking.loadingTimes")
          : vazio
            ? t("agenda.diaSemVagas")
            : vaga
              ? t(preferido ? "agenda.habitual" : "shopLanding.nextFree")
              : t("shopLanding.otherDays");
  function ativar() {
    if (estado === "erro") atualizar();
    else if (estado === "profissional") orientar("va-equipe");
    else if (vaga) proximo(horaAtalho === vaga ? undefined : vaga);
    else orientar("va-dia");
  }
  return (
    <button
      type="button"
      id="proximo"
      data-sem-vagas={vazio || undefined}
      className={vaga ? "principal" : "alternativa"}
      aria-pressed={vaga ? horaAtalho === vaga : undefined}
      disabled={ocupado}
      aria-busy={ocupado}
      onClick={ativar}
    >
      <Icone aria-hidden />
      <span className="inteiro" aria-live="polite" aria-atomic="true">
        <strong>{titulo}</strong>
        {vaga && (
          <span>
            {quando} · {formatClock(vaga, intlLocale)}
          </span>
        )}
        {vazio && (
          <span>
            {quando} · {t("shop.agenda.pickDate")}
          </span>
        )}
      </span>
    </button>
  );
}
