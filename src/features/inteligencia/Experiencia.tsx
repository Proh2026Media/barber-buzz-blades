import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  Clock3,
  Gift,
  ListChecks,
  RefreshCw,
  Star,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { isMissingRpcError } from "@/lib/auth/optional-rpc";
import { IconTile } from "@/components/visual/SectionHeader";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";

type ExperienciaLoja = {
  notas: { origem: "customer_app" | "shop_staff"; valor: number; n: number }[];
  medidas: { tipo: "tempo" | "duracao" | "pontos" | "resgates"; valor: number; n: number }[];
  recorrentes: number | null;
  periodos: { periodo: "morning" | "afternoon" | "evening"; n: number }[];
  grupos: {
    pergunta:
      | "period"
      | "professional"
      | "frequency"
      | "improvement"
      | "service_interest"
      | "discovery";
    resposta: string;
    n: number;
  }[];
};
const rpc = supabase.rpc.bind(supabase) as unknown as (
  nome: "intel_experiencia",
  dados: { p_loja: string },
) => {
  abortSignal: (signal: AbortSignal) => PromiseLike<{
    data: ExperienciaLoja | null;
    status: number;
    error: { code?: string; message?: string } | null;
  }>;
};
function Secao({
  icone,
  titulo,
  children,
}: {
  icone: LucideIcon;
  titulo: MessageKey;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section className="grid min-w-0 content-start gap-3 rounded-[var(--radius)] bg-card p-4 text-card-foreground shadow-sm">
      <h4 className="flex min-w-0 items-center gap-2 text-base font-bold">
        <IconTile icon={icone} size="sm" tone="muted" />
        {t(titulo)}
      </h4>
      {children}
    </section>
  );
}
function Medida({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-1 rounded-[var(--detail-radius)] bg-muted/60 p-3 text-sm text-foreground">
      <span>{nome}</span>
      <strong className="tabular-nums">{valor}</strong>
    </div>
  );
}
export function Experiencia({ shopId }: { shopId: string }) {
  const { t, intlLocale } = useI18n();
  const demo = useDemo();
  const { session, currentSession } = useAuthSession(Boolean(demo));
  const id = session?.user.id;
  const consulta = useQuery({
    queryKey: ["intel-experiencia", shopId, id],
    enabled: !!id && !!shopId && !demo,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      if (!id || currentSession.current?.user.id !== id) return null;
      const { data, error, status } = await rpc("intel_experiencia", {
        p_loja: shopId,
      }).abortSignal(signal);
      if (
        currentSession.current?.user.id !== id ||
        isMissingRpcError(error, status) ||
        error?.code === "42501" ||
        status === 401
      )
        return null;
      if (error) throw error;
      return data;
    },
  });
  if (demo || !id || !shopId) return null;
  if (consulta.isError)
    return (
      <div className="flex flex-wrap items-center gap-2" role="alert">
        {t("intel.experiencia.erro")}
        <button
          type="button"
          className="action-button action-neutral"
          disabled={consulta.isFetching}
          onClick={() => void consulta.refetch()}
        >
          <RefreshCw aria-hidden />
          {t("intel.experiencia.recarregar")}
        </button>
      </div>
    );
  const r = consulta.data;
  if (!r) return null;
  const semBase = <p className="text-sm text-muted-foreground">{t("intel.experiencia.semBase")}</p>;
  const amostra = (valor: number, n: number, minutos = false) =>
    t("intel.experiencia.amostra", {
      valor: minutos
        ? t("intel.experiencia.minutos", { valor: valor.toLocaleString(intlLocale) })
        : valor.toLocaleString(intlLocale),
      n,
    });
  const tempos = r.medidas.filter((m) => m.tipo === "tempo" || m.tipo === "duracao");
  const pontos = r.medidas.filter((m) => m.tipo === "pontos" || m.tipo === "resgates");
  return (
    <section className="grid min-w-0 gap-3 [overflow-wrap:anywhere]">
      <h3 className="text-lg font-bold">{t("intel.experiencia.titulo")}</h3>
      <p className="text-sm text-muted-foreground">{t("intel.experiencia.periodo")}</p>
      <div className="grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
        <Secao icone={Star} titulo="intel.experiencia.satisfacao">
          {r.notas.length
            ? r.notas.map((m) => (
                <div key={m.origem}>
                  <Medida
                    nome={t(
                      m.origem === "customer_app"
                        ? "intel.experiencia.app"
                        : "intel.experiencia.equipe",
                    )}
                    valor={amostra(m.valor, m.n)}
                  />
                  <div aria-hidden className="mt-2 flex gap-1">
                    {[1, 2, 3, 4, 5].map((v) => (
                      <Star
                        key={v}
                        size={19}
                        className="text-primary"
                        fill={v <= Math.round(m.valor) ? "currentColor" : "none"}
                      />
                    ))}
                  </div>
                </div>
              ))
            : semBase}
        </Secao>
        <Secao icone={Clock3} titulo="intel.experiencia.ritmo">
          {tempos.length
            ? tempos.map((m) => (
                <Medida
                  key={m.tipo}
                  nome={t(`intel.experiencia.${m.tipo}`)}
                  valor={amostra(m.valor, m.n, true)}
                />
              ))
            : semBase}
          <p className="text-xs text-muted-foreground">{t("intel.experiencia.qualidade")}</p>
        </Secao>
        <Secao icone={Gift} titulo="intel.experiencia.fidelidade">
          {pontos.map((m) => (
            <Medida
              key={m.tipo}
              nome={t(`intel.experiencia.${m.tipo}`)}
              valor={amostra(m.valor, m.n)}
            />
          ))}
          {r.recorrentes !== null && (
            <Medida
              nome={t("intel.experiencia.ultimas")}
              valor={t("intel.experiencia.clientes", { n: r.recorrentes })}
            />
          )}
          {!pontos.length && r.recorrentes === null && semBase}
        </Secao>
        <Secao icone={CalendarDays} titulo="intel.experiencia.preferencia">
          {r.periodos.length
            ? r.periodos.map((m) => (
                <Medida
                  key={m.periodo}
                  nome={t(`ins.q.period.${m.periodo}`)}
                  valor={t("intel.experiencia.clientes", { n: m.n })}
                />
              ))
            : semBase}
        </Secao>
      </div>
      <Secao icone={ListChecks} titulo="intel.experiencia.respostas">
        <p className="text-sm text-muted-foreground">{t("intel.experiencia.regra")}</p>
        {r.grupos.length ? (
          <div className="grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
            {Array.from(new Set(r.grupos.map((g) => g.pergunta))).map((pergunta) => (
              <div key={pergunta} className="grid min-w-0 content-start gap-2">
                <p className="text-sm font-semibold">{t(`ins.q.${pergunta}.title`)}</p>
                {r.grupos
                  .filter((g) => g.pergunta === pergunta)
                  .map((g) => (
                    <Medida
                      key={g.resposta}
                      nome={t(`ins.q.${pergunta}.${g.resposta}` as MessageKey)}
                      valor={t("intel.experiencia.clientes", { n: g.n })}
                    />
                  ))}
              </div>
            ))}
          </div>
        ) : (
          semBase
        )}
      </Secao>
    </section>
  );
}
