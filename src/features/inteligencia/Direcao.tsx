import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Boxes,
  CalendarCheck,
  Check,
  ClipboardCheck,
  Headphones,
  RefreshCw,
  Save,
  Store,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { IconTile } from "@/components/visual/SectionHeader";
import { StatusBadge } from "@/components/visual/StatusBadge";
import { useDemo } from "@/features/demo/context";
import { reais } from "@/features/produtos/dados";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRpcError } from "@/lib/auth/optional-rpc";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { useI18n, type MessageKey } from "@/lib/i18n";

const canais = ["direto", "indicacao", "parceiro", "anuncio", "outro"] as const;
const campos = ["contratado", "recebido", "aquisicao", "custos", "minutos", "hora"] as const;
const semanas = [4, 8, 12];
type Canal = (typeof canais)[number];
type Registro = Record<(typeof campos)[number], number> & { versao: number; canal: Canal };
type Loja = {
  id: string;
  nome: string;
  estado: string;
  dias: number;
  reservou: boolean;
  ativada: boolean;
  recentes: number;
  anteriores: number;
  equipe: number;
  servicos: number;
  expediente: boolean;
  falha: boolean;
  erros: number;
  atrasados: number;
  modulos: number;
  ofertas: number;
  lembretes: number;
  semanas: (boolean | null)[];
  registro: (Registro & { saldo: number }) | null;
};
type Resposta = {
  data: Loja[] | null;
  error: { code?: string; message?: string } | null;
  status: number;
};
const rpc = supabase.rpc.bind(supabase) as unknown as (
  nome: "intel_direcao",
  args: { p_mes: string; p_loja?: string; p_registro?: Registro },
) => { abortSignal: (signal: AbortSignal) => PromiseLike<Resposta> };

const grade =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]";
const bloco =
  "grid min-w-0 content-start gap-3 rounded-[var(--radius)] bg-card p-4 text-card-foreground shadow-sm";
const grupo =
  "grid min-w-0 content-start gap-2 rounded-[var(--detail-radius)] bg-muted/60 p-3 text-foreground";
const campo =
  "w-full min-h-11 min-w-0 rounded-[var(--button-radius)] border border-input bg-background px-3 py-2 text-base text-foreground";
const rotulo = "grid min-w-0 content-end gap-1 text-sm font-medium";
const atencao = (l: Loja) => l.falha || l.erros > 0 || l.atrasados > 0;
const suporte = (r: Registro) => Math.round((r.minutos * r.hora) / 60);
const meses = () => {
  const agora = new Date();
  const mes = (agora.getUTCFullYear() - 2025) * 12 + agora.getUTCMonth();
  return Array.from({ length: mes + 1 }, (_, i) =>
    new Date(Date.UTC(2025, mes - i, 1)).toISOString().slice(0, 10),
  );
};

