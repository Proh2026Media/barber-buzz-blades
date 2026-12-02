import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AgendamentoNaPagina } from "@/features/customer/AgendamentoPublico";
import { focarAgendaNaPagina } from "@/features/customer/booking/foco";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, ListChecks } from "lucide-react";
import { PersonAvatar } from "@/components/visual";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import { BrandRootVariables } from "@/features/shop/BrandRootVariables";
import { FontesDaPagina } from "@/features/shop/FontesDaPagina";
import { useI18n } from "@/lib/i18n";
import { brandCornerClass, brandVariables } from "@/lib/shop/branding";
import { useShopFavicon } from "@/lib/shop/favicon";
import { CabecalhoVitrine } from "./CabecalhoVitrine";
import { ServiceRow } from "./ShopLandingParts";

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
  const { loja, profissional, servicos } = perfil;
  const { t, intlLocale } = useI18n();
  const [falhas, setFalhas] = useState<string[]>([]);
  const agenda = useRef<HTMLElement>(null);
  const [agendaVisivel, setAgendaVisivel] = useState(false);
  useEffect(() => {
    const elemento = agenda.current;
    if (!elemento || typeof IntersectionObserver === "undefined") return;
    const observador = new IntersectionObserver(([entrada]) =>
      setAgendaVisivel(entrada.isIntersecting),
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  const foto = [profissional.foto, profissional.capa, loja.capa].find((url): url is string =>
    Boolean(url && !falhas.includes(url)),
  );
  const cores = brandVariables(
    loja.primaria,
    loja.destaque,
    loja.fonte,
    loja.arquivoFonte,
    loja.peso,
    loja.estilo,
    loja.cantos,
  );
  const reserva = { shop: loja.slug, barber: profissional.slug };
  const moeda = new Intl.NumberFormat(intlLocale, { style: "currency", currency: "BRL" });
  useShopFavicon(loja.logo);
  return (
    <div
      className={`shop-landing public-page brand-page perfil-publico min-h-dvh bg-background text-foreground ${brandCornerClass(loja.cantos)}`}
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
      <CabecalhoVitrine
        identidade={
          <Link
            to="/"
            className="marca-da-barbearia shop-hero-focus min-h-11 rounded-[var(--control-radius)]"
          >
            <ArrowLeft className="size-4 shrink-0" aria-hidden />
            <span
              className="quadro-logo-loja shop-hero-logo size-9 shrink-0 rounded-[var(--control-radius)]"
              style={{ backgroundColor: loja.fundoLogo ?? undefined }}
            >
              {loja.logo ? (
                <img src={enderecoPublicoDaLogo(loja.logo)} alt="" />
              ) : (
                <SeloBarbearia
                  nome={loja.nome}
                  lojaId={loja.id}
                  tamanho={36}
                  tema={{ primary_color: loja.primaria, accent_color: loja.destaque }}
                />
              )}
            </span>
            <span className="nome-da-barbearia brand-header-title leading-tight">{loja.nome}</span>
          </Link>
        }
      >
        <div className="mx-auto max-w-3xl px-4 pb-3 pt-2.5 lg:max-w-6xl">
          <div className="perfil-faixa">
            {foto ? (
              <img
                key={foto}
                src={foto}
                alt=""
                fetchPriority="high"
                onError={() => setFalhas((anteriores) => [...anteriores, foto])}
              />
            ) : (
              <PersonAvatar
                profissional
                className="justify-self-center"
                size="lg"
                name={profissional.nome}
                seed={profissional.slug}
              />
            )}
            <div className="min-w-0 space-y-1">
              <h1 id="nome-profissional" className="brand-header-title shop-hero-title">
                {profissional.nome}
              </h1>
              {profissional.bio && (
                <p className="max-w-prose whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">
                  {profissional.bio}
                </p>
              )}
            </div>
          </div>
        </div>
      </CabecalhoVitrine>

      <main ref={agenda} className="mx-auto w-full max-w-3xl px-4 pb-6 pt-4 lg:max-w-6xl lg:pb-10">
        <AgendamentoNaPagina
          host={window.location.hostname}
          loja={loja.slug}
          lojaId={loja.id}
          barber={profissional.slug}
          catalogoAlternativo={
            servicos.length > 0 ? (
              <section aria-labelledby="servicos-profissional" className="space-y-3">
                <h2 id="servicos-profissional" className="shop-section-title">
                  <ListChecks className="size-5 text-[var(--brand-accent-readable)]" aria-hidden />
                  {t("shopLanding.servicesTitle")}
                </h2>
                <ul className="grade-servicos grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {servicos.map((s) => (
                    <ServiceRow
                      key={s.id}
                      service={{
                        name: s.nome,
                        description: s.descricao ?? "",
                        icon: s.icone ?? null,
                        duration_minutes: s.minutos,
                        price_cents: s.centavos,
                      }}
                      price={moeda.format(s.centavos / 100)}
                      reserva={{ ...reserva, service: s.id }}
                    />
                  ))}
                </ul>
              </section>
            ) : undefined
          }
        />
      </main>
      {!agendaVisivel && (
        <footer className="perfil-rodape">
          <button type="button" onClick={focarAgendaNaPagina} className="shop-cta">
            <CalendarDays aria-hidden />
            <span className="min-w-0 [overflow-wrap:anywhere]">{t("shopLanding.bookCta")}</span>
          </button>
        </footer>
      )}
    </div>
  );
}
