import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import type { Oferta } from "./dados";
export type SelecaoProduto = { id: string; preco: number };
type Contexto = {
  loja?: string | null;
  usuario?: string | null;
  servico?: string | null;
  profissional?: string | null;
  inicio?: string | null;
};
export function useOfertas({ loja, usuario, servico, profissional, inicio }: Contexto) {
  const cache = useQueryClient();
  const demo = useDemo();
  const ativa = Boolean(!demo && usuario && loja && servico && profissional && inicio);
  const chave = JSON.stringify([loja, usuario, servico, profissional, inicio]);
  const [estado, escolher] = useState<{ chave: string; lista: SelecaoProduto[] }>({
    chave: "",
    lista: [],
  });
  const consulta = useQuery({
    queryKey: ["produtos-ofertas", loja, usuario, servico, profissional],
    enabled: ativa,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 15000,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("produtos_ofertas", {
          p_loja: loja!,
          p_servico: servico!,
          p_profissional: profissional!,
        })
        .setHeader("X-Client-Info", "aurset/ofertas-v1")
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as (Oferta & { medir?: true })[];
    },
  });
  const ofertas = ativa ? (consulta.data ?? []) : [];
  if (estado.chave !== chave) escolher({ chave, lista: [] });
  const itens =
    ativa && estado.chave === chave
      ? estado.lista.filter((i) => ofertas.some((o) => o.id === i.id && o.preco === i.preco))
      : [];
  function limpar() {
    escolher({ chave, lista: [] });
    void cache.invalidateQueries({ queryKey: ["produtos-ofertas", loja] });
    void cache.invalidateQueries({ queryKey: ["minhas-retiradas", loja, usuario] });
  }
  function alternar({ id, preco }: Oferta) {
    const lista = itens.some((i) => i.id === id)
      ? itens.filter((i) => i.id !== id)
      : [...itens, { id, preco }];
    if (lista.length <= 5) escolher({ chave, lista });
  }
  return {
    ofertas,
    itens,
    alternar,
    limpar,
    // Sem resposta afirmativa (inclusive servidor anterior), só exibir os produtos.
    contexto:
      ativa && ofertas.length > 0 && ofertas.every((o) => o.medir === true)
        ? { loja, servico, profissional, inicio }
        : null,
  };
}
