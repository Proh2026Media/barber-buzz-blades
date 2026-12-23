import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  CalendarClock,
  CircleDollarSign,
  ArrowDownToLine,
  ArrowUpFromLine,
  Tag as PriceTag,
  Undo2,
  LoaderCircle,
  ReceiptText,
  UserRound,
  ArrowLeftRight,
  ChevronDown,
  ClipboardList,
  History,
  Package,
  Pencil,
  Plus,
  Settings2,
  ShoppingBag,
  Store,
} from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { bloco, Configuracao, Formulario, type Tela, type Salvar } from "./Controles";
import { consultar, reais, type Painel } from "./dados";
import { StatusBadge, Tag } from "@/components/visual/StatusBadge";
import { Notice } from "@/components/visual/Notice";
import { PersonAvatar } from "@/components/visual/PersonAvatar";
import { IconTile } from "@/components/visual/SectionHeader";
import { Saldo, Valores, Vazio } from "./Indicadores";
import { FotoProduto } from "./FotoProduto";

const abas = { estoque: Package, reservas: ClipboardList, historico: History, gestao: Settings2 };
type Aba = keyof typeof abas;
const motivos = {
  cadastro: "prod.cadastro",
  edicao: "prod.edicao",
  reserva: "prod.reserva",
  liberacao: "prod.liberacao",
  retirada: "prod.retirada",
  balcao: "prod.balcao",
} as const;
function chave() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (n, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + n.toString(16).padStart(2, "0"),
  ).join("");
}
export function Produtos({
  loja,
  usuario,
  fuso,
  equipe = [],
  catalogo = [],
}: {
  loja: string;
  usuario: string;
  fuso: string;
  equipe?: readonly { id: string; avatar_url?: string | null }[];
  catalogo?: readonly { id: string; icon?: string | null }[];
}) {
  const { t, intlLocale } = useI18n();
  const cache = useQueryClient();
  const chavePainel = ["produtos-loja", loja, usuario];
  const painel = useQuery({
    queryKey: chavePainel,
    queryFn: () => consultar<Painel>(loja, "painel"),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: true,
  });
  const [aba, ir] = useState<Aba | null>(null);
  const [tela, abrir] = useState<Tela | null>(null);
  const [erro, avisar] = useState<MessageKey | null>(null);
  const [sucesso, mostrar] = useState<MessageKey | null>(null);
  const [ocupado, bloquear] = useState(false);
  const tentativa = useRef<{ conteudo: string; id: string } | null>(null);
  const trava = useRef(false);
  const dinheiro = (centavos: number) => reais(centavos, intlLocale);
  const data = (quando: string) =>
    new Date(quando).toLocaleString(intlLocale, {
      timeZone: fuso,
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  function mudar(destino: Aba, form: Tela | null = null) {
    ir(destino);
    abrir(form);
    avisar(null);
    mostrar(null);
  }
  const salvar: Salvar = async (acao, dados) => {
    if (trava.current) return;
    trava.current = true;
    bloquear(true);
    avisar(null);
    mostrar(null);
    try {
      const conteudo = JSON.stringify([acao, dados]);
      if (tentativa.current?.conteudo !== conteudo) tentativa.current = { conteudo, id: chave() };
      await consultar(loja, acao, { ...dados, chave: tentativa.current.id });
      tentativa.current = null;
      if (acao === "opcoes") ir("gestao");
      abrir(null);
      mostrar(
        acao === "entregar" || acao === "vender"
          ? "prod.vendaOk"
          : acao === "liberar"
            ? "prod.devolvido"
            : "prod.pronto",
      );
      await cache.invalidateQueries({ queryKey: chavePainel });
      void cache.invalidateQueries({ queryKey: ["produtos-ofertas", loja] });
      void cache.invalidateQueries({ queryKey: ["minhas-retiradas", loja] });
    } catch (e) {
      const { message, code } = (e ?? {}) as { message?: string; code?: string };
      avisar(
        message === "RETIRADAS_PENDENTES"
          ? "prod.pendente"
          : code === "23505"
            ? "prod.duplicado"
            : message === "PRODUTO_INDISPONIVEL"
              ? "prod.indisponivel"
              : "prod.erro",
      );
      if (message === "PRODUTO_INDISPONIVEL" || code === "42501") {
        abrir(null);
        void painel.refetch();
      }
    } finally {
      trava.current = false;
      bloquear(false);
    }
  };
  const d = painel.data;
  if (painel.isError)
    return (
      <Notice
        tone="danger"
        title={t("prod.erro")}
        action={{ label: t("prod.tentativa"), onClick: () => void painel.refetch() }}
      />
    );
  if (!d)
    return (
      <p role="status" className="flex items-center gap-2 text-sm">
        <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden />
        {t("prod.carregando")}
      </p>
    );
  const lista = (Object.keys(abas) as Aba[]).filter((a) =>
    a === "gestao"
      ? d.gerente
      : a === "reservas"
        ? d.opcoes.ofertas || d.reservas.length > 0
        : d.opcoes.compartilhado || d.proprio || d.opcoes.individual,
  );
  const pagina = aba && lista.includes(aba) ? aba : lista[0];
  const cria = (d.gerente && d.opcoes.compartilhado) || d.proprio;
  return (
    <fieldset
      disabled={ocupado}
      aria-busy={ocupado}
      className="grid min-w-0 gap-4 text-left text-foreground [overflow-wrap:anywhere]"
    >
      {lista.length > 1 && (
        <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
          {lista.map((a) => {
            const Icone = abas[a];
            const marcada = a === pagina;
            return (
              <button
                type="button"
                key={a}
                aria-pressed={marcada}
                className={marcada ? "action-button" : "action-button action-neutral"}
                onClick={() => mudar(a)}
              >
                <Icone aria-hidden />
                {t(`prod.${a}`)}
                {a === "reservas" && d.reservas.length > 0 ? " · " + d.reservas.length : ""}
              </button>
            );
          })}
        </div>
      )}
      {erro && <Notice tone="danger" title={t(erro)} />}
      {sucesso && <Notice tone="success" title={t(sucesso)} />}
      {pagina === "gestao" && d.gerente && (
        <Configuracao key={JSON.stringify(d.opcoes)} equipe={equipe} dados={d} salvar={salvar} />
      )}
      {pagina === "estoque" &&
        (tela ? (
          <Formulario
            catalogo={catalogo}
            tela={tela}
            dados={d}
            voltar={() => mudar("estoque")}
            salvar={salvar}
          />
        ) : (
          <>
            {cria && (
              <button
                type="button"
                className="action-button justify-self-start"
                onClick={() => mudar("estoque", { tipo: "salvar" })}
              >
                <Plus aria-hidden />
                {t("prod.novo")}
              </button>
            )}
            {d.produtos.length === 0 && (
              <Vazio tipo="estoque" texto={t(cria ? "prod.primeiro" : "prod.vazio")} />
            )}
            <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-3">
              {d.produtos.map((p) => (
                <article className={bloco + " !flex flex-col"} key={p.id}>
                  <div className="flex min-w-0 items-center gap-3">
                    <FotoProduto produto={p} />
                    <div className="min-w-0 flex-1">
                      <span className="text-xs text-muted-foreground">
                        {t(p.individual ? "prod.pessoal" : "prod.loja")}
                        {p.marca ? " · " + p.marca : ""}
                        {p.sku ? " · " + p.sku : ""}
                      </span>
                      <h3 className="brand-content-title font-bold [overflow-wrap:anywhere]">
                        {p.nome}
                      </h3>
                      <Tag
                        icon={PriceTag}
                        className="mt-1 text-xs tabular-nums [&_svg]:text-current"
                      >
                        {dinheiro(p.preco)}
                      </Tag>
                    </div>
                    {p.editar && (
                      <button
                        className="action-button action-neutral !size-11 shrink-0 !p-0"
                        type="button"
                        aria-label={t("prod.editar") + " " + p.nome}
                        onClick={() => mudar("estoque", { tipo: "salvar", produto: p })}
                      >
                        <Pencil aria-hidden />
                      </button>
                    )}
                  </div>
                  <Saldo p={p} />
                  {(p.editar || (p.ativo && p.vender && d.opcoes.balcao)) && (
                    <div className="mt-auto flex flex-wrap gap-2">
                      {p.editar && (
                        <button
                          className="action-button action-neutral flex-1"
                          type="button"
                          onClick={() => mudar("estoque", { tipo: "ajustar", produto: p })}
                        >
                          <ArrowLeftRight aria-hidden />
                          {t("prod.ajustar")}
                        </button>
                      )}
                      {p.ativo && p.vender && d.opcoes.balcao && (
                        <button
                          className="action-button flex-1"
                          type="button"
                          disabled={p.disponivel === 0}
                          onClick={() => mudar("estoque", { tipo: "vender", produto: p })}
                        >
                          <Store aria-hidden />
                          {t("prod.vender")}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
            {d.movimentos.length > 0 && (
              <details className={bloco + " group"}>
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-bold">
                  <span className="flex items-center gap-2">
                    <History className="size-5" aria-hidden />
                    {t("prod.registros")}
                  </span>
                  <ChevronDown
                    className="size-4 motion-safe:transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <ul className="divide-y divide-border rounded-[var(--radius)] bg-card px-3 text-sm text-card-foreground shadow-sm">
                  {d.movimentos.map((m) => {
                    const registro = d.produtos.find((p) => p.id === m.produto);
                    const icone =
                      m.unidades > 0
                        ? ArrowDownToLine
                        : m.unidades < 0
                          ? ArrowUpFromLine
                          : m.motivo === "reserva"
                            ? CalendarClock
                            : m.motivo === "liberacao"
                              ? Undo2
                              : Pencil;
                    const nome = m.motivo.startsWith("ajuste ")
                      ? m.motivo.slice(7)
                      : t(motivos[m.motivo as keyof typeof motivos]);
                    return (
                      <li key={m.id} className="flex min-w-0 items-center gap-2 py-3">
                        {registro && <FotoProduto produto={registro} tamanho="pequena" />}
                        <div className="min-w-0 flex-1 text-sm">
                          <strong className="block">{registro?.nome}</strong>
                          <span>
                            {nome} · {data(m.quando)}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {t("prod.saldo")} {m.saldo} · {t("prod.reservado")} {m.reservado}
                          </span>
                        </div>
                        {m.unidades ? (
                          <StatusBadge
                            tone={m.unidades > 0 ? "success" : "neutral"}
                            label={(m.unidades > 0 ? "+" : "") + m.unidades}
                            icon={icone}
                          />
                        ) : (
                          <IconTile size="sm" tone="muted" icon={icone} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </details>
            )}
          </>
        ))}
      {pagina === "reservas" && (
        <>
          {!d.reservas.length && <Vazio tipo="reservas" texto={t("prod.reservasVazio")} />}
          {d.reservas.map((r) => (
            <article className={bloco} key={r.id}>
              <div className="flex min-w-0 items-center gap-3">
                <FotoProduto produto={r} />
                <div className="grid min-w-0 flex-1 justify-items-start gap-1">
                  <span className="text-xs text-muted-foreground">
                    {t(r.individual ? "prod.pessoal" : "prod.loja")} · {t("prod.codigoReserva")}{" "}
                    {r.referencia}
                  </span>
                  <strong>{r.nome}</strong>
                  <Tag icon={PriceTag} className="text-xs [&_svg]:text-current">
                    {dinheiro(r.preco)}
                  </Tag>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <UserRound className="size-4 shrink-0" aria-hidden />
                  {r.profissional}
                </span>
                <Tag icon={CalendarClock} className="text-xs [&_svg]:text-current">
                  {data(r.horario)}
                </Tag>
              </div>
              {r.operar && (
                <details className="group">
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-semibold">
                    {t("prod.conferir")}
                    <ChevronDown
                      aria-hidden
                      className="size-4 motion-safe:transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <div className="grid gap-2">
                    <small>{t("prod.balcaoHint")}</small>
                    <button
                      className="action-button"
                      type="button"
                      onClick={() => salvar("entregar", { id: r.id })}
                    >
                      <ShoppingBag aria-hidden />
                      {t("prod.retirar")}
                    </button>
                    <button
                      className="action-button action-neutral"
                      type="button"
                      onClick={() => salvar("liberar", { id: r.id })}
                    >
                      <Undo2 aria-hidden />
                      {t("prod.liberar")}
                    </button>
                  </div>
                </details>
              )}
            </article>
          ))}
        </>
      )}
      {pagina === "historico" &&
        (!d.vendas.length ? (
          <Vazio tipo="historico" texto={t("prod.vendasVazio")} />
        ) : (
          <>
            <h3 className="brand-content-title flex items-center gap-2 font-bold">
              <CircleDollarSign aria-hidden className="size-5" />
              {t("prod.acumulado")}
            </h3>
            {d.totais.map((r) => (
              <article
                key={JSON.stringify([r.profissional, r.nome, r.individual])}
                className={bloco}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {r.nome && r.profissional ? (
                    <PersonAvatar
                      profissional
                      name={r.nome}
                      src={equipe.find((p) => p.id === r.profissional)?.avatar_url}
                      seed={r.profissional}
                      size="sm"
                    />
                  ) : (
                    <IconTile icon={Store} size="sm" />
                  )}
                  <strong>{r.individual ? t("prod.pessoal") : (r.nome ?? t("prod.direta"))}</strong>
                </div>
                <Valores venda={r} />
              </article>
            ))}
            <h3 className="brand-content-title flex items-center gap-2 font-bold">
              <ReceiptText aria-hidden className="size-5" />
              {t("prod.ultimas")}
            </h3>
            <ul className="divide-y divide-border text-sm">
              {d.vendas.map((v) => (
                <li className="flex min-w-0 items-center gap-3 py-3" key={v.id}>
                  <FotoProduto tamanho="pequena" produto={v} />
                  <div className="grid min-w-0 flex-1 gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 font-semibold">
                      <span>
                        {v.quantidade} × {v.nome}
                      </span>
                      <strong className="tabular-nums">{dinheiro(v.preco * v.quantidade)}</strong>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {data(v.data)} ·{" "}
                      {v.individual ? t("prod.pessoal") : (v.profissional ?? t("prod.loja"))}
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Tag icon={v.balcao ? Store : ShoppingBag} className="[&_svg]:text-current">
                        {t(v.balcao ? "prod.balcao" : "prod.retirada")}
                      </Tag>
                      {v.comissao > 0 && (
                        <Tag icon={CircleDollarSign} className="[&_svg]:text-current">
                          {t("prod.comissao")} {dinheiro(v.comissao)}
                        </Tag>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ))}
    </fieldset>
  );
}
