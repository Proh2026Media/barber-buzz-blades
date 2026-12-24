import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlarmClock,
  CalendarCheck,
  ChevronDown,
  RefreshCw,
  UserRound,
  TriangleAlert,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useDemo } from "@/features/demo/context";
import { useAuthSession } from "@/lib/auth/use-auth-session";

type Profissional = {
  nome: string;
  duracao: number;
  inicios: number;
  cabem: number;
  cobertura: boolean;
  primeiro: string | null;
};
type Dia = {
  hoje: string;
  ultimo: string;
  dia: string;
  servico: string | null;
  servicos: { id: string; nome: string }[];
  fechado: boolean;
  preparo: number;
  profissionais: Profissional[];
  total: number;
};
type Escolha = { dia?: string; servico?: string };
const campo =
  "block min-h-11 min-w-0 w-full max-w-full rounded-[var(--button-radius)] border border-border bg-background px-2 text-base text-foreground";
const grade =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))]";

function Resumo({ dados }: { dados: Dia }) {
  const { t } = useI18n();
  if (dados.fechado) return <p>{t("intel.vitrine.diaFechado")}</p>;
  const incompleta = dados.profissionais.some((p) => !p.cobertura);
  return (
    <>
      {dados.profissionais.some((p) => p.cobertura) && (
        <p className="flex flex-wrap items-center gap-2 text-base font-bold">
          <CalendarCheck size={18} aria-hidden />
          {t("intel.vitrine.capacidadeTotal", { n: dados.total })}
        </p>
      )}
      {incompleta && <p className="text-sm">{t("intel.vitrine.capacidadeIncompleta")}</p>}
      <div className={grade}>
        {dados.profissionais.map((p, i) => (
          <article
            className="grid min-w-0 content-start gap-1 rounded-[var(--detail-radius)] bg-muted/60 p-3 text-sm text-foreground"
            key={i}
          >
            <h4 className="flex items-center gap-2 font-semibold">
              <UserRound size={16} aria-hidden />
              {p.nome}
            </h4>
            <p className="text-muted-foreground">
              {t("intel.vitrine.capacidadeTermos", { duracao: p.duracao, preparo: dados.preparo })}
            </p>
            {!p.cobertura ? (
              <p className="flex items-start gap-2">
                <TriangleAlert size={16} className="shrink-0" aria-hidden />
                {t("intel.vitrine.capacidadeCobertura")}
              </p>
            ) : !p.primeiro ? (
              <p>{t("intel.vitrine.capacidadeSemVaga")}</p>
            ) : (
              <>
                <strong className="text-base tabular-nums">
                  {t("intel.vitrine.capacidadeGrade", { inicios: p.inicios, cabem: p.cabem })}
                </strong>
                <p>{t("intel.vitrine.capacidadeLivre", { hora: p.primeiro })}</p>
              </>
            )}
          </article>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{t("intel.vitrine.capacidadeAjuda")}</p>
    </>
  );
}

function Consulta({ shopId, conta }: { shopId: string; conta: string }) {
  const { t } = useI18n();
  const [escolha, alterar] = useState<Escolha>({});
  const aberta = escolha.dia !== "";
  const consulta = useQuery<Dia>({
    queryKey: ["intel-capacidade", shopId, conta, escolha],
    retry: false,
    gcTime: 0,
    enabled: aberta,
    // A chave do componente inclui loja e conta. Reusar só os controles durante o carregamento.
    placeholderData: (anterior) => anterior,
    queryFn: async ({ signal }) => {
      const rpc = supabase.rpc.bind(supabase) as unknown as (
        nome: "intel_capacidade",
        args: { p_loja: string; p_dia?: string; p_servico?: string },
      ) => { abortSignal: (s: AbortSignal) => PromiseLike<{ error: unknown; data: Dia }> };
      const { error, data } = await rpc("intel_capacidade", {
        p_loja: shopId,
        p_dia: escolha.dia,
        p_servico: escolha.servico,
      }).abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const dados = consulta.data;
  if (consulta.isError)
    return (
      <div role="alert" className="grid gap-2">
        <p>{t("intel.erro")}</p>
        <button
          className="action-button action-edit w-fit"
          type="button"
          onClick={() => {
            if (escolha.dia || escolha.servico) alterar({});
            else void consulta.refetch();
          }}
        >
          {t("visual.retry")}
        </button>
      </div>
    );
  if (!dados) return <p role="status">{t("intel.vitrine.carregando")}</p>;
  if (!dados.servico) return <p>{t("intel.vitrine.semServico")}</p>;
  const dia = escolha.dia ?? dados.dia;
  const servico = escolha.servico ?? dados.servico;
  const invalido = !dia || dia < dados.hoje || dia > dados.ultimo;
  return (
    <div className="grid min-w-0 gap-3 pt-2" aria-busy={consulta.isFetching}>
      <div className={grade}>
        <label className="grid min-w-0 gap-1 text-sm">
          {t("booking.service")}
          <select
            value={servico}
            className={campo}
            onChange={(e) => alterar({ dia, servico: e.target.value })}
          >
            {dados.servicos.map((s) => (
              <option value={s.id} key={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          {t("booking.date")}
          <input
            type="date"
            value={dia}
            min={dados.hoje}
            max={dados.ultimo}
            className={campo}
            required
            onChange={(e) => alterar({ dia: e.target.value, servico })}
          />
        </label>
      </div>
      {invalido ? (
        <p role="alert">{t("intel.vitrine.capacidadeData")}</p>
      ) : consulta.isFetching ? (
        <p role="status">{t("intel.vitrine.carregando")}</p>
      ) : (
        <Resumo dados={dados} />
      )}
      <button
        type="button"
        className="action-button action-edit min-h-11 w-fit"
        disabled={invalido || consulta.isFetching}
        onClick={() => void consulta.refetch()}
      >
        <RefreshCw size={16} aria-hidden />
        {t("intel.atualizar")}
      </button>
    </div>
  );
}
export function Capacidade({ shopId }: { shopId: string }) {
  const { t } = useI18n();
  const [aberto, abrir] = useState(false);
  const demo = useDemo();
  const { session } = useAuthSession(Boolean(demo));
  if (!session || demo) return null;
  return (
    <details
      className="group min-w-0 rounded-[var(--radius)] bg-card p-4 text-card-foreground shadow-sm [overflow-wrap:anywhere]"
      onToggle={(e) => abrir(e.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
        <AlarmClock size={19} aria-hidden />
        {t("intel.vitrine.capacidade")}
        <ChevronDown className="ml-auto shrink-0 group-open:rotate-180" size={16} aria-hidden />
      </summary>
      {aberto && (
        <Consulta key={shopId + session.user.id} shopId={shopId} conta={session.user.id} />
      )}
    </details>
  );
}
