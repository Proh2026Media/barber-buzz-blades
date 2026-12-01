import { useQueries, useQuery } from "@tanstack/react-query";
import { useCatalogoAgendaPublica } from "@/features/customer/booking/catalogo-publico";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { platformSubdomainUrl, type ShopHostResolution } from "@/lib/shop/host";
import type { PerfilPublico } from "./PerfilProfissional";
import { resumirServicosDaEquipe, type LandingData } from "./shop-landing";

export function useServicosDaEquipe(
  { shop, landing, staff }: LandingData,
  host: string | undefined,
  idioma: string,
) {
  const demo = useDemo();
  const semBio = staff.flatMap((membro) =>
    membro.booking_slug && membro.offers_services && !membro.bio.trim()
      ? [membro.booking_slug]
      : [],
  );
  const mostrar =
    !demo && landing.enabled && landing.show_staff && landing.show_services && semBio.length > 0;
  // No editor ou no endereço /b/loja, o navegador pode estar em outro domínio.
  const endereco = useQuery({
    queryKey: ["dominio-da-equipe-publica", shop.id, shop.slug],
    enabled: mostrar && !host,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("resolve_shop_by_host", {
          p_host: new URL(platformSubdomainUrl(shop.slug)).hostname,
        })
        .abortSignal(signal);
      if (error) throw error;
      const resolucao = data as ShopHostResolution | null;
      return resolucao?.shop_id === shop.id ? resolucao.canonical_host : null;
    },
  });
  const dominio = host || endereco.data || "";
  const porLoja = useCatalogoAgendaPublica(
    dominio,
    shop.slug,
    Boolean(mostrar && dominio && landing.show_today),
  );
  // Sem os horários de hoje a agenda pública fica fechada, mas o perfil ainda pode publicar serviços.
  const perfis = useQueries({
    queries: (mostrar && dominio && !landing.show_today ? semBio : []).map((slug) => ({
      queryKey: ["servicos-do-perfil-publico", shop.id, dominio, slug],
      staleTime: 60_000,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const { data, error } = await supabase
          .rpc("perfil_publico_profissional", {
            p_host: dominio,
            p_slug: slug,
          })
          .abortSignal(signal);
        if (error) throw error;
        const perfil = data as unknown as PerfilPublico | null;
        if (perfil?.loja.id !== shop.id || perfil.profissional.slug !== slug) return [];
        return perfil.servicos.map((servico) => ({
          profissional: slug,
          nome: servico.nome,
        }));
      },
    })),
  });
  if (!mostrar || !dominio) return new Map<string, string>();
  const catalogo = landing.show_today
    ? porLoja.data
    : {
        marca: { id: shop.id },
        opcoes: perfis.flatMap((perfil) => perfil.data ?? []),
      };
  return resumirServicosDaEquipe(shop.id, catalogo, idioma);
}