function Linha({ label, children }: { label: MessageKey; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
      <span>{t(label)}</span>
      <strong className="tabular-nums">{children}</strong>
    </div>
  );
}
function Indicador({ label, icone, n }: { label: MessageKey; icone: LucideIcon; n: number }) {
  const { t } = useI18n();
  return (
    <div className={grupo}>
      <div className="flex items-center justify-between gap-2">
        <IconTile icon={icone} size="sm" tone="muted" />
        <strong className="text-2xl tabular-nums">{n}</strong>
      </div>
      <span className="text-sm">{t(label)}</span>
    </div>
  );
}
function Operacao({ lojas }: { lojas: Loja[] }) {
  const { t } = useI18n();
  return (
    <section className={bloco}>
      <h3 className="flex items-center gap-2 font-bold">
        <Activity aria-hidden />
        {t("intel.direcao.agora")}
      </h3>
      <p className="text-sm text-muted-foreground">{t("intel.direcao.aviso")}</p>
      <div className="grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-4">
        <Indicador label="intel.direcao.lojas" icone={Store} n={lojas.length} />
        <Indicador
          label="intel.direcao.ativadas"
          icone={CalendarCheck}
          n={lojas.filter((l) => l.ativada).length}
        />
        <Indicador
          label="intel.direcao.modulos"
          icone={Boxes}
          n={lojas.filter((l) => l.modulos > 0).length}
        />
        <Indicador
          label="intel.direcao.acompanhar"
          icone={Headphones}
          n={lojas.filter(atencao).length}
        />
      </div>
      <h4 className="font-semibold">{t("intel.direcao.retencao")}</h4>
      <div className="grid min-w-0 gap-3 sm:grid-cols-3">
        {semanas.map((n, i) => {
          const total = lojas.filter((l) => l.semanas[i] != null).length;
          const sim = lojas.filter((l) => l.semanas[i]).length;
          return (
            <div className="grid min-w-0 gap-1 text-sm" key={n}>
              <span>{t("intel.direcao.semana", { n })}</span>
              <strong>
                {total ? t("intel.direcao.base", { n: sim, total }) : t("intel.direcao.vazia")}
              </strong>
              <div
                aria-hidden
                className="h-2 overflow-hidden rounded-[var(--detail-radius)] bg-muted"
              >
                <div
                  className="h-full bg-primary"
                  style={{ width: total ? (100 * sim) / total + "%" : "0%" }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{t("intel.direcao.definicao")}</p>
      <div className={grade}>
        {lojas.map((l) => (
          <details key={l.id} className={grupo + " self-start"}>
            <summary className="min-h-11 cursor-pointer">
              <strong>{l.nome}</strong>
              <span className="mt-1 flex flex-wrap gap-1">
                <StatusBadge
                  tone={l.estado === "active" ? "success" : "neutral"}
                  label={t(
                    l.estado === "active" ? "intel.direcao.lojaAtiva" : "intel.direcao.lojaPausa",
                  )}
                />
                {atencao(l) && <StatusBadge tone="warning" label={t("intel.direcao.acompanhar")} />}
              </span>
            </summary>
            {l.falha && <p className="text-sm font-medium">{t("intel.direcao.falha")}</p>}
            <Linha label="intel.direcao.dias">
              {l.reservou
                ? t("intel.direcao.qtdDias", { n: l.dias })
                : t("intel.direcao.semReserva")}
            </Linha>
            <Linha label="intel.direcao.expediente">
              {t(l.expediente ? "intel.direcao.sim" : "intel.direcao.nao")}
            </Linha>
            {(
              [
                "equipe",
                "servicos",
                "recentes",
                "anteriores",
                "ofertas",
                "lembretes",
                "erros",
                "atrasados",
              ] as const
            ).map((k) => (
              <Linha key={k} label={`intel.direcao.${k}`}>
                {l[k]}
              </Linha>
            ))}
            <Linha label="intel.direcao.ativos">{l.modulos}</Linha>
            {semanas.map((n, i) => (
              <div key={n} className="flex flex-wrap justify-between gap-1 text-sm">
                {t("intel.direcao.semana", { n })}
                <strong>
                  {t(
                    l.semanas[i] == null
                      ? "intel.direcao.vazia"
                      : l.semanas[i]
                        ? "intel.direcao.comVisita"
                        : "intel.direcao.semVisita",
                  )}
                </strong>
              </div>
            ))}
          </details>
        ))}
      </div>
    </section>
  );
}

function Valores({ registros }: { registros: Registro[] }) {
  const { intlLocale } = useI18n();
  const soma = (k: (typeof campos)[number]) => registros.reduce((s, r) => s + r[k], 0);
  const apoio = registros.reduce((s, r) => s + suporte(r), 0);
  const saldo = soma("recebido") - soma("custos") - soma("aquisicao") - apoio;
  return (
    <>
      {(["contratado", "recebido", "aquisicao", "custos"] as const).map((k) => (
        <Linha key={k} label={`intel.direcao.${k}`}>
          {reais(soma(k), intlLocale)}
        </Linha>
      ))}
      <Linha label="intel.direcao.minutos">{soma("minutos")}</Linha>
      {registros.length === 1 && (
        <Linha label="intel.direcao.hora">{reais(registros[0].hora, intlLocale)}</Linha>
      )}
      <Linha label="intel.direcao.suporte">{reais(apoio, intlLocale)}</Linha>
      <Linha label="intel.direcao.saldo">{reais(saldo, intlLocale)}</Linha>
    </>
  );
}

function revisar(form: HTMLFormElement, versao: number): Registro | null {
  const dados = new FormData(form);
  const canal = String(dados.get("canal")) as Canal;
  if (!canais.includes(canal)) return null;
  const registro: Registro = {
    canal,
    versao,
    minutos: 0,
    hora: 0,
    contratado: 0,
    recebido: 0,
    custos: 0,
    aquisicao: 0,
  };
  for (const k of campos) {
    const valor = String(dados.get(k) ?? "").trim();
    if (k === "minutos") {
      if (!/^\d{1,5}$/.test(valor) || Number(valor) > 44640) return null;
      registro.minutos = Number(valor);
    } else {
      if (!/^\d{1,7}([.,]\d{1,2})?$/.test(valor)) return null;
      registro[k] = Math.round(Number(valor.replace(",", ".")) * 100);
      if (registro[k] > (k === "hora" ? 99999999 : 999999999)) return null;
    }
  }
  return registro;
}

type Edicao = { id: string; mes: string; nome: string; anterior: Registro | null };
type Identidade = {
  userId: string;
  mes: string;
  mesLabel: string;
  atual: () => boolean;
  cabecalho: ReactNode;
};
function Competencia({
  userId,
  mes,
  mesLabel,
  atual,
  cabecalho,
  travado,
  ocupar,
}: Identidade & { travado: boolean; ocupar: (v: boolean) => void }) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const [selecao, selecionar] = useState("");
  const [edicao, editar] = useState<Edicao | null>(null);
  const [previa, prever] = useState<Registro | null>(null);
  const [mensagem, avisar] = useState<MessageKey | null>(null);
  const [salvo, confirmar] = useState("");
  const [enviando, enviar] = useState(false);
  const pendente = useRef<AbortController | null>(null);
  useEffect(() => () => pendente.current?.abort(), []);
  const chave = ["intel-direcao", userId, mes];
  const consulta = useQuery({
    queryKey: chave,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: !travado,
    queryFn: async ({ signal }) => {
      if (!atual()) return null;
      const { data, error, status } = await rpc("intel_direcao", { p_mes: mes }).abortSignal(
        signal,
      );
      if (!atual() || isMissingRpcError(error, status) || error?.code === "42501" || status === 401)
        return null;
      if (error || !data) throw error ?? new Error();
      return data;
    },
  });
  const lojas = consulta.data;
  const atualizar = (
    <button
      type="button"
      className="action-button action-neutral"
      disabled={enviando || consulta.isFetching}
      onClick={() => {
        editar(null);
        prever(null);
        ocupar(false);
        avisar(null);
        confirmar("");
        void consulta.refetch();
      }}
    >
      <RefreshCw aria-hidden />
      {t("intel.direcao.recarregar")}
    </button>
  );
  if (consulta.isError)
    return (
      <div role="alert">
        {t("intel.direcao.erro")} {atualizar}
      </div>
    );
  if (!lojas) return null;
  if (!lojas.length) return <p>{t("intel.direcao.semLojas")}</p>;
  const loja = lojas.find((l) => l.id === selecao) ?? lojas[0];
  const todos = lojas.flatMap((l) => (l.registro ? [l.registro] : []));
  const conflito =
    !!edicao &&
    (edicao.id !== loja.id ||
      edicao.mes !== mes ||
      edicao.nome !== loja.nome ||
      (edicao.anterior?.versao ?? 0) !== (loja.registro?.versao ?? 0) ||
      mensagem === "intel.direcao.conflito");
  function encerrar() {
    editar(null);
    prever(null);
    avisar(null);
    ocupar(false);
  }
  function preparar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edicao || conflito || enviando || previa) return;
    const dados = revisar(e.currentTarget, edicao.anterior?.versao ?? 0);
    avisar(dados ? null : "intel.direcao.invalido");
    prever(dados);
  }
  async function salvar() {
    if (!edicao || !previa || conflito || pendente.current || !atual()) return;
    const controle = new AbortController();
    pendente.current = controle;
    enviar(true);
    avisar(null);
    try {
      const sessao = await supabase.auth.getSession();
      if (controle.signal.aborted || !atual()) return;
      if (sessao.data.session?.user.id !== userId || sessao.error) {
        encerrar();
        cache.setQueryData(chave, null);
        return;
      }
      const { data, error, status } = await rpc("intel_direcao", {
        p_mes: edicao.mes,
        p_loja: edicao.id,
        p_registro: previa,
      }).abortSignal(controle.signal);
      if (controle.signal.aborted || !atual()) return;
      if (isMissingRpcError(error, status) || error?.code === "42501" || status === 401) {
        encerrar();
        cache.setQueryData(chave, null);
        return;
      }
      if (error?.code === "40001") {
        avisar("intel.direcao.conflito");
        return;
      }
      if (
        error ||
        data?.length !== 1 ||
        data[0].id !== edicao.id ||
        data[0].registro?.versao !== previa.versao + 1
      )
        throw error ?? new Error();
      const nova = data[0];
      await cache.cancelQueries({ queryKey: chave, exact: true });
      if (controle.signal.aborted || !atual()) return;
      cache.setQueryData<Loja[]>(chave, (lista) =>
        lista?.map((l) =>
          l.id === nova.id && (l.registro?.versao ?? 0) < (nova.registro?.versao ?? 0) ? nova : l,
        ),
      );
      confirmar(edicao.nome);
      encerrar();
    } catch {
      if (!controle.signal.aborted && atual()) avisar("intel.direcao.erroGravar");
    } finally {
      pendente.current = null;
      if (!controle.signal.aborted) enviar(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-3">
      {cabecalho}
      <Operacao lojas={lojas} />
      <section className={bloco}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-bold">
            <Wallet aria-hidden />
            {t("intel.direcao.mensal")} · {mesLabel}
          </h3>
          {!travado && atualizar}
        </div>
        <p className="text-sm text-muted-foreground">{t("intel.direcao.resumo")}</p>
        {todos.length ? (
          <div className={grade}>
            <div className={grupo}>
              <Linha label="intel.direcao.parcial">
                {t("intel.direcao.base", { n: todos.length, total: lojas.length })}
              </Linha>
              <Valores registros={todos} />
            </div>
            {canais.map((k) => {
              const registros = todos.filter((r) => r.canal === k);
              if (!registros.length) return null;
              return (
                <details key={k} className={grupo + " self-start"}>
                  <summary className="min-h-11 cursor-pointer font-semibold">
                    {t(`intel.direcao.${k}`)} · {registros.length}
                  </summary>
                  <Valores registros={registros} />
                </details>
              );
            })}
          </div>
        ) : (
          <p>{t("intel.direcao.semDados")}</p>
        )}
        <label className={rotulo}>
          {t("intel.direcao.loja")}
          <select
            disabled={travado}
            value={loja.id}
            className={campo}
            onChange={(e) => {
              selecionar(e.target.value);
              confirmar("");
            }}
          >
            {lojas.map((l) => (
              <option value={l.id} key={l.id}>
                {l.nome} · {l.id.slice(0, 8)}
              </option>
            ))}
          </select>
        </label>
        {salvo && (
          <p role="status" className="flex items-center gap-2 text-sm">
            <Check aria-hidden />
            {t("intel.direcao.gravado", { loja: salvo, mes: mesLabel })}
          </p>
        )}
        {!edicao ? (
          <div className={grupo}>
            {loja.registro ? (
              <>
                <Linha label="intel.direcao.canal">
                  {t(`intel.direcao.${loja.registro.canal}`)}
                </Linha>
                <Valores registros={[loja.registro]} />
              </>
            ) : (
              <p>{t("intel.direcao.semDados")}</p>
            )}
            <button
              type="button"
              className="action-button"
              disabled={consulta.isFetching}
              onClick={() => {
                selecionar(loja.id);
                confirmar("");
                ocupar(true);
                editar({ id: loja.id, nome: loja.nome, mes, anterior: loja.registro });
              }}
            >
              <ClipboardCheck aria-hidden />
              {t(loja.registro ? "intel.direcao.editar" : "intel.direcao.incluir")}
            </button>
          </div>
        ) : (
          <div className={grupo}>
            <strong>
              {edicao.nome} · {mesLabel}
            </strong>
            <p className="text-sm">{t("intel.direcao.semCobranca")}</p>
            <form onSubmit={preparar} hidden={!!previa || conflito}>
              <fieldset
                className="grid min-w-0 gap-3 sm:grid-cols-2"
                disabled={!!previa || enviando || conflito}
              >
                <label className={rotulo}>
                  {t("intel.direcao.canal")}
                  <select
                    className={campo}
                    name="canal"
                    required
                    defaultValue={edicao.anterior?.canal ?? ""}
                  >
                    <option value="" disabled>
                      {t("intel.direcao.canal")}
                    </option>
                    {canais.map((c) => (
                      <option value={c} key={c}>
                        {t(`intel.direcao.${c}`)}
                      </option>
                    ))}
                  </select>
                </label>
                {campos.map((k) => (
                  <label className={rotulo} key={k}>
                    {t(`intel.direcao.${k}`)}
                    {k !== "minutos" && " (R$)"}
                    <input
                      className={campo}
                      name={k}
                      inputMode={k === "minutos" ? "numeric" : "decimal"}
                      required
                      maxLength={k === "minutos" ? 5 : 10}
                      defaultValue={
                        edicao.anterior
                          ? k === "minutos"
                            ? String(edicao.anterior.minutos)
                            : (edicao.anterior[k] / 100).toFixed(2).replace(".", ",")
                          : ""
                      }
                    />
                  </label>
                ))}
                <button type="submit" className="action-button self-end">
                  <ClipboardCheck aria-hidden />
                  {t("intel.direcao.revisar")}
                </button>
              </fieldset>
            </form>
            {(conflito || mensagem) && (
              <p role="alert">{t(conflito ? "intel.direcao.conflito" : mensagem!)}</p>
            )}
            {conflito || mensagem === "intel.direcao.erroGravar"
              ? atualizar
              : previa && (
                  <>
                    <Linha label="intel.direcao.canal">{t(`intel.direcao.${previa.canal}`)}</Linha>
                    <Valores registros={[previa]} />
                    <button
                      type="button"
                      className="action-button"
                      disabled={enviando}
                      onClick={() => void salvar()}
                    >
                      <Save aria-hidden />
                      {t(enviando ? "intel.direcao.gravando" : "intel.direcao.gravar")}
                    </button>
                    <button
                      type="button"
                      className="action-button action-neutral"
                      disabled={enviando}
                      onClick={() => prever(null)}
                    >
                      {t("intel.direcao.voltar")}
                    </button>
                  </>
                )}
            <button
              type="button"
              disabled={enviando}
              className="action-button action-neutral"
              onClick={encerrar}
            >
              {t("intel.direcao.cancelar")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function DirecaoAtiva({ userId, atual }: { userId: string; atual: () => boolean }) {
  const { t, intlLocale } = useI18n();
  const opcoes = meses();
  const [mes, mudar] = useState(opcoes[0]);
  const [travado, ocupar] = useState(false);
  const formato = new Intl.DateTimeFormat(intlLocale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const nome = (m: string) => formato.format(new Date(m));
  if (!mes) return null;
  return (
    <Competencia
      key={mes}
      mes={mes}
      mesLabel={nome(mes)}
      userId={userId}
      atual={atual}
      travado={travado}
      ocupar={ocupar}
      cabecalho={
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{t("intel.direcao.titulo")}</h2>
          <label className={rotulo}>
            {t("intel.direcao.competencia")}
            <select
              value={mes}
              disabled={travado}
              className={campo}
              onChange={(e) => mudar(e.target.value)}
            >
              {opcoes.map((m) => (
                <option key={m} value={m}>
                  {nome(m)}
                </option>
              ))}
            </select>
          </label>
        </div>
      }
    />
  );
}
export function Direcao({ userId }: { userId: string }) {
  const demo = useDemo();
  const { session, currentSession } = useAuthSession(Boolean(demo));
  if (demo || !userId || session?.user.id !== userId) return null;
  return (
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <DirecaoAtiva
        key={userId}
        userId={userId}
        atual={() => currentSession.current?.user.id === userId}
      />
    </div>
  );
}
