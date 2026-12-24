import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlarmClock,
  Bell,
  BellOff,
  CalendarCheck,
  Check,
  CircleAlert,
  Clock,
  Inbox,
  Mail,
  MailCheck,
  MailX,
  RefreshCw,
  Send,
  UserCheck,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { useDemo } from "@/features/demo/context";
import { shiftDateKey } from "@/lib/shop/appointments";

const rpc = supabase.rpc.bind(supabase) as unknown as (
  nome: "meu_encaixe" | "painel_encaixes" | "avisar_encaixe",
  campos: Record<string, unknown>,
) => Promise<{ data: unknown; error: unknown }>;
const caixa =
  "grid min-w-0 gap-3 rounded-[var(--radius)] bg-card p-4 text-card-foreground shadow-sm";
const campo =
  "min-h-11 min-w-0 w-full rounded-[var(--radius)] border border-border bg-background px-2 text-base text-foreground";
const acao = "action-button action-edit min-h-11";
const confirmar = "action-button action-confirm min-h-11";
const indicadores = {
  pedidos: Users,
  pendentes: Clock,
  retirados: BellOff,
  enfileirados: Inbox,
  enviados: MailCheck,
  falhas: MailX,
  agendados: CalendarCheck,
  presentes: UserCheck,
};
type Oferta = { id: string; inicio: string; prazo: string; texto: string };
type Painel = { ofertas: Oferta[]; resumo: Record<keyof typeof indicadores, number> };
type Aviso = {
  ativo: boolean;
  aceito: boolean;
  pedido: null | {
    id: string;
    nome: string;
    servico: string;
    faixa: string;
    antecedencia: number;
    oferta: string | null;
  };
};
type Contexto = {
  loja: string;
  cliente: string;
  servico: string;
  profissional: string;
  dia: string;
  ultimoDia: string;
  nome: string;
  somenteAtivo?: boolean;
};

export function Encaixes({ shopId }: { shopId: string }) {
  const { t } = useI18n();
  const { session } = useAuthSession();
  const demo = useDemo();
  const conta = session?.user.id;
  const [enviando, enviar] = useState(false);
  const [revisao, revisar] = useState<Oferta | null>(null);
  const [resultado, informar] = useState<"aviso" | "mudou" | null>(null);
  const painel = useQuery({
    queryKey: ["painel-encaixes", shopId, conta],
    enabled: !!conta && !demo,
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await rpc("painel_encaixes", { p_loja: shopId });
      if (error) throw error;
      return data as Painel;
    },
  });
  async function notificar(x: Oferta) {
    if (enviando) return;
    enviar(true);
    try {
      const { error } = await rpc("avisar_encaixe", {
        p_loja: shopId,
        p_pedido: x.id,
        p_inicio: x.inicio,
        p_prazo: x.prazo,
        p_texto: x.texto,
      });
      informar(error ? "mudou" : "aviso");
    } catch {
      informar("mudou");
    } finally {
      revisar(null);
      await painel.refetch();
      enviar(false);
    }
  }
  if (!conta || demo) return null;
  const dados = painel.data;
  return (
    <section className={caixa}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <Bell className="size-5" aria-hidden />
          {t("intel.encaixes.titulo")}
        </h3>
        <button
          type="button"
          className={acao}
          disabled={enviando || painel.isFetching}
          onClick={() => {
            revisar(null);
            informar(null);
            void painel.refetch();
          }}
        >
          <RefreshCw aria-hidden className="size-4" />
          {t("intel.encaixes.atualizar")}
        </button>
      </header>
      {resultado && (
        <p role="status" className="font-medium">
          {t(`intel.encaixes.${resultado}`)}
        </p>
      )}
      {painel.isError ? (
        <p role="alert">{t("intel.encaixes.erro")}</p>
      ) : !dados ? (
        <p role="status">{t("intel.encaixes.espera")}</p>
      ) : (
        <>
          <p className="text-sm">{t("intel.encaixes.regra")}</p>
          {dados.ofertas.length === 0 && (
            <p className="flex items-center gap-2 text-sm">
              <Inbox aria-hidden className="size-5" />
              {t("intel.encaixes.vazia")}
            </p>
          )}
          {dados.ofertas.map((x) => {
            const aberta =
              revisao?.id === x.id && revisao.texto === x.texto && revisao.inicio === x.inicio;
            return (
              <article
                key={x.id}
                className="grid min-w-0 gap-2 rounded-[var(--radius)] bg-muted p-3 text-sm text-foreground"
              >
                <p className="whitespace-pre-line [overflow-wrap:anywhere]">
                  {aberta ? x.texto : x.texto.split("\n")[0]}
                </p>
                {aberta ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={acao}
                      disabled={enviando}
                      onClick={() => revisar(null)}
                    >
                      {t("intel.encaixes.voltar")}
                    </button>
                    <button
                      type="button"
                      className={confirmar}
                      disabled={enviando || painel.isFetching}
                      onClick={() => void notificar(x)}
                    >
                      <Send className="size-4" aria-hidden />
                      {t(enviando ? "intel.encaixes.espera" : "intel.encaixes.enviar")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={acao}
                    disabled={enviando}
                    onClick={() => {
                      revisar(x);
                      informar(null);
                    }}
                  >
                    <Mail className="size-4" aria-hidden />
                    {t("intel.encaixes.aprovar")}
                  </button>
                )}
              </article>
            );
          })}
          <h4 className="font-semibold">{t("intel.encaixes.resumo")}</h4>
          <dl className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr))]">
            {(Object.keys(indicadores) as (keyof typeof indicadores)[]).map((k) => {
              const Icon = indicadores[k];
              return (
                <div key={k} className="grid gap-1 rounded-[var(--radius)] bg-muted/70 p-3">
                  <dt className="flex items-center gap-2 text-sm">
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {t(`intel.encaixes.${k}`)}
                  </dt>
                  <dd className="text-xl font-semibold tabular-nums">{dados.resumo[k]}</dd>
                </div>
              );
            })}
          </dl>
          <p className="text-sm">{t("intel.encaixes.conferencia")}</p>
        </>
      )}
    </section>
  );
}

