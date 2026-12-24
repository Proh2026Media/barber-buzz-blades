import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChartNoAxesCombined,
  Check,
  Copy,
  Search,
  Link2,
  Timer,
  MousePointerClick,
  Users,
  CalendarCheck,
  UserRoundCheck,
} from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useDemo } from "@/features/demo/context";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import {
  campanhas,
  canais,
  linkVitrine,
  custoPorPrimeira,
  type Canal,
  type Campanha,
} from "../site/aquisicao";

const filtros = ["canal", "campanha", "modelo", "versao", "ambiente", "tela", "semana"] as const;
type Filtro = (typeof filtros)[number];
type Grupo = {
  tipo: Filtro | "total";
  nome: string;
  visitas: number;
  confirmadas: number;
  presencas: number;
  avaliaveis: number;
  realizadas: number;
  primeiras: number;
  segundas: number;
};
const rotulos: Record<string, MessageKey> = {
  instagram: "intel.vitrine.instagram",
  google: "intel.vitrine.google",
  indicacao: "intel.vitrine.indicacao",
  whatsapp: "intel.vitrine.whatsapp",
  qr: "intel.vitrine.qr",
  sem_marcacao: "intel.vitrine.sem_marcacao",
  computador: "intel.vitrine.computador",
  tablet: "intel.vitrine.tablet",
  celular: "intel.vitrine.celular",
  web: "site.web",
  pwa: "site.pwa",
  agenda: "site.agenda",
  continua: "site.modelo.continua",
  galeria: "site.modelo.galeria",
  scrooll: "site.modelo.scrooll",
  editorial: "site.modelo.editorial",
  profissional: "site.profissional",
  servico: "booking.service",
  dia: "site.dia",
  hora: "site.hora",
  identificacao: "site.identificacao",
  retorno: "intel.vitrine.retorno",
  revisao: "site.revisao",
  confirmar: "site.confirmar",
  manha: "booking.morning",
  tarde: "booking.afternoon",
  noite: "booking.evening",
};
const causas = [
  "falhas",
  "catalogo",
  "fechadas",
  "protecao",
  "retornos",
  "deslocadas",
  "sem_solucao",
] as const;
type Demanda = Record<(typeof causas)[number], number> & {
  nome: string;
  buscas: number;
  livres: number;
  semanas: number;
};
type Painel = {
  site: string;
  grupos: Grupo[];
  etapas: { passo: string; visitas: number; elegiveis: number }[];
  prazos: {
    minutos: number;
    iniciadas: number;
    retomadas: number;
    liberadas: number;
    expiradas: number;
    confirmadas: number;
  }[];
  demanda: Demanda[];
  turnos: Record<string, number>;
};

const controle =
  "block min-h-11 w-full min-w-0 rounded-[var(--control-radius)] border border-border bg-background px-3 text-sm text-foreground";
const nota = "text-sm text-muted-foreground";
const divisao = "grid min-w-0 gap-3 border-t border-border pt-3";
const resumo = "flex min-h-11 cursor-pointer items-center gap-2 font-semibold";

