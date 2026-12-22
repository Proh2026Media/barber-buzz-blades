import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { shiftDateKey } from "@/lib/shop/appointments";
import { totais, type Linha } from "./modelo";
import "./site.css";

const nomes: Record<string, MessageKey> = {
  iniciar: "site.iniciar",
  profissional: "site.profissional",
  servico: "booking.service",
  dia: "site.dia",
  hora: "site.hora",
  identificacao: "site.identificacao",
  revisao: "site.revisao",
  confirmar: "site.confirmar",
  ativa: "site.ativa",
  antes: "site.antes",
  sem_vagas: "site.semVagas",
  perdido: "site.perdido",
  erro: "site.falha",
  login: "site.login",
  convertida: "site.convertidas",
};
export function Conversao({ loja, dia, revisao }: { loja: string; dia: string; revisao: number }) {
  const { t, intlLocale } = useI18n();
  const demo = useDemo();
  const [dias, periodo] = useState(1);
  const de = shiftDateKey(dia, 1 - dias);
  const dados = useQuery({
    queryKey: ["site-conversao", loja, de, dia, revisao],
    enabled: !demo,
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("site_relatorio", { p_loja: loja, p_de: de, p_ate: dia })
        .abortSignal(signal);
      if (error && !["PGRST202", "42883", "42501"].includes(error.code)) throw error;
      return data as unknown as {
        linhas: Linha[];
        proprio: boolean;
        etapas: Record<string, number>;
      } | null;
    },
  });
  if (demo || dados.data === null) return null;
  const linhas = dados.data?.linhas ?? [];
  const grupos = Array.from(
    new Set(linhas.map((l) => JSON.stringify([l.link, l.profissional, l.ambiente, l.formato]))),
  );
  const taxa = (valor: number | null) =>
    valor == null
      ? "—"
      : valor.toLocaleString(intlLocale, { style: "percent", maximumFractionDigits: 1 });
  const resumo = totais(linhas);
  return (
    <details className="site-relatorio" hidden={dados.isPending} aria-busy={dados.isPending}>
      <summary>
        {t("site.conversao")} · {taxa(resumo.taxa)}
      </summary>
      <label>
        {t("site.periodo")}{" "}
        <select value={dias} onChange={(e) => periodo(Number(e.target.value))}>
          {[1, 7, 30, 90].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? t("site.dia") : t("site.dias", { n })}
            </option>
          ))}
        </select>
      </label>
      {dados.isError ? (
        <button type="button" className="action-button" onClick={() => void dados.refetch()}>
          {t("visual.retry")}
        </button>
      ) : (
        <>
          <p>{t(dados.data?.proprio ? "site.soMeu" : "site.amostra")}</p>
          {!resumo.visitas ? (
            <p>{t("site.vazio")}</p>
          ) : (
            <>
              <dl>
                {(["visitas", "inicios", "convertidas", "reservas"] as const).map((k) => (
                  <div key={k}>
                    <dt>{t(`site.${k}`)}</dt>
                    <dd>{resumo[k]}</dd>
                  </div>
                ))}
              </dl>
              <h3>{t("site.passos")}</h3>
              <ul>
                {Object.entries(dados.data?.etapas ?? {}).map(([k, n]) => (
                  <li key={k}>
                    {t(nomes[k])} · <b>{n}</b>
                  </li>
                ))}
              </ul>
              <h3>{t("site.situacao")}</h3>
              <p>{t("site.tempo")}</p>
              <ul>
                {Array.from(new Set(linhas.map((l) => l.resultado_final))).map((k) => (
                  <li key={k}>
                    {t(nomes[k])} ·{" "}
                    <b>{totais(linhas.filter((l) => l.resultado_final === k)).visitas}</b>
                  </li>
                ))}
              </ul>
              <h3>{t("site.origens")}</h3>
              {grupos.map((chave) => {
                const grupo = linhas.filter(
                  (l) => JSON.stringify([l.link, l.profissional, l.ambiente, l.formato]) === chave,
                );
                const { profissional, ambiente, formato } = grupo[0];
                const soma = totais(grupo);
                return (
                  <details key={chave}>
                    <summary>
                      {profissional || t("site.loja")}
                      {profissional &&
                      linhas.some(
                        (l) => l.profissional === profissional && l.link !== grupo[0].link,
                      )
                        ? " · /" + grupo[0].link
                        : ""}{" "}
                      · {t(`site.${formato}`)} · {t(`site.${ambiente}`)} · {taxa(soma.taxa)}
                    </summary>
                    <p>
                      {t("site.convertidas")} {soma.convertidas} / {soma.visitas} ·{" "}
                      {t("site.inicios")} {soma.inicios} · {t("site.reservas")} {soma.reservas}
                    </p>
                    <ul>
                      {grupo.map((l, i) => (
                        <li key={i}>
                          {t(nomes[l.resultado_final])} · {l.visitas}
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </>
          )}
        </>
      )}
    </details>
  );
}
