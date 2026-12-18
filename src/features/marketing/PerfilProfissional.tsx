import { Abertura } from "@/components/Abertura";
import { VitrineAgenda } from "./VitrineAgenda";
import { type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { BrandRootVariables } from "@/features/shop/BrandRootVariables";
import { FontesDaPagina } from "@/features/shop/FontesDaPagina";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { brandCornerClass, brandVariables } from "@/lib/shop/branding";
import { useShopFavicon } from "@/lib/shop/favicon";
import { parseLandingData } from "./shop-landing";

export type PerfilPublico = {
  loja: {
    id: string;
    slug: string;
    nome: string;
    logo: string | null;
    fundoLogo?: string | null;
    capa: string | null;
    cantos: string | null;
    primaria: string | null;
    destaque: string | null;
    fonte: string | null;
    arquivoFonte: string | null;
    peso: number | null;
    estilo: string | null;
  };
  profissional: {
    slug: string;
    nome: string;
    foto: string | null;
    bio: string | null;
    whatsapp?: string | null;
    instagram?: string | null;
    capa: string | null;
  };
  servicos: {
    id: string;
    nome: string;
    minutos: number;
    centavos: number;
    icone?: string | null;
    descricao?: string | null;
  }[];
};

export function PerfilProfissional({ perfil }: { perfil: PerfilPublico }) {
  const { loja, profissional } = perfil;
  const { t } = useI18n();
  const host = window.location.hostname;
  const { data, isPending, refetch } = useQuery({
    queryKey: ["contatos-vitrine", host, loja.id],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("get_public_shop_landing", { p_host: host })
        .abortSignal(signal);
      if (error) throw error;
      const vitrine = parseLandingData(data);
      return vitrine?.shop.id === loja.id ? vitrine : null;
    },
    refetchInterval: 60_000,
  });
  const cores = brandVariables(
    loja.primaria,
    loja.destaque,
    loja.fonte,
    loja.arquivoFonte,
    loja.peso,
    loja.estilo,
    loja.cantos,
  );
  useShopFavicon(loja.logo);
  if (isPending) return <Abertura />;
  if (!data?.landing.enabled)
    return <Abertura erro={t("shopLanding.errorTitle")} tentar={() => void refetch()} />;
  return (
    <div
      className={`vitrine-livre brand-page min-h-dvh ${brandCornerClass(loja.cantos)}`}
      style={cores as CSSProperties}
      data-tema-loja={cores["--brand-esquema"]}
    >
      <BrandRootVariables
        vars={{ ...cores, "--brand-capa-navegador": cores["--brand-chao-claro"] }}
      />
      <FontesDaPagina
        shopId={loja.id}
        url={loja.arquivoFonte}
        familia={loja.fonte}
        peso={loja.peso}
        estilo={loja.estilo}
      />
      <VitrineAgenda
        key={data.shop.id + profissional.slug}
        data={data}
        host={host}
        perfil={perfil}
      />
    </div>
  );
}
