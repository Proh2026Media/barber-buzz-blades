import { useDemo } from "@/features/demo/context";
import type { useOfertas, SelecaoProduto } from "./useOfertas";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  PackageCheck,
  PackageOpen,
  Plus,
  ShoppingBag,
  Trash2,
  Scissors,
  Tag as PriceTag,
  ReceiptText,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { reais } from "./dados";
import { Tag } from "@/components/visual/StatusBadge";
import { FotoProduto } from "./FotoProduto";

export function Ofertas({
  selecao,
  preco,
  ocupado,
  serie,
}: {
  selecao: ReturnType<typeof useOfertas>;
  preco: number;
  ocupado: boolean;
  serie?: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const { ofertas, itens, alternar } = selecao;
  const grade = useRef<HTMLDivElement>(null);
  const { loja, servico, profissional, inicio } = selecao.contexto ?? {};
  useEffect(() => {
    if (
      !grade.current ||
      !loja ||
      !servico ||
      !profissional ||
      !inicio ||
      !ofertas.length ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    // A lista ser carregada não garante que as ofertas apareceram na tela.
    const rpc = supabase.rpc.bind(supabase) as unknown as (
      nome: "inteligencia_oferta_vista",
      parametros: Record<string, unknown>,
    ) => PromiseLike<unknown>;
    let ativo = true;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (!ativo) return;
        const produtos: string[] = [];
        for (const entrada of entradas) {
          const id = entrada.target.getAttribute("data-oferta");
          if (id && entrada.isIntersecting && entrada.intersectionRatio >= 0.5) {
            produtos.push(id);
            observador.unobserve(entrada.target);
          }
        }
        if (!produtos.length) return;
        // O servidor só registra se a loja e o cliente autorizarem a análise.
        void Promise.resolve(
          rpc("inteligencia_oferta_vista", {
            p_loja: loja,
            p_servico: servico,
            p_profissional: profissional,
            p_inicio: inicio,
            p_produtos: produtos,
          }),
        ).catch(() => undefined);
      },
      { threshold: 0.5 },
    );
    grade.current.querySelectorAll("[data-oferta]").forEach((item) => observador.observe(item));
    return () => {
      ativo = false;
      observador.disconnect();
    };
  }, [loja, servico, profissional, inicio, ofertas]);
  if (!ofertas.length) return null;
  const subtotal = itens.reduce((s, p) => s + p.preco, 0);
  return (
    <fieldset
      disabled={ocupado}
      className="my-3 grid min-w-0 w-full gap-2 text-left text-foreground"
    >
      <legend className="brand-content-title flex items-center gap-2 text-base font-bold">
        <ShoppingBag className="size-5" aria-hidden />
        {t("prod.titulo")}
      </legend>
      <p className="text-sm text-muted-foreground">
        {t("prod.opcional")} {serie && t("prod.primeira")}
      </p>
      <div
        ref={grade}
        className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-2"
      >
        {ofertas.map((p) => {
          const marcado = itens.some((i) => i.id === p.id);
          const Icone = marcado ? Check : Plus;
          return (
            <button
              key={p.id}
              data-oferta={p.id}
              type="button"
              aria-pressed={marcado}
              disabled={!marcado && itens.length >= 5}
              className="group flex w-full min-w-0 items-center gap-2.5 rounded-[var(--radius)] bg-card p-3 text-left text-card-foreground shadow-sm ring-1 ring-inset ring-border transition-colors aria-pressed:ring-2 aria-pressed:ring-primary disabled:opacity-60 sm:gap-3"
              onClick={() => alternar(p)}
            >
              <FotoProduto produto={p} />
              <span className="grid min-w-0 flex-1 gap-0.5 text-sm [overflow-wrap:anywhere]">
                {p.marca && <span className="text-xs text-muted-foreground">{p.marca}</span>}
                <strong>{p.nome}</strong>
                {p.descricao && (
                  <span className="text-xs font-normal text-muted-foreground">{p.descricao}</span>
                )}
                <Tag
                  className="mt-1 justify-self-start text-xs tabular-nums [&_svg]:text-current"
                  icon={PriceTag}
                >
                  {reais(p.preco, intlLocale)}
                </Tag>
              </span>
              <span className="grid size-8 shrink-0 place-items-center rounded-[var(--button-radius)] bg-muted text-foreground transition-colors group-aria-pressed:bg-primary group-aria-pressed:text-primary-foreground">
                <Icone aria-hidden className="size-5" />
                <span className="sr-only">{t(marcado ? "prod.remover" : "prod.adicionar")}</span>
              </span>
            </button>
          );
        })}
      </div>
      {itens.length === 5 && <span className="text-sm">{t("prod.limite")}</span>}
      {itens.length > 0 && (
        <div
          role="status"
          className="grid min-w-0 gap-2 rounded-[var(--radius)] bg-muted/70 p-3 text-sm tabular-nums"
        >
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="flex items-center gap-2">
              <Scissors aria-hidden className="size-4" />
              {t("prod.valorServico")}
            </span>
            <span>{reais(preco, intlLocale)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="flex items-center gap-2">
              <ShoppingBag aria-hidden className="size-4" />
              {t("prod.valorItens")} ({itens.length})
            </span>
            <span>{reais(subtotal, intlLocale)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2 font-bold">
            <span className="flex items-center gap-2">
              <ReceiptText className="size-4" aria-hidden />
              {t("prod.soma")}
            </span>
            <span className="text-base">{reais(preco + subtotal, intlLocale)}</span>
          </div>
        </div>
      )}
    </fieldset>
  );
}

type Item = SelecaoProduto & { nome: string; agendamento: string; estado: "reservado" | "vendido" };
export function MeusProdutos({
  loja,
  usuario,
  agendamento,
}: {
  loja: string;
  usuario: string;
  agendamento: string;
}) {
  const { t, intlLocale } = useI18n();
  const demo = useDemo();
  const cache = useQueryClient();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(false);
  const chave = ["minhas-retiradas", loja, usuario];
  async function obter(id?: string) {
    if (demo) return [];
    const { data, error } = await supabase.rpc("minhas_retiradas", {
      p_loja: loja,
      p_desistir: id,
    });
    if (error) throw error;
    return (data ?? []) as Item[];
  }
  const { data } = useQuery({
    enabled: !demo,
    queryKey: chave,
    queryFn: () => obter(),
    retry: false,
    staleTime: 10000,
    gcTime: 0,
  });
  const itens = data?.filter((i) => i.agendamento === agendamento);
  if (demo || !itens?.length) return null;
  async function desistir(id: string) {
    setOcupado(true);
    setErro(false);
    try {
      cache.setQueryData(chave, await obter(id));
      void cache.invalidateQueries({ queryKey: ["produtos-ofertas", loja] });
    } catch {
      setErro(true);
      void cache.invalidateQueries({ queryKey: chave });
    } finally {
      setOcupado(false);
    }
  }
  return (
    <div className="grid gap-2 py-2 text-left text-sm">
      {itens.map((i) => (
        <div
          key={i.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] bg-muted p-3"
        >
          <div className="flex min-w-0 items-center gap-2">
            <FotoProduto tamanho="pequena" produto={i} />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className="flex flex-wrap items-center gap-1 text-xs">
                {i.estado === "reservado" ? (
                  <PackageOpen aria-hidden className="size-4" />
                ) : (
                  <PackageCheck aria-hidden className="size-4" />
                )}
                {t(i.estado === "reservado" ? "prod.separado" : "prod.comprados")} ·{" "}
                {agendamento.slice(0, 8)}
              </span>
              <strong>{i.nome}</strong> · {reais(i.preco, intlLocale)}
            </span>
          </div>
          {i.estado === "reservado" && (
            <button
              type="button"
              className="action-button action-neutral text-xs"
              disabled={ocupado}
              onClick={() => void desistir(i.id)}
            >
              <Trash2 aria-hidden />
              {t("prod.desistir")}
            </button>
          )}
        </div>
      ))}
      {erro && <p role="alert">{t("prod.erro")}</p>}
    </div>
  );
}
