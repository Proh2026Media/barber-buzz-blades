import { useState, lazy, Suspense } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BellRing,
  CalendarPlus,
  CalendarCheck,
  ChevronLeft,
  ChartNoAxesCombined,
  Clock3,
  Hourglass,
  ListChecks,
  Mail,
  Package,
  RefreshCw,
  Repeat2,
  Save,
  Send,
  Settings2,
  UserRoundCheck,
  UserRoundX,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useConsulta, type Config, type Recurso } from "./api";

const Vitrine = lazy(async () => ({ default: (await import("./Vitrine")).Vitrine }));
const Resultados = lazy(async () => ({ default: (await import("./Resultados")).Resultados }));
const Encaixes = lazy(async () => ({ default: (await import("./Encaixes")).Encaixes }));
const Capacidade = lazy(async () => ({ default: (await import("./Capacidade")).Capacidade }));
const Experimentos = lazy(async () => ({ default: (await import("./Experimentos")).Experimentos }));
const Experiencia = lazy(async () => ({ default: (await import("./Experiencia")).Experiencia }));
const areas: [Recurso, LucideIcon][] = [
  ["diagnostico", Activity],
  ["encaixes", CalendarPlus],
  ["retorno", Repeat2],
  ["vitrine", ChartNoAxesCombined],
  ["produtos", Package],
];
const leve = "text-sm leading-relaxed text-muted-foreground";
const botao =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm font-semibold hover:bg-accent focus-visible:ring-2 disabled:opacity-60";
type Resumo = {
  clientes: number;
  porLoja: number;
  porCliente: number;
  rodizio: null | { nome: string; id: string; aceites: number; presencas: number }[];
  total: number;
  atendidos: number;
  incertos: number;
  faltas: number;
  cancelados: number;
  tardios: number;
  google: number;
  reocupados: number;
  liberados: number;
  fila: number;
  filaPresentes: number;
  espera: number | null;
  esperaAmostra: number;
  p90: number;
  precos: number | null;
  semPreco: number;
  agendaram: number;
  comConta: number;
  retencao: { dias: number; base: number; voltas: number }[];
  duracao: { servico: string; amostra: number; minutos: number; p90: number }[];
};
type Sugestao = { origem: string; ciclo: number; amostra: number; texto: string; nome: string };
type Lista = { lista: Sugestao[]; enviados: number; preparados: number; voltaram: number };

function Estado({ erro, repetir }: { erro: boolean; repetir: () => void }) {
  const { t } = useI18n();
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 p-2 text-sm">
      {t(erro ? "intel.erro" : "intel.carregando")}
      {erro && (
        <button type="button" className={botao} onClick={repetir}>
          <RefreshCw className="size-4" aria-hidden />
          {t("intel.atualizar")}
        </button>
      )}
    </div>
  );
}
function Retornos({ loja, usuario }: { loja: string; usuario: string }) {
  const { consultar, pronto } = useConsulta(usuario);
  const { t } = useI18n();
  const [escolha, revisar] = useState<Sugestao | null>(null);
  const consulta = useQuery({
    enabled: pronto,
    queryKey: ["intel-retornos", loja, usuario],
    retry: false,
    gcTime: 0,
    queryFn: () => consultar<Lista>("intel_retornos", loja),
  });
  const enviar = useMutation({
    mutationFn: (s: Sugestao) =>
      consultar("intel_retornos", loja, { p_origem: s.origem, p_texto: s.texto }),
    onSettled: async () => {
      revisar(null);
      await consulta.refetch();
    },
  });
  const d = pronto ? consulta.data : undefined;
  if (!d || consulta.isError)
    return <Estado erro={consulta.isError} repetir={() => void consulta.refetch()} />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">{t("intel.retorno")}</h3>
        <button
          type="button"
          className={botao}
          disabled={consulta.isFetching || enviar.isPending}
          onClick={() => {
            revisar(null);
            enviar.reset();
            void consulta.refetch();
          }}
        >
          <RefreshCw className="size-4" aria-hidden />
          {t("intel.atualizar")}
        </button>
      </div>
      {enviar.isSuccess && <p role="status">{t("intel.aguardando")}</p>}
      {enviar.isError && <p role="alert">{t("intel.impedido")}</p>}
      {d.lista.length === 0 && <p className={leve}>{t("intel.semRetornos")}</p>}
      {d.lista.map((s) => (
        <div className="space-y-3 rounded-2xl bg-muted/60 p-4" key={s.origem}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <strong className="flex items-center gap-2 [overflow-wrap:anywhere]">
                <UserRoundCheck aria-hidden className="size-5 shrink-0" />
                {s.nome}
              </strong>
              <p className={leve}>{t("intel.retornoDias", { dias: s.ciclo, n: s.amostra })}</p>
            </div>
            {escolha?.origem !== s.origem && (
              <button
                type="button"
                className={botao}
                disabled={enviar.isPending}
                onClick={() => {
                  revisar(s);
                  enviar.reset();
                }}
              >
                <Mail aria-hidden className="size-4" />
                {t("intel.rever")}
              </button>
            )}
          </div>
          {escolha?.origem === s.origem && (
            <>
              <p className="whitespace-pre-line rounded-xl bg-card p-3 text-sm [overflow-wrap:anywhere]">
                {escolha.texto}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={botao}
                  onClick={() => revisar(null)}
                  disabled={enviar.isPending}
                >
                  {t("intel.voltar")}
                </button>
                <button
                  type="button"
                  className="action-button action-confirm"
                  disabled={enviar.isPending}
                  onClick={() => enviar.mutate(escolha)}
                >
                  <Send className="size-4" aria-hidden />
                  {t("intel.enviar")}
                </button>
              </div>
            </>
          )}
        </div>
      ))}
      <p className={leve}>
        {t("intel.historico", { fila: d.preparados, enviados: d.enviados, voltaram: d.voltaram })}{" "}
        {d.voltaram > 0 && t("intel.efeito")}
      </p>
    </div>
  );
}

