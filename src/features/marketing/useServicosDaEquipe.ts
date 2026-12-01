import { useQueries, useQuery } from "@tanstack/react-query";
import { useCatalogoAgendaPublica } from "@/features/customer/booking/catalogo-publico";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { platformSubdomainUrl, type ShopHostResolution } from "@/lib/shop/host";
import type { PerfilPublico } from "./PerfilProfissional";
import { resumirServicosDaEquipe, type LandingData } from "./shop-landing";

export type LayoutDaEquipe = "celular" | "tablet" | "pc";

export function useServicosDaEquipe(
  { shop, landing, staff }: LandingData,
  host: string | undefined,
  idioma: string,
  layout: LayoutDaEquipe,
) {
  const demo = useDemo();
  const compacta = layout === "pc";
  const profissionais = staff.flatMap((membro) =>
    membro.booking_slug && membro.offers_services && (!compacta || !membro.bio.trim())
      ? [membro.booking_slug]
      : [],
  );
  const mostrar =
    layout !== "celular" &&
    !demo &&
    landing.enabled &&
    landing.show_staff &&
    landing.show_services &&
    profissionais.length > 0;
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
  // O perfil público também informa os serviços se a agenda estiver fechada ou indisponível.
  const usarPerfis =
    !landing.show_today || (!porLoja.data && (porLoja.isSuccess || porLoja.failureCount > 0));
  const perfis = useQueries({
    queries: (mostrar && dominio && usarPerfis ? profissionais : []).map((slug) => ({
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
  const catalogo = usarPerfis
    ? { marca: { id: shop.id }, opcoes: perfis.flatMap((perfil) => perfil.data ?? []) }
    : porLoja.data;
  return resumirServicosDaEquipe(shop.id, catalogo, idioma, compacta ? 6 : Infinity);
}