function Divulgacao({ site }: { site: string }) {
  const { t } = useI18n();
  const [canal, selecao] = useState<Canal>("instagram");
  const [codigo, escolher] = useState<Campanha>("a");
  const [aviso, mostrar] = useState<{ link: string; ok: boolean }>();
  const link = linkVitrine(site, canal, codigo);
  const copiado = aviso?.link === link && aviso.ok;
  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      mostrar({ link, ok: true });
    } catch {
      mostrar({ link, ok: false });
    }
  }
  return (
    <details className="min-w-0">
      <summary className={resumo}>
        <Link2 aria-hidden size={18} />
        {t("intel.vitrine.link")}
      </summary>
      <div className="grid min-w-0 gap-3">
        <p className={nota}>{t("intel.vitrine.linkAjuda")}</p>
        <div className="grid min-w-0 grid-cols-2 gap-2">
          <label className="min-w-0 text-sm">
            {t("intel.vitrine.canal")}
            <select
              value={canal}
              className={controle}
              onChange={(e) => {
                mostrar(undefined);
                selecao(e.target.value as Canal);
              }}
            >
              {canais.map((c) => (
                <option value={c} key={c}>
                  {t(rotulos[c])}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-sm">
            {t("intel.vitrine.campanha")}
            <select
              value={codigo}
              className={controle}
              onChange={(e) => {
                mostrar(undefined);
                escolher(e.target.value as Campanha);
              }}
            >
              {campanhas.map((c) => (
                <option value={c} key={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
        </div>
        <input
          className={controle}
          readOnly
          value={link}
          aria-label={t("intel.vitrine.link")}
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          className="action-button action-confirm w-fit"
          onClick={() => void copiar()}
        >
          {copiado ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          {t(copiado ? "intel.vitrine.copiado" : "intel.vitrine.copiar")}
        </button>
        <span role="status">
          {aviso?.link === link && !aviso.ok ? t("intel.vitrine.manual") : ""}
        </span>
      </div>
    </details>
  );
}
function Estimativa({ primeiras }: { primeiras: number }) {
  const { t, intlLocale } = useI18n();
  const [gasto, mudar] = useState("");
  const custo = custoPorPrimeira(gasto, primeiras);
  return (
    <details>
      <summary className={resumo}>{t("intel.vitrine.simular")}</summary>
      <label className="grid gap-1 text-sm">
        {t("intel.vitrine.gasto")}
        <input
          className={controle}
          inputMode="decimal"
          maxLength={12}
          value={gasto}
          onChange={(e) => mudar(e.target.value)}
          aria-invalid={Boolean(gasto && custo === null)}
        />
      </label>
      <output className="text-sm font-semibold">
        {custo === null
          ? gasto
            ? t("intel.vitrine.invalido")
            : ""
          : t("intel.vitrine.custo", {
              valor: custo.toLocaleString(intlLocale, { style: "currency", currency: "BRL" }),
            })}
      </output>
    </details>
  );
}
function Conversoes({ grupos }: { grupos: Grupo[] }) {
  const { t, intlLocale } = useI18n();
  const [filtro, mudar] = useState<Filtro>("canal");
  const total = grupos.find((g) => g.tipo === "total");
  if (!total) return <p className={nota}>{t("intel.vitrine.vazio")}</p>;
  const linhas = grupos.filter((g) => g.tipo === filtro);
  if (filtro === "semana") linhas.sort((a, b) => b.nome.localeCompare(a.nome));
  function legenda(g: Grupo) {
    if (g.tipo === "semana") return new Date(g.nome + "T12:00:00").toLocaleDateString(intlLocale);
    const [nome, versao] = g.nome.split("/");
    return t(rotulos[nome]) + (versao ? " · " + versao.toUpperCase() : "");
  }
  return (
    <div className={divisao}>
      <dl className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(130px,100%),1fr))]">
        {(
          [
            [Users, "visitas", total.visitas],
            [CalendarCheck, "reservas", total.confirmadas],
            [UserRoundCheck, "presencas", total.presencas],
          ] as const
        ).map(([Icon, k, n]) => (
          <div
            key={k}
            className="grid content-between gap-1 rounded-[var(--control-radius)] bg-muted p-3"
          >
            <dt className="text-sm">
              <Icon size={18} className="mb-1" aria-hidden />
              {t(`intel.vitrine.${k}`)}
            </dt>
            <dd className="text-xl font-bold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      <p className={nota}>{t("intel.vitrine.criterio")}</p>
      <label className="min-w-0 text-sm font-semibold">
        {t("intel.vitrine.comparar")}
        <select
          className={controle}
          value={filtro}
          onChange={(e) => mudar(e.target.value as Filtro)}
        >
          {filtros.map((f) => (
            <option key={f} value={f}>
              {t(`intel.vitrine.${f}`)}
            </option>
          ))}
        </select>
      </label>
      {linhas.length === 0 ? (
        <p>{t("intel.vitrine.grupoVazio")}</p>
      ) : (
        linhas.map((g) => {
          const tx = g.avaliaveis >= 5 ? g.realizadas / g.avaliaveis : null;
          return (
            <div className="grid gap-1" key={g.nome}>
              <h4 className="font-semibold">{legenda(g)}</h4>
              <p className="text-sm">
                {t("intel.vitrine.resumo", {
                  visitas: g.visitas,
                  confirmadas: g.confirmadas,
                  presencas: g.presencas,
                })}
              </p>
              {tx !== null && (
                <div
                  className="h-2 overflow-hidden rounded-[var(--control-radius)] bg-muted"
                  aria-hidden
                >
                  <div className="h-full bg-foreground" style={{ width: tx * 100 + "%" }} />
                </div>
              )}
              <p className="text-sm font-semibold">
                {tx === null
                  ? t("intel.vitrine.pendente")
                  : t("intel.vitrine.taxa", {
                      taxa: tx.toLocaleString(intlLocale, {
                        style: "percent",
                        maximumFractionDigits: 1,
                      }),
                      n: g.realizadas,
                      base: g.avaliaveis,
                    })}
              </p>
              {(filtro === "canal" || filtro === "campanha") && (
                <p className={nota}>
                  {t("intel.vitrine.segunda", { primeiras: g.primeiras, segundas: g.segundas })}
                </p>
              )}
              {filtro === "campanha" && g.primeiras > 0 && <Estimativa primeiras={g.primeiras} />}
            </div>
          );
        })
      )}
      {linhas.length > 0 && (
        <p className={nota}>
          {t("intel.vitrine.janela")}{" "}
          {(filtro === "canal" || filtro === "campanha") && t("intel.vitrine.cuidado")}
        </p>
      )}
    </div>
  );
}
function Procura({ dados }: { dados: Painel }) {
  const { t } = useI18n();
  const turnos = Object.entries(dados.turnos);
  const ordem = [
    "profissional",
    "servico",
    "dia",
    "hora",
    "identificacao",
    "retorno",
    "revisao",
    "confirmar",
  ];
  return (
    <>
      <div className={divisao}>
        <h4 className={resumo}>
          <Search size={18} aria-hidden />
          {t("intel.vitrine.procura")}
        </h4>
        <p className={nota}>{t("intel.vitrine.procAjuda")}</p>
        {!dados.demanda.length && <p>{t("intel.vitrine.grupoVazio")}</p>}
        {dados.demanda.map((d, i) => (
          <div key={i} className="grid gap-1 text-sm">
            <strong>{d.nome}</strong>
            <p>{t("intel.vitrine.dias", { buscas: d.buscas, livres: d.livres })}</p>
            {causas.map((k) => d[k] > 0 && <p key={k}>{t(`intel.vitrine.${k}`, { n: d[k] })}</p>)}
            {d.semanas >= 4 && <p className="font-semibold">{t("intel.vitrine.teste")}</p>}
          </div>
        ))}
        {turnos.length > 0 && (
          <div className="grid gap-1 text-sm">
            <strong>{t("intel.vitrine.turnos")}</strong>
            {turnos.map(([k, n]) => (
              <span key={k}>
                {t(rotulos[k])} · {n}
              </span>
            ))}
          </div>
        )}
      </div>
      <details className="min-w-0">
        <summary className={resumo}>
          <MousePointerClick size={18} aria-hidden />
          {t("intel.vitrine.acesso")}
        </summary>
        <p className={nota}>{t("intel.vitrine.acessoAjuda")}</p>
        <dl>
          {ordem.map((passo) => {
            const etapa = dados.etapas.find((x) => x.passo === passo);
            return (
              etapa && (
                <div className="flex flex-wrap justify-between gap-1 py-1 text-sm" key={passo}>
                  <dt>{t(rotulos[passo])}</dt>
                  <dd className="font-semibold tabular-nums">
                    {etapa.visitas} / {etapa.elegiveis}
                  </dd>
                </div>
              )
            );
          })}
        </dl>
      </details>
      {dados.prazos.length > 0 && (
        <details className="min-w-0">
          <summary className={resumo}>
            <Timer size={18} aria-hidden />
            {t("intel.vitrine.prazos")}
          </summary>
          {dados.prazos.map((p) => (
            <div className="mb-2 text-sm" key={p.minutos}>
              <strong>{t("intel.vitrine.prazo", p)}</strong>
              <p>{t("intel.vitrine.balanco", p)}</p>
              {p.minutos === 8 && <p>{t("intel.vitrine.retomadas", { n: p.retomadas })}</p>}
            </div>
          ))}
        </details>
      )}
    </>
  );
}
export function Vitrine({ shopId }: { shopId: string }) {
  const { t } = useI18n();
  const [dias, periodo] = useState(28);
  const demo = useDemo();
  const { session } = useAuthSession(Boolean(demo));
  const consulta = useQuery({
    queryKey: ["intel-vitrine", shopId, session?.user.id, dias],
    gcTime: 0,
    enabled: Boolean(!demo && session?.user.id && shopId),
    retry: false,
    queryFn: async ({ signal }) => {
      const rpc = supabase.rpc.bind(supabase) as unknown as (
        nome: "intel_vitrine",
        args: { p_loja: string; p_dias: number },
      ) => {
        abortSignal: (s: AbortSignal) => PromiseLike<{ error: unknown; data: Painel | null }>;
      };
      const { data, error } = await rpc("intel_vitrine", {
        p_loja: shopId,
        p_dias: dias,
      }).abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  if (demo || !session || consulta.data === null) return null;
  const dados = consulta.data;
  return (
    <section
      className="grid min-w-0 gap-3 [overflow-wrap:anywhere]"
      aria-busy={consulta.isFetching}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={resumo}>
          <ChartNoAxesCombined size={20} aria-hidden />
          {t("intel.vitrine.titulo")}
        </h3>
        <select
          className={controle + " max-w-32"}
          aria-label={t("intel.vitrine.periodo")}
          value={dias}
          onChange={(e) => periodo(Number(e.target.value))}
        >
          {[7, 28, 56, 90].map((n) => (
            <option value={n} key={n}>
              {t("site.dias", { n })}
            </option>
          ))}
        </select>
      </div>
      {consulta.isError ? (
        <div role="alert">
          <p>{t("intel.vitrine.erro")}</p>
          <button type="button" className="action-button" onClick={() => void consulta.refetch()}>
            {t("visual.retry")}
          </button>
        </div>
      ) : !dados ? (
        <span role="status">{t("intel.vitrine.buscar")}</span>
      ) : (
        <>
          <Divulgacao key={shopId} site={dados.site} />
          <Conversoes grupos={dados.grupos} />
          {dados.grupos.length > 0 && <Procura dados={dados} />}
        </>
      )}
    </section>
  );
}