function Indicador({
  icone: Icone,
  nome,
  valor,
}: {
  icone: LucideIcon;
  nome: MessageKey;
  valor: number | string;
}) {
  const { t } = useI18n();
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-muted/60 p-3">
      <Icone className="mb-1 size-5 text-gold" aria-hidden />
      <strong className="text-xl tabular-nums">{valor}</strong>
      <span className="text-sm leading-snug">{t(nome)}</span>
    </div>
  );
}
function Diagnostico({
  loja,
  usuario,
  encaixes,
}: {
  loja: string;
  usuario: string;
  encaixes: boolean;
}) {
  const { consultar, pronto } = useConsulta(usuario);
  const { t, intlLocale } = useI18n();
  const [dias, definir] = useState(30);
  const q = useQuery({
    enabled: pronto,
    queryKey: ["intel-resumo", loja, usuario, dias],
    gcTime: 0,
    retry: false,
    queryFn: () => consultar<Resumo>("intel_resumo", loja, { p_dias: dias }),
  });
  const r = pronto ? q.data : undefined;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          className="min-h-11 max-w-full rounded-xl border border-border bg-background px-3 text-base"
          aria-label={t("intel.diagnostico")}
          value={dias}
          onChange={(e) => definir(Number(e.target.value))}
        >
          {[7, 30, 90].map((n) => (
            <option key={n} value={n}>
              {t("intel.dias", { dias: n })}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={botao}
          onClick={() => void q.refetch()}
          disabled={q.isFetching}
        >
          <RefreshCw className="size-4" aria-hidden />
          {t("intel.atualizar")}
        </button>
      </div>
      {!r || q.isError ? (
        <Estado erro={q.isError} repetir={() => void q.refetch()} />
      ) : (
        <>
          <div className="rounded-2xl bg-muted/60 p-4">
            <h3 className="mb-1 flex items-center gap-2 font-semibold">
              <BellRing className="size-5 shrink-0 text-gold" aria-hidden />
              {t("intel.prioridade")}
            </h3>
            <p className="text-sm">
              {r.google
                ? t("intel.google", { total: r.google })
                : r.incertos
                  ? t("intel.incertosHint")
                  : r.tardios
                    ? t("intel.prioridadeTarde")
                    : !r.total
                      ? t("intel.vazio")
                      : r.liberados > r.reocupados && encaixes
                        ? t("intel.prioridadeAgenda")
                        : t("intel.prioridadeOk")}
            </p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(8rem,100%),1fr))] gap-2">
            <Indicador icone={UserRoundCheck} nome="intel.presencas" valor={r.atendidos} />
            <Indicador icone={Users} nome="intel.clientes" valor={r.clientes} />
            <Indicador icone={UserRoundX} nome="intel.faltas" valor={r.faltas} />
            <Indicador icone={CalendarCheck} nome="intel.cancelados" valor={r.cancelados} />
            <Indicador icone={Hourglass} nome="intel.incertos" valor={r.incertos} />
            <Indicador icone={Clock3} nome="intel.tardios" valor={r.tardios} />
          </div>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr))]">
            <div className="space-y-2">
              <h3 className="flex items-center gap-2 font-bold">
                <CalendarPlus className="size-5 shrink-0" aria-hidden />
                {t("intel.vagas")}
              </h3>
              {r.liberados > 0 ? (
                <>
                  <strong className="text-2xl tabular-nums">
                    {t("intel.minutos", { usados: r.reocupados, livres: r.liberados })}
                  </strong>
                  <progress
                    aria-label={t("intel.vagas")}
                    className="block h-2 w-full overflow-hidden rounded-lg accent-primary"
                    max={r.liberados}
                    value={r.reocupados}
                  />
                  <p className={leve}>{t("intel.minutosHint")}</p>
                </>
              ) : (
                <p className={leve}>{t("intel.vazio")}</p>
              )}
              {r.fila > 0 && (
                <p className="text-sm">
                  {t("intel.resumoFila", { presencas: r.filaPresentes, total: r.fila })}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="flex items-center gap-2 font-bold">
                <Repeat2 className="size-5 shrink-0" aria-hidden />
                {t("intel.coortes")}
              </h3>
              {r.retencao.map((c) => (
                <div className="flex flex-wrap justify-between gap-1 text-sm" key={c.dias}>
                  <span>{t("intel.voltas", { dias: c.dias })}</span>
                  <b>{c.base ? c.voltas + " / " + c.base : "—"}</b>
                </div>
              ))}
              <p className={leve}>{t("intel.coortesHint")}</p>
              {r.comConta > 0 && (
                <div className="text-sm">
                  {t("intel.saida")}{" "}
                  <b>
                    {r.agendaram} / {r.comConta}
                  </b>
                </div>
              )}
            </div>
          </div>
          {r.cancelados > 0 && (
            <p className={leve}>
              {t("intel.origens", {
                cliente: r.porCliente,
                loja: r.porLoja,
                outros: r.cancelados - r.porCliente - r.porLoja,
              })}
            </p>
          )}
          {r.rodizio && (
            <div className="space-y-1 rounded-xl bg-muted/50 p-3">
              <h3 className="font-semibold">{t("intel.rodizio")}</h3>
              {r.rodizio.map((p) => (
                <div key={p.id} className="flex flex-wrap justify-between gap-2 text-sm">
                  <b>{p.nome}</b>
                  <span>{t("intel.aceites", { n: p.aceites, p: p.presencas })}</span>
                </div>
              ))}
            </div>
          )}
          {r.precos !== null && (
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="font-medium">
                {t("intel.cotado")} ·{" "}
                {new Intl.NumberFormat(intlLocale, { style: "currency", currency: "BRL" }).format(
                  r.precos / 100,
                )}
              </p>
              <p className={leve}>{t("intel.semPreco", { total: r.semPreco })}</p>
            </div>
          )}
          {(r.espera !== null || r.duracao.length > 0) && (
            <div className="space-y-2">
              <h3 className="flex items-center gap-2 font-semibold">
                <Clock3 aria-hidden className="size-5" />
                {t("intel.ritmo")}
              </h3>
              {[
                ...(r.espera !== null
                  ? [
                      {
                        servico: t("intel.espera"),
                        minutos: r.espera,
                        p90: r.p90,
                        amostra: r.esperaAmostra,
                      },
                    ]
                  : []),
                ...r.duracao,
              ].map((a, i) => (
                <div key={i} className="text-sm">
                  <b>{a.servico}</b> · {t("intel.amostra", { total: a.amostra })}
                  <p className={leve}>{t("intel.tempos", { tempo: a.minutos, p90: a.p90 })}</p>
                </div>
              ))}
            </div>
          )}
          <Capacidade shopId={loja} />
        </>
      )}
    </div>
  );
}

