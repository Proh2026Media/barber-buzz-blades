import { useDemo } from "@/features/demo/context";
import type { useOfertas, SelecaoProduto } from "./useOfertas";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, PackageCheck, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { reais } from "./dados";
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
  if (!ofertas.length) return null;
  return (
    <fieldset
      disabled={ocupado}
      className="my-3 grid min-w-0 w-full gap-2 text-left text-foreground"
    >
      <legend className="flex items-center gap-2 text-base font-bold">
        <ShoppingBag className="size-5" aria-hidden />
        {t("prod.titulo")}
      </legend>
      <p className="text-sm text-muted-foreground">
        {t("prod.opcional")} {serie && t("prod.primeira")}
      </p>
      {ofertas.map((p) => {
        const marcado = itens.some((i) => i.id === p.id);
        const Icone = marcado ? Check : Plus;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={marcado}
            disabled={!marcado && itens.length >= 5}
            className="flex w-full min-w-0 items-center gap-3 rounded-[var(--radius)] bg-card p-3 text-left text-card-foreground shadow-sm transition-colors aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-primary disabled:opacity-60"
            onClick={() => alternar(p)}
          >
            <FotoProduto produto={p} />
            <span className="grid min-w-0 flex-1 gap-0.5 text-sm [overflow-wrap:anywhere]">
              {p.marca && <span className="text-xs text-muted-foreground">{p.marca}</span>}
              <strong>{p.nome}</strong>
              {p.descricao && (
                <span className="text-xs font-normal text-muted-foreground">{p.descricao}</span>
              )}
              <span className="font-semibold">{reais(p.preco, intlLocale)}</span>
            </span>
            <span className="grid size-9 shrink-0 place-items-center rounded-[var(--button-radius)] bg-primary text-primary-foreground">
              <Icone aria-hidden className="size-5" />
              <span className="sr-only">{t(marcado ? "prod.remover" : "prod.adicionar")}</span>
            </span>
          </button>
        );
      })}
      {itens.length === 5 && <span className="text-sm">{t("prod.limite")}</span>}
      {itens.length > 0 && (
        <div role="status" className="flex flex-wrap justify-between gap-1 py-2 text-sm font-bold">
          <span>{t("prod.soma")}</span>
          {reais(
            itens.reduce((s, p) => s + p.preco, preco),
            intlLocale,
          )}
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
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="flex items-center gap-1 text-xs">
              <PackageCheck aria-hidden className="size-4" />
              {t(i.estado === "reservado" ? "prod.separado" : "prod.comprados")} ·{" "}
              {agendamento.slice(0, 8)}
            </span>
            <strong>{i.nome}</strong> · {reais(i.preco, intlLocale)}
          </span>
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
