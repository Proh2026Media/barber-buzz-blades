import { VitrineAgenda } from "./VitrineAgenda";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ListChecks } from "lucide-react";
import { AgendamentoNaPagina } from "@/features/customer/AgendamentoPublico";
import { focarAgendaNaPagina, focarNaAgenda } from "@/features/customer/booking/foco";
import { PersonAvatar } from "@/components/visual";
import { BrandRootVariables } from "@/features/shop/BrandRootVariables";
import { FontesDaPagina } from "@/features/shop/FontesDaPagina";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { brandCornerClass, brandVariables } from "@/lib/shop/branding";
import { useShopFavicon } from "@/lib/shop/favicon";
import { CabecalhoVitrine, MarcaDaVitrine, TituloHojeVitrine } from "./CabecalhoVitrine";
import { ServiceRow } from "./ShopLandingParts";
import { VitrineContatos } from "./VitrineContatos";
import { formatClock, parseLandingData } from "./shop-landing";
import { useHoraNaLoja } from "./useHoraNaLoja";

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
  const host = window.location.hostname;
  const capa = profissional.capa || loja.capa;
  const { data } = useQuery({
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
  const hora = useHoraNaLoja(data?.shop.timezone ?? "America/Sao_Paulo");
  const proximaVaga =
    data?.landing.enabled && data.landing.show_today
      ? data.staff
          .find((membro) => membro.booking_slug === profissional.slug)
          ?.free_today.find((vaga) => vaga >= hora)
      : undefined;
  const [abertura, setAbertura] = useState<{ servico?: string; versao: number } | null>(() => {
    const salvo = window.history.state?.agendaPublica;
    const endereco = window.location.pathname + window.location.search;
    return salvo?.lojaId === loja.id && salvo.endereco === endereco ? { versao: 0 } : null;
  });
  const [catalogoVisivel, setCatalogoVisivel] = useState(false);
  const agendaAberta = Boolean(abertura && !catalogoVisivel);
  const cta = useRef<HTMLButtonElement>(null);
  const acionador = useRef<HTMLButtonElement | null>(null);
  const [ctaVisivel, setCtaVisivel] = useState(true);
  useEffect(() => {
    const botao = cta.current;
    if (!botao || typeof IntersectionObserver === "undefined") return;
    const observador = new IntersectionObserver(([entrada]) =>
      setCtaVisivel(entrada.isIntersecting),
    );
    observador.observe(botao);
    return () => observador.disconnect();
  }, []);

  function abrirAgenda(botao: HTMLButtonElement, servico?: string) {
    acionador.current = botao;
    setCatalogoVisivel(false);
    setAbertura((anterior) =>
      servico ? { servico, versao: (anterior?.versao ?? 0) + 1 } : (anterior ?? { versao: 0 }),
    );
    focarAgendaNaPagina(!servico);
  }

  function voltarAosServicos() {
    setCatalogoVisivel(true);
    window.requestAnimationFrame(() => {
      const destino = acionador.current?.getClientRects().length ? acionador.current : cta.current;
      if (destino) focarNaAgenda(destino, "nearest");
    });
  }

  const cores = brandVariables(
    loja.primaria,
    loja.destaque,
    loja.fonte,
    loja.arquivoFonte,
    loja.peso,
    loja.estilo,
    loja.cantos,
  );
  const moeda = new Intl.NumberFormat(intlLocale, { style: "currency", currency: "BRL" });
  useShopFavicon(loja.logo);
  return (
    <div
      className={`${data?.landing.enabled ? "vitrine-livre" : "shop-landing public-page perfil-publico bg-background text-foreground"} brand-page min-h-dvh ${brandCornerClass(loja.cantos)}`}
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
      {data && data.landing.enabled ? (
        <VitrineAgenda
          key={data.shop.id + profissional.slug}
          data={data}
          host={host}
          perfil={perfil}
        />
      ) : (
        <>
          <CabecalhoVitrine
            foto={capa}
            identidade={
              <MarcaDaVitrine
                lojaId={loja.id}
                nome={loja.nome}
                logo={loja.logo}
                fundo={loja.fundoLogo}
                tema={{ primary_color: loja.primaria, accent_color: loja.destaque }}
                voltar={t("shopLanding.backToShowcase")}
              />
            }
            apresentacao={
              <div className="perfil-faixa">
                <PersonAvatar
                  profissional
                  className="perfil-retrato"
                  size="lg"
                  name={profissional.nome}
                  src={profissional.foto !== capa ? profissional.foto : null}
                  seed={profissional.slug}
                />
                <div className="min-w-0 space-y-1">
                  <h1 id="nome-profissional" className="brand-header-title shop-hero-title">
                    {profissional.nome}
                  </h1>
                  {profissional.bio && (
                    <p className="max-w-prose whitespace-pre-line break-words text-sm leading-relaxed">
                      {profissional.bio}
                    </p>
                  )}
                </div>
              </div>
            }
            painel={(hoje) => (
              <section
                aria-labelledby="perfil-agenda"
                className="public-card shop-today-card rounded-[var(--panel-radius)] border border-border p-4"
                hidden={agendaAberta && !proximaVaga}
              >
                <div className="shop-hero-hoje-corpo">
                  <TituloHojeVitrine
                    id="perfil-agenda"
                    titulo={t(proximaVaga ? "shopLanding.todayCard" : "booking.title")}
                    hoje={hoje}
                  />
                  <div
                    id="perfil-agenda-detalhes"
                    className="shop-hero-hoje-detalhe empty:hidden"
                    inert={!hoje.aberto}
                  >
                    {proximaVaga && (
                      <p className="text-sm">
                        {t("shopLanding.nextFree")}{" "}
                        <strong>{formatClock(proximaVaga, intlLocale)}</strong>
                      </p>
                    )}
                  </div>
                </div>
                <div className="shop-hero-cta" hidden={agendaAberta}>
                  <button
                    ref={cta}
                    type="button"
                    className="shop-cta w-full"
                    onClick={(event) => abrirAgenda(event.currentTarget)}
                  >
                    <CalendarDays aria-hidden />
                    {t("shopLanding.bookCta")}
                  </button>
                </div>
              </section>
            )}
          >
            {(controle) => data && <VitrineContatos data={data} hora={hora} controle={controle} />}
          </CabecalhoVitrine>

          <main className="mx-auto w-full max-w-3xl px-4 py-8 lg:max-w-6xl lg:pb-12">
            {servicos.length > 0 && (
              <section
                aria-labelledby="servicos-profissional"
                hidden={agendaAberta}
                className="space-y-3"
              >
                <h2 id="servicos-profissional" className="shop-section-title">
                  <ListChecks className="size-5 text-[var(--brand-accent-readable)]" aria-hidden />
                  {t("shopLanding.servicesTitle")}
                </h2>
                <ul className="grade-servicos grid gap-2 tablet:grid-cols-2 tablet:gap-3 lg:grid-cols-3">
                  {servicos.map((servico) => (
                    <ServiceRow
                      key={servico.id}
                      service={{
                        name: servico.nome,
                        description: servico.descricao ?? "",
                        icon: servico.icone ?? null,
                        duration_minutes: servico.minutos,
                        price_cents: servico.centavos,
                      }}
                      price={moeda.format(servico.centavos / 100)}
                      onStart={(botao) => abrirAgenda(botao, servico.id)}
                    />
                  ))}
                </ul>
              </section>
            )}
            {abertura && (
              <div hidden={!agendaAberta}>
                <AgendamentoNaPagina
                  host={host}
                  loja={loja.slug}
                  lojaId={loja.id}
                  barber={profissional.slug}
                  service={abertura.servico}
                  revisaoEscolha={abertura.versao}
                  voltarAVitrine={voltarAosServicos}
                />
              </div>
            )}
          </main>
          {!ctaVisivel && !agendaAberta && (
            <footer className="perfil-rodape">
              <button
                type="button"
                onClick={(event) => abrirAgenda(event.currentTarget)}
                className="shop-cta"
              >
                <CalendarDays aria-hidden />
                <span className="min-w-0 [overflow-wrap:anywhere]">{t("shopLanding.bookCta")}</span>
              </button>
            </footer>
          )}
        </>
      )}
    </div>
  );
}
