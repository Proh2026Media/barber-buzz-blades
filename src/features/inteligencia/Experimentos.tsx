import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarRange, ClipboardCheck, RefreshCw, Save, ChartNoAxesCombined } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { useDemo } from "@/features/demo/context";
import { useI18n } from "@/lib/i18n";

type Semana = {
  inicio: string;
  rotulo: string;
  versao: number;
  itens: string[];
  base: number;
  presencas: number;
  faltas: number;
  cancelados: number;
  incertos: number;
};
const campo =
  "min-h-11 w-full min-w-0 rounded-[var(--radius)] border border-border bg-background px-3 text-base text-foreground";
const caixa =
  "grid min-w-0 content-start gap-3 rounded-[var(--radius)] bg-card p-4 text-card-foreground shadow-sm";
const rpc = supabase.rpc.bind(supabase) as unknown as (
  op: string,
  args: Record<string, unknown>,
) => Promise<{ data: Semana[]; error: unknown }>;
const campos = ["base", "presencas", "faltas", "cancelados", "incertos"] as const;

export function Experimentos({ shopId }: { shopId: string }) {
  const { session } = useAuthSession();
  const demo = useDemo();
  return session && !demo ? (
    <Revisao key={shopId + session.user.id} loja={shopId} conta={session.user.id} />
  ) : null;
}

function Revisao({ loja, conta }: { loja: string; conta: string }) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const chave = ["revisao-semanal", loja, conta];
  const [indice, selecionar] = useState(2);
  const [edicao, editar] = useState<Semana | null>(null);
  const [estado, alterar] = useState<"erro" | "aguarde" | "salvo" | null>(null);
  const dados = useQuery({
    queryKey: chave,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await rpc("intel_experimentos", { p_loja: loja });
      if (error || data?.length !== 15) throw new Error();
      return data;
    },
  });
  const semanas = dados.data;
  const atualizar = (
    <button
      type="button"
      className="action-button action-edit"
      disabled={dados.isFetching || estado === "aguarde"}
      onClick={() => {
        editar(null);
        alterar(null);
        void dados.refetch();
      }}
    >
      <RefreshCw aria-hidden className="size-4" />
      {t("intel.experimentos.atualizar")}
    </button>
  );
  if (dados.isError)
    return (
      <div className={caixa}>
        <p role="alert">{t("intel.experimentos.erro")}</p>
        {atualizar}
      </div>
    );
  if (!semanas) return <p role="status">{t("intel.experimentos.aguarde")}</p>;
  const plano = edicao ?? semanas[0];
  const itens = plano.itens.map((x) => x.trim()).filter(Boolean);
  const repetido = new Set(itens.map((s) => s.toLowerCase())).size !== itens.length;
  const depois = semanas[indice],
    antes = semanas[indice + 1];
  const suficiente = [antes, depois].every((x) => x.base > 0 && x.incertos * 10 <= x.base);
  const delta = depois.presencas - antes.presencas;
  async function salvar() {
    if (estado === "aguarde" || !edicao || repetido) return;
    alterar("aguarde");
    try {
      const { data, error } = await rpc("intel_experimentos", {
        p_loja: loja,
        p_decisoes: itens,
        p_versao: plano.versao,
        p_semana: plano.inicio,
      });
      if (error) throw error;
      cache.setQueryData(chave, data);
      editar(null);
      alterar("salvo");
    } catch {
      alterar("erro");
    }
  }
  return (
    <section className="grid min-w-0 gap-4">
      <div className={caixa}>
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <CalendarRange aria-hidden className="size-5" />
          {t("intel.experimentos.titulo")}
        </h3>
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          {t("intel.experimentos.periodo")}
          <select
            className={campo}
            value={indice}
            onChange={(ev) => selecionar(Number(ev.target.value))}
          >
            {semanas.slice(2, -1).map((x, i) => (
              <option key={x.inicio} value={i + 2}>
                {x.rotulo}
              </option>
            ))}
          </select>
        </label>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {[antes, depois].map((s, i) => (
            <div
              key={s.inicio}
              className="grid min-w-0 gap-1 rounded-[var(--radius)] bg-muted p-3 text-sm text-foreground"
            >
              <strong>{t(i ? "intel.experimentos.depois" : "intel.experimentos.antes")}</strong>
              <p>{s.rotulo}</p>
              <dl>
                {campos.map((c) => (
                  <div key={c} className="flex justify-between gap-2 py-1">
                    <dt>{t(`intel.experimentos.${c}`)}</dt>
                    <dd className="font-semibold tabular-nums">{s[c]}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
        <p className="flex items-center gap-2">
          <ChartNoAxesCombined className="size-5 shrink-0" aria-hidden />
          {suficiente ? (
            <strong>
              {t("intel.experimentos.variacao")} {delta > 0 ? "+" : ""}
              {delta}
            </strong>
          ) : (
            t("intel.experimentos.incerto")
          )}
        </p>
        <p className="text-sm">{t("intel.experimentos.comparar")}</p>
        <strong>
          {t("intel.experimentos.equipe")} · {depois.rotulo}
        </strong>
        {depois.itens.length ? (
          <ul className="list-disc pl-5 [overflow-wrap:anywhere]">
            {depois.itens.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        ) : (
          <p>{t("intel.experimentos.vazio")}</p>
        )}
      </div>
      <div className={caixa}>
        {semanas[1].itens.length > 0 && (
          <>
            <strong>
              {t("intel.experimentos.emCurso")} · {semanas[1].rotulo}
            </strong>
            <ul className="list-disc pl-5 [overflow-wrap:anywhere]">
              {semanas[1].itens.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </>
        )}
        <h3 className="flex flex-wrap items-center gap-2 font-bold">
          <ClipboardCheck aria-hidden className="size-5" />
          {t("intel.experimentos.plano")} · {plano.rotulo}
        </h3>
        <p className="text-sm">{t("intel.experimentos.orientar")}</p>
        {[0, 1, 2].map((i) => (
          <label className="grid min-w-0 gap-1 text-sm" key={i}>
            {t("intel.experimentos.decisao", { n: i + 1 })}
            <input
              className={campo}
              value={plano.itens[i] ?? ""}
              maxLength={140}
              disabled={estado === "aguarde"}
              onChange={(ev) => {
                const novos = [0, 1, 2].map((j) =>
                  j === i ? ev.target.value : (plano.itens[j] ?? ""),
                );
                editar({ ...plano, itens: novos });
                alterar(null);
              }}
            />
          </label>
        ))}
        {repetido && <p role="alert">{t("intel.experimentos.duplicado")}</p>}
        <button
          type="button"
          className="action-button action-confirm"
          disabled={!edicao || repetido || estado === "aguarde"}
          onClick={() => void salvar()}
        >
          <Save className="size-4" aria-hidden />
          {t("intel.experimentos.salvar")}
        </button>
        {estado && <p role="status">{t(`intel.experimentos.${estado}`)}</p>}
        {estado === "erro" && atualizar}
      </div>
    </section>
  );
}
