import { useDemo } from "@/features/demo/context";
import { isDemoGuardArmed, DemoNetworkBlockedError } from "@/lib/demo-guard";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type Oferta = {
  id: string;
  nome: string;
  preco: number;
  foto?: string | null;
  marca?: string | null;
  descricao?: string | null;
};
export type Produto = Oferta & {
  individual: boolean;
  ativo: boolean;
  editar: boolean;
  vender: boolean;
  sku?: string | null;
  disponivel: number;
  fisico?: number;
  reservado?: number;
  custo?: number;
  minimo?: number;
  servicos?: string[];
};
export type Opcoes = Record<
  "compartilhado" | "individual" | "balcao" | "ofertas" | "comissoes",
  boolean
>;
export type Regra = "nenhuma" | "percentual" | "fixa" | "margem";
export type Vendedor = {
  profissional: string;
  nome: string;
  habilitado: boolean;
  regra: Regra;
  taxa: number;
};
export type Retirada = {
  id: string;
  nome: string;
  preco: number;
  individual: boolean;
  horario: string;
  referencia: string;
  profissional: string;
  operar: boolean;
};
export type Painel = {
  gerente: boolean;
  autoriza: boolean;
  financeiro: boolean;
  proprio: boolean;
  caixa: boolean;
  profissional: string | null;
  opcoes: Opcoes;
  produtos: Produto[];
  equipe: Vendedor[];
  servicos: { id: string; nome: string }[];
  reservas: Retirada[];
  totais: {
    profissional: string | null;
    nome: string | null;
    individual: boolean;
    total: number;
    comissao: number;
    margem: number | null;
  }[];
  vendas: {
    id: string;
    nome: string;
    individual: boolean;
    quantidade: number;
    profissional: string | null;
    preco: number;
    comissao: number;
    balcao: boolean;
    data: string;
  }[];
  movimentos: {
    id: number;
    produto: string;
    quando: string;
    motivo: string;
    unidades: number;
    saldo: number;
    reservado: number;
  }[];
};
export type Pedido = Record<string, Json | undefined>;
export async function consultar<T>(loja: string, acao: string, dados: Pedido = {}) {
  if (isDemoGuardArmed()) throw new DemoNetworkBlockedError("/rest/v1/rpc/produtos_loja");
  const { data, error } = await supabase.rpc("produtos_loja", {
    p_loja: loja,
    p_acao: acao,
    p_dados: dados,
  });
  if (error) throw error;
  return data as T;
}
export function useAcessoProdutos(loja: string | undefined, usuario: string) {
  const demo = useDemo();
  const acesso = useQuery({
    queryKey: ["produtos-acesso", loja, usuario],
    enabled: Boolean(!demo && loja && usuario),
    queryFn: () => consultar<boolean>(loja!, "acesso"),
    retry: false,
    gcTime: 0,
  });
  return !demo && !!loja && acesso.data === true && !acesso.isError;
}
export const reais = (centavos: number, local: string) =>
  (centavos / 100).toLocaleString(local, { style: "currency", currency: "BRL" });

export function chaveProduto() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (n, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + n.toString(16).padStart(2, "0"),
  ).join("");
}

export function usePainelProdutos(loja: string, usuario: string, ativo = true) {
  return useQuery({
    queryKey: ["produtos-loja", loja, usuario],
    enabled: ativo,
    queryFn: () => consultar<Painel>(loja, "painel"),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function invalidarProdutos(cache: QueryClient, loja: string) {
  return Promise.all(
    ["produtos-loja", "produtos-ofertas", "minhas-retiradas", "produtos-acesso"].map((chave) =>
      cache.invalidateQueries({ queryKey: [chave, loja] }),
    ),
  );
}