export function Painel({
  loja,
  usuario,
  config,
}: {
  loja: string;
  usuario: string;
  config: Config;
}) {
  const { consultar, pronto } = useConsulta(usuario);
  const { t } = useI18n();
  const cache = useQueryClient();
  const [secao, abrir] = useState<Recurso | "config" | null>(null);
  const [rascunho, editar] = useState<Config | null>(null);
  const ativos = areas.filter(([k]) => config.opcoes[k] && (k !== "produtos" || config.resultados));
  const atual =
    secao === "config" && config.editar
      ? "config"
      : (ativos.find(([k]) => k === secao)?.[0] ?? ativos[0]?.[0] ?? "config");
  const gravar = useMutation({
    mutationFn: (v: Config) =>
      consultar<Config>("intel_config", loja, { p_escolha: v.opcoes, p_versao: v.versao }),
    onSuccess: (v) => {
      cache.setQueryData(["intel-config", loja, usuario], v);
      editar(null);
      abrir(null);
    },
  });
  if (!pronto) return <p role="status">{t("intel.carregando")}</p>;
  const opcoes = rascunho?.opcoes ?? config.opcoes;
  return (
    <section className="min-w-0 space-y-4 rounded-2xl bg-card p-3 text-card-foreground [overflow-wrap:anywhere] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <ListChecks className="size-5 text-gold" aria-hidden />
            {t("intel.titulo")}
          </h2>
          <p className={leve}>{t(config.gestor ? "intel.loja" : "intel.propria")}</p>
        </div>
        {config.editar && ativos.length > 0 && (
          <button
            className={botao}
            type="button"
            onClick={() => {
              editar(null);
              gravar.reset();
              abrir(atual === "config" ? null : "config");
            }}
            disabled={gravar.isPending}
          >
            {atual === "config" ? (
              <ChevronLeft className="size-4" aria-hidden />
            ) : (
              <Settings2 className="size-4" aria-hidden />
            )}
            {t(atual === "config" ? "intel.voltar" : "intel.config")}
          </button>
        )}
      </div>
      {gravar.isSuccess && (
        <p role="status" className={leve}>
          {t("intel.pronto")}
        </p>
      )}
      {atual === "config" && config.editar ? (
        <div className="space-y-3">
          <p className={leve}>{t("intel.abertura")}</p>
          <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr))]">
            {areas.map(([k, I]) => (
              <label
                key={k}
                className={
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 " +
                  (opcoes[k] ? "border-primary bg-muted" : "border-border")
                }
              >
                <I className="size-5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">
                  <strong className="block">{t(`intel.${k}`)}</strong>
                  <span className={leve}>{t(`intel.${k}Hint`)}</span>
                </span>
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  disabled={gravar.isPending}
                  checked={opcoes[k]}
                  onChange={(e) => {
                    gravar.reset();
                    editar({
                      ...(rascunho ?? config),
                      opcoes: { ...opcoes, [k]: e.target.checked },
                    });
                  }}
                />
              </label>
            ))}
          </div>
          <p className={leve}>{t("intel.semEnvio")}</p>
          {gravar.isError && (
            <div role="alert" className="space-y-2">
              <p>
                {t(
                  (gravar.error as unknown as { code: string }).code === "40001"
                    ? "intel.conflito"
                    : "intel.erro",
                )}
              </p>
              <button
                type="button"
                className={botao}
                onClick={() => {
                  editar(null);
                  gravar.reset();
                  void cache.invalidateQueries({ queryKey: ["intel-config", loja, usuario] });
                }}
              >
                {t("intel.atualizar")}
              </button>
            </div>
          )}
          <button
            type="button"
            className="action-button action-confirm"
            disabled={!rascunho || gravar.isPending}
            onClick={() => rascunho && gravar.mutate(rascunho)}
          >
            <Save aria-hidden className="size-4" />
            {t("intel.salvar")}
          </button>
        </div>
      ) : (
        <>
          <div role="group" className="flex flex-wrap gap-2" aria-label={t("intel.titulo")}>
            {ativos.map(([k, I]) => (
              <button
                key={k}
                className={
                  botao +
                  " flex-auto whitespace-nowrap aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                }
                aria-pressed={atual === k}
                onClick={() => {
                  abrir(k);
                  gravar.reset();
                }}
                type="button"
              >
                <I className="size-4 shrink-0" aria-hidden />
                {t(`intel.${k}`)}
              </button>
            ))}
          </div>
          <Suspense fallback={<p role="status">{t("intel.carregando")}</p>}>
            {atual === "diagnostico" && (
              <Diagnostico loja={loja} usuario={usuario} encaixes={config.opcoes.encaixes} />
            )}
            {atual === "diagnostico" && config.gestor && (
              <Suspense fallback={null}>
                <Experimentos shopId={loja} />
                <Experiencia shopId={loja} />
              </Suspense>
            )}
            {atual === "retorno" && <Retornos loja={loja} usuario={usuario} />}
            {atual === "encaixes" && <Encaixes shopId={loja} />}
            {atual === "produtos" && <Resultados shopId={loja} />}
            {atual === "vitrine" && config.gestor && <Vitrine shopId={loja} />}
          </Suspense>
        </>
      )}
    </section>
  );
}
