import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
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
export function Produtos({ loja, usuario, fuso }: { loja: string; usuario: string; fuso: string }) {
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
      <div role="alert" className={bloco}>
        {t("prod.erro")}
        <button type="button" className="action-button" onClick={() => void painel.refetch()}>
          {t("prod.tentativa")}
        </button>
      </div>
    );
  if (!d) return <p role="status">{t("prod.carregando")}</p>;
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
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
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
      {erro && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {t(erro)}
        </p>
      )}
      {sucesso && (
        <p className="flex items-center gap-2 text-sm font-semibold" role="status">
          <Check aria-hidden className="size-4" />
          {t(sucesso)}
        </p>
      )}
      {pagina === "gestao" && d.gerente && (
        <Configuracao key={JSON.stringify(d.opcoes)} dados={d} salvar={salvar} />
      )}
      {pagina === "estoque" &&
        (tela ? (
          <Formulario tela={tela} dados={d} voltar={() => mudar("estoque")} salvar={salvar} />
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
              <p className="text-sm">{t(cria ? "prod.primeiro" : "prod.vazio")}</p>
            )}
            <div className="grid min-w-0 items-start gap-3 xl:grid-cols-2">
              {d.produtos.map((p) => (
                <article className={bloco} key={p.id}>
                  <div className="flex min-w-0 items-center gap-3">
                    <FotoProduto produto={p} />
                    <div className="min-w-0 flex-1">
                      <span className="text-xs text-muted-foreground">
                        {t(p.individual ? "prod.pessoal" : "prod.loja")}
                        {p.marca ? " · " + p.marca : ""}
                        {p.sku ? " · " + p.sku : ""}
                      </span>
                      <h3 className="font-bold">{p.nome}</h3>
                      <span className="text-sm">{dinheiro(p.preco)}</span>
                    </div>
                    {p.editar && (
                      <button
                        className="action-button action-neutral"
                        type="button"
                        aria-label={t("prod.editar") + " " + p.nome}
                        onClick={() => mudar("estoque", { tipo: "salvar", produto: p })}
                      >
                        <Pencil aria-hidden />
                      </button>
                    )}
                  </div>
                  <dl className="flex flex-wrap justify-between gap-2 rounded-[var(--detail-radius)] bg-muted p-3">
                    {(["fisico", "reservado", "disponivel"] as const).map(
                      (c) =>
                        p[c] !== undefined && (
                          <div key={c}>
                            <dt className="text-xs text-muted-foreground">{t(`prod.${c}`)}</dt>
                            <dd className="text-lg font-bold">{p[c]}</dd>
                          </div>
                        ),
                    )}
                  </dl>
                  {!p.ativo ? (
                    <span>{t("prod.inativo")}</span>
                  ) : (
                    p.minimo !== undefined &&
                    p.disponivel <= p.minimo && (
                      <span className="flex items-center gap-2 text-sm font-bold">
                        <AlertTriangle aria-hidden className="size-4" />
                        {t("prod.baixo")}
                      </span>
                    )
                  )}
                  <div className="flex flex-wrap gap-2">
                    {p.editar && (
                      <button
                        className="action-button action-neutral flex-1"
                        type="button"
                        onClick={() => mudar("estoque", { tipo: "ajustar", produto: p })}
                      >
                        <Package aria-hidden />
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
                </article>
              ))}
            </div>
            {d.movimentos.length > 0 && (
              <details className={bloco}>
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-bold">
                  {t("prod.registros")}
                  <ChevronDown className="size-4" aria-hidden />
                </summary>
                <ul className="divide-y divide-border text-sm">
                  {d.movimentos.map((m) => (
                    <li className="grid gap-1 py-2" key={m.id}>
                      <strong>
                        {d.produtos.find((p) => p.id === m.produto)?.nome} ·{" "}
                        {m.motivo.startsWith("ajuste ")
                          ? m.motivo.slice(7)
                          : t(motivos[m.motivo as keyof typeof motivos])}{" "}
                        {m.unidades > 0 ? "+" + m.unidades : m.unidades || ""}
                      </strong>
                      <span className="text-xs">
                        {data(m.quando)} · {t("prod.saldo")} {m.saldo} · {t("prod.reservado")}{" "}
                        {m.reservado}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        ))}
      {pagina === "reservas" && (
        <>
          {!d.reservas.length && <p>{t("prod.reservasVazio")}</p>}
          {d.reservas.map((r) => (
            <article className={bloco} key={r.id}>
              <span className="text-sm text-muted-foreground">
                {t(r.individual ? "prod.pessoal" : "prod.loja")} · {t("prod.codigoReserva")}{" "}
                {r.referencia}
              </span>
              <strong>
                {r.nome} · {dinheiro(r.preco)}
              </strong>
              <span>
                {r.profissional} · {data(r.horario)}
              </span>
              {r.operar && (
                <details>
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-semibold">
                    {t("prod.conferir")}
                    <ChevronDown aria-hidden className="size-4" />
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
          <p>{t("prod.vendasVazio")}</p>
        ) : (
          <>
            <h3 className="font-bold">{t("prod.acumulado")}</h3>
            {d.totais.map((r) => (
              <article
                key={JSON.stringify([r.profissional, r.nome, r.individual])}
                className={bloco}
              >
                <strong>{r.individual ? t("prod.pessoal") : (r.nome ?? t("prod.direta"))}</strong>
                <dl className="flex flex-wrap justify-between gap-3 text-sm">
                  <div>
                    <dt>{t("prod.receita")}</dt>
                    <dd className="font-bold">{dinheiro(r.total)}</dd>
                  </div>
                  {!r.individual && (
                    <div>
                      <dt>{t("prod.comissao")}</dt>
                      <dd className="font-bold">{dinheiro(r.comissao)}</dd>
                    </div>
                  )}
                  {r.margem != null && (
                    <div>
                      <dt>{t("prod.resultado")}</dt>
                      <dd className="font-bold">{dinheiro(r.margem)}</dd>
                    </div>
                  )}
                </dl>
              </article>
            ))}
            <h3 className="font-bold">{t("prod.ultimas")}</h3>
            <ul className="divide-y divide-border text-sm">
              {d.vendas.map((v) => (
                <li className="grid gap-1 py-3" key={v.id}>
                  <strong>
                    {v.quantidade} × {v.nome} · {dinheiro(v.preco * v.quantidade)}
                  </strong>
                  <span>
                    {data(v.data)} · {t(v.balcao ? "prod.balcao" : "prod.retirada")} ·{" "}
                    {v.individual ? t("prod.pessoal") : (v.profissional ?? t("prod.loja"))}
                  </span>
                  {v.comissao > 0 && (
                    <span>
                      {t("prod.comissao")} · {dinheiro(v.comissao)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        ))}
    </fieldset>
  );
}
