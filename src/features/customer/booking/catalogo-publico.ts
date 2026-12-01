import { useDemo } from "@/features/demo/context";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type Opcao = {
  servico: string;
  nome: string;
  descricao: string | null;
  icone: string | null;
  icone_profissional?: string | null;
  profissional: string;
  pessoa: string;
  foto: string | null;
  bio: string | null;
  duracao: number;
  preco: number;
};
type Marca = {
  id: string;
  nome: string;
  tagline: string | null;
  logo_url: string | null;
  logo_background_color: string | null;
  primary_color: string | null;
  accent_color: string | null;
  font_family: string | null;
  custom_font_url: string | null;
  font_scope: string | null;
  header_font_weight: number | null;
  header_font_style: string | null;
  floating_chrome: boolean;
};
export type Catalogo = {
  cantos: string;
  inicio: string;
  fim: string;
  fuso: string;
  fechados: number[] | null;
  opcoes: Opcao[];
  marca: Marca;
};

export function useCatalogoAgendaPublica(host: string, loja: string, habilitar = true) {
  const demo = useDemo();
  return useQuery({
    enabled: habilitar && !demo,
    queryKey: ["agenda-publica", host, loja],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("consultar_agenda_publica", { p_host: host })
        .abortSignal(signal);
      if (error) throw error;
      const resultado = data as unknown as Catalogo | null;
      if (resultado && (!resultado.marca || !Array.isArray(resultado.opcoes)))
        throw new Error("Catálogo indisponível");
      return resultado;
    },
  });
}