export function PedidoEncaixe(props: Contexto) {
  const { loja, cliente, servico, profissional, dia } = props;
  return <Formulario key={[loja, cliente, servico, profissional, dia].join("/")} {...props} />;
}

function Formulario({
  loja,
  cliente,
  servico,
  profissional,
  dia,
  ultimoDia,
  nome,
  somenteAtivo,
}: Contexto) {
  const { t } = useI18n();
  const demo = useDemo();
  const cache = useQueryClient();
  const chave = ["meu-encaixe", loja, cliente];
  const [ultimo, escolherUltimo] = useState(dia);
  const [de, iniciar] = useState("09:00");
  const [ate, terminar] = useState("18:00");
  const [minutos, antecedencia] = useState(60);
  const [aceite, aceitar] = useState(false);
  const [salvando, salvar] = useState(false);
  const [retorno, registrar] = useState<
    "feito" | "erroPedido" | "cancelado" | "erroRetirar" | null
  >(null);
  const consulta = useQuery({
    queryKey: chave,
    enabled: !demo,
    retry: false,
    gcTime: 0,
    staleTime: 15000,
    queryFn: async () => {
      const { data, error } = await rpc("meu_encaixe", { p_loja: loja });
      if (error) throw error;
      return data as Aviso;
    },
  });
  const r = consulta.data;
  const pedido = r?.pedido;
  const maximo = shiftDateKey(dia, 6) < ultimoDia ? shiftDateKey(dia, 6) : ultimoDia;
  const valido = ultimo >= dia && ultimo <= maximo && !!de && !!ate && de < ate;
  const duracao = (n: number) =>
    n >= 60 ? t("intel.encaixes.horas", { n: n / 60 }) : t("intel.encaixes.min", { n });
  async function aplicar() {
    if (salvando || (!pedido && (!aceite || !valido))) return;
    salvar(true);
    try {
      const args = pedido
        ? { p_acao: "revogar", p_pedido: pedido.id }
        : {
            p_acao: "pedir",
            p_servico: servico,
            p_slug: profissional,
            p_primeiro: dia,
            p_ultimo: ultimo,
            p_de: de,
            p_ate: ate,
            p_antecedencia: minutos,
            p_aceite: aceite,
          };
      const { data, error } = await rpc("meu_encaixe", { p_loja: loja, ...args });
      if (error) throw error;
      aceitar(false);
      cache.setQueryData(chave, data);
      registrar(pedido ? "cancelado" : "feito");
    } catch {
      registrar(pedido ? "erroRetirar" : "erroPedido");
      void consulta.refetch();
    } finally {
      salvar(false);
    }
  }
  if (demo || !r || (!pedido && (!r.ativo || somenteAtivo) && retorno !== "cancelado")) return null;
  return (
    <div className="my-3 grid min-w-0 gap-2 text-sm">
      {retorno && (
        <p className="flex gap-2" role="status">
          {retorno.startsWith("erro") ? (
            <CircleAlert className="size-5 shrink-0" aria-hidden />
          ) : (
            <Check className="size-5 shrink-0" aria-hidden />
          )}
          {t(`intel.encaixes.${retorno}`)}
        </p>
      )}
      {pedido ? (
        <div className={caixa}>
          <strong className="flex items-center gap-2">
            <Bell className="size-5" aria-hidden />
            {t("intel.encaixes.ativo")}
          </strong>
          <p>
            {pedido.servico} · {pedido.nome}
          </p>
          <p>{pedido.faixa}</p>
          <p>
            {t("intel.encaixes.antecedencia")} · {duracao(pedido.antecedencia)}
          </p>
          {pedido.oferta && <p>{t("intel.encaixes.oferta", { horario: pedido.oferta })}</p>}
          <button type="button" className={acao} disabled={salvando} onClick={() => void aplicar()}>
            <BellOff className="size-4" aria-hidden />
            {t("intel.encaixes.cancelar")}
          </button>
        </div>
      ) : (
        !somenteAtivo &&
        r.ativo && (
          <details className={caixa}>
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
              <Bell aria-hidden className="size-5 shrink-0" />
              {t("intel.encaixes.pedir")}
            </summary>
            {!r.aceito ? (
              <p>{t("intel.encaixes.preferencia")}</p>
            ) : (
              <div className="grid min-w-0 gap-3">
                <strong>{nome}</strong>
                <p>{t("intel.encaixes.escolha")}</p>
                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                  <label className="grid min-w-0 gap-1">
                    {t("intel.encaixes.primeiro")}
                    <input className={campo} type="date" value={dia} readOnly />
                  </label>
                  <label className="grid min-w-0 gap-1">
                    {t("intel.encaixes.ultimo")}
                    <input
                      className={campo}
                      type="date"
                      value={ultimo}
                      min={dia}
                      max={maximo}
                      onChange={(e) => escolherUltimo(e.target.value)}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1">
                    {t("intel.encaixes.de")}
                    <input
                      className={campo}
                      type="time"
                      value={de}
                      onChange={(e) => iniciar(e.target.value)}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1">
                    {t("intel.encaixes.ate")}
                    <input
                      className={campo}
                      type="time"
                      value={ate}
                      onChange={(e) => terminar(e.target.value)}
                    />
                  </label>
                </div>
                <label className="grid min-w-0 gap-1">
                  {t("intel.encaixes.antecedencia")}
                  <select
                    className={campo}
                    value={minutos}
                    onChange={(e) => antecedencia(Number(e.target.value))}
                  >
                    {[15, 30, 60, 120, 240, 720, 1440].map((n) => (
                      <option key={n} value={n}>
                        {duracao(n)}
                      </option>
                    ))}
                  </select>
                </label>
                {!valido && <p role="alert">{t("intel.encaixes.invalido")}</p>}
                <label className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0"
                    checked={aceite}
                    onChange={(e) => aceitar(e.target.checked)}
                  />
                  {t("intel.encaixes.permissao")}
                </label>
                <button
                  className={confirmar}
                  type="button"
                  disabled={!aceite || salvando || !valido}
                  onClick={() => void aplicar()}
                >
                  <AlarmClock className="size-4" aria-hidden />
                  {t(salvando ? "intel.encaixes.espera" : "intel.encaixes.solicitar")}
                </button>
              </div>
            )}
          </details>
        )
      )}
    </div>
  );
}
