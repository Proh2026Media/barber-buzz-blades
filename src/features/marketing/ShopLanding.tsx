import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useServicosDaEquipe, type LayoutDaEquipe } from "./useServicosDaEquipe";
import { DEVICE_MIN } from "@/lib/device";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { useCatalogoAgendaPublica } from "@/features/customer/booking/catalogo-publico";
import { AgendamentoNaPagina } from "@/features/customer/AgendamentoPublico";
import { focarAgendaNaPagina, focarNaAgenda } from "@/features/customer/booking/foco";
import { useRegrasAgenda } from "@/features/customer/booking/sugestoes";
import { emDominioDeLoja } from "@/lib/auth/agendamento-rapido";
import { Abertura } from "@/components/Abertura";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Clock3,
  Info,
  Link2Off,
  LogIn,
  MapPin,
  Moon,
  RefreshCw,
  ListChecks,
  Users,
  WifiOff,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CabecalhoVitrine } from "./CabecalhoVitrine";
import { EmptyState, Notice, StatusBadge, type Tone } from "@/components/visual";
import { StaffPhoto } from "@/components/ui/staff-photo";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { brandCornerClass, brandVariables } from "@/lib/shop/branding";
import { useShopFavicon } from "@/lib/shop/favicon";
import { BrandRootVariables } from "@/features/shop/BrandRootVariables";
import { BrandFontFace } from "@/features/shop/BrandFontFace";
import { FontesDaPagina } from "@/features/shop/FontesDaPagina";
import { useAvailabilitySignal } from "@/lib/shop/availability-signal";
import {
  BookLink,
  DescricaoDaFicha,
  MemberDayBadge,
  QuickActions,
  ServiceRow,
  SlotPills,
  TodayCard,
  WeekHours,
  type EscolhaNaVitrine,
  type MemberDay,
} from "./ShopLandingParts";
import {
  endedToday,
  formatClock,
  groupHours,
  splitClosedToday,
  instagramUrl,
  mapsUrl,
  nextOpeningAfterToday,
  openStateAt,
  parseLandingData,
  sortStaffByAvailability,
  servicosAgendaveisDaVitrine,
  whatsappUrl,
  type LandingData,
} from "./shop-landing";

const REFRESH_MS = 60_000;
/** Cor de destaque ajustada para leitura nos dois temas (ícones de seção fora dos cartões). */
const accentIconClass =
  "text-[var(--brand-accent-readable)] dark:text-[var(--brand-accent-readable-dark,var(--brand-accent-readable))]";

/** Usa as bordas do próprio retrato para completar o quadro sem cortar a imagem. */
function prepararBordasDoRetrato({ currentTarget }: SyntheticEvent<HTMLSpanElement>) {
  const imagem = currentTarget.querySelector("img");
  if (!imagem?.naturalHeight) return;
  currentTarget.style.setProperty("--imagem-retrato", `url(${JSON.stringify(imagem.currentSrc)})`);
  currentTarget.style.setProperty(
    "--proporcao-retrato",
    String(imagem.naturalWidth / imagem.naturalHeight),
  );
}

/** Situação da última atualização dos horários (selo "Ao vivo" ou "Sem conexão"). */
export type LandingFreshness = {
  /** Momento da última atualização que deu certo (ISO). */
  updatedAt: string | null;
  /** A última tentativa de atualizar falhou: os horários podem estar velhos. */
  failed: boolean;
  onRefresh: () => void;
};

function nowInZone(timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date());
  } catch {
    return new Date().toTimeString().slice(0, 5);
  }
}

/** Página pública da loja: busca os dados e atualiza os horários de hoje a cada minuto. */
export function ShopLanding({
  shopRef,
  host,
  topBar,
}: {
  shopRef?: string;
  host?: string;
  /** Barra de quem já entrou: fica dentro da página para seguir o modo de canto da loja. */
  topBar?: ReactNode;
}) {
  const { t } = useI18n();
  const [data, setData] = useState<LandingData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    let result: Awaited<ReturnType<typeof supabase.rpc<"get_public_shop_landing">>> | null = null;
    try {
      result = await supabase.rpc("get_public_shop_landing", {
        p_shop_ref: shopRef ?? null,
        p_host: host ?? null,
      });
    } catch {
      result = null;
    }
    if (!result || result.error) {
      // Depois do primeiro carregamento, os horários antigos continuam, com o selo "Sem conexão".
      setFailed(true);
      setState((current) => (current === "ready" ? current : "error"));
      return;
    }
    const parsed = parseLandingData(result.data);
    setData(parsed);
    setFailed(false);
    setUpdatedAt(new Date().toISOString());
    setState(parsed ? "ready" : "missing");
  }, [shopRef, host]);

  const retry = useCallback(() => {
    setState("loading");
    void load();
  }, [load]);

  // Aba do navegador com o nome e a logo da barbearia.
  useShopFavicon(data?.shop.logo_url);
  // Atualiza na hora quando a agenda muda; o recarregamento a cada minuto fica como reserva.
  useAvailabilitySignal(data?.shop.id, () => void load());

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  if (state === "loading") return <Abertura />;
  if (state !== "ready" || !data) {
    const missing = state === "missing";
    // "Endereço errado" e "sem internet" com desenhos e saídas diferentes.
    return (
      <>
        {topBar}
        <main className="shop-landing public-page flex min-h-dvh items-center justify-center bg-background p-4">
          <EmptyState
            className="public-card w-full max-w-sm"
            status={missing ? "neutral" : "warning"}
            icon={missing ? Link2Off : WifiOff}
            title={t(missing ? "shopLanding.missingTitle" : "shopLanding.errorTitle")}
            description={t(missing ? "shopLanding.checkLink" : "shopLanding.errorText")}
            action={
              missing ? (
                <Link to="/auth" search={{ next: "" }} className="shop-cta w-full">
                  <LogIn aria-hidden />
                  {t("shopLanding.signIn")}
                </Link>
              ) : (
                <button type="button" className="shop-cta w-full" onClick={retry}>
                  <RefreshCw aria-hidden />
                  {t("shopLanding.retry")}
                </button>
              )
            }
            secondaryAction={
              missing ? (
                <Link
                  to="/"
                  className="inline-flex min-h-11 items-center justify-center text-sm font-semibold underline underline-offset-4"
                >
                  {t("shopLanding.goHome")}
                </Link>
              ) : undefined
            }
          />
        </main>
      </>
    );
  }
  return (
    <ShopLandingView
      data={data}
      hostDaLoja={host}
      topBar={topBar}
      freshness={{ updatedAt, failed, onRefresh: () => void load() }}
    />
  );
}

/** Parte visual, usada também na prévia do editor (sem links ativos). */
export function ShopLandingView({
  data,
  hostDaLoja,
  preview = false,
  viewportPreview = false,
  previewFontFaces,
  freshness,
  topBar,
}: {
  data: LandingData;
  hostDaLoja?: string;
  preview?: boolean;
  /** A moldura do editor tem viewport próprio para as media queries. */
  viewportPreview?: boolean;
  previewFontFaces?: unknown;
  freshness?: LandingFreshness;
  topBar?: ReactNode;
}) {
  const { t, intlLocale } = useI18n();
  const { shop, landing, today } = data;
  const politica = useRegrasAgenda(preview ? null : shop.id);
  const name = shop.display_name || shop.name;
  const headline = landing.headline || shop.tagline || t("shopLanding.defaultHeadline");
  // A moldura responsiva usa o mesmo leiaute público, mantendo as ações desativadas.
  const wide = !preview || viewportPreview;
  const [nowHHMM, setNowHHMM] = useState(() => nowInZone(shop.timezone));
  useEffect(() => {
    const timer = window.setInterval(() => setNowHHMM(nowInZone(shop.timezone)), 30_000);
    return () => window.clearInterval(timer);
  }, [shop.timezone]);
  const open = openStateAt(today, nowHHMM);
  const ended = endedToday(today, nowHHMM);
  const nextOpen = open.kind === "closed" ? nextOpeningAfterToday(data.hours, today.weekday) : null;

  const agendaNaVitrine = !preview && Boolean(hostDaLoja) && emDominioDeLoja();
  const [aberturaAgenda, setAberturaAgenda] = useState<
    (EscolhaNaVitrine & { versao: number }) | null
  >(() => {
    if (!agendaNaVitrine) return null;
    const salvo = window.history.state?.agendaPublica;
    const endereco = window.location.pathname + window.location.search;
    return salvo?.lojaId === shop.id && salvo.endereco === endereco ? { versao: 0 } : null;
  });

  const [vendoVitrine, setVendoVitrine] = useState(false);
  const agendaAberta = Boolean(aberturaAgenda && !vendoVitrine);
  const corpoVitrine = useRef<HTMLElement>(null);
  const acionadorAgenda = useRef<HTMLButtonElement | null>(null);
  const [vagasAbertas, setVagasAbertas] = useState<string | null>(null);
  const selecionarPelaJanela = useRef(false);

  function abrirAgenda(escolha: EscolhaNaVitrine, acionador: HTMLButtonElement) {
    acionadorAgenda.current = acionador;
    setVendoVitrine(false);
    setAberturaAgenda((atual) => {
      if (escolha.barber || escolha.service)
        return { ...escolha, versao: (atual?.versao ?? 0) + 1 };
      return atual ?? { versao: 0 };
    });
    if (vagasAbertas) {
      selecionarPelaJanela.current = true;
      setVagasAbertas(null);
    }
    focarAgendaNaPagina();
  }
  function voltarAVitrine() {
    setVendoVitrine(true);
    window.requestAnimationFrame(() => {
      const acionador = acionadorAgenda.current;
      const destino =
        acionador?.isConnected && acionador.getClientRects().length
          ? acionador
          : (corpoVitrine.current?.querySelector<HTMLElement>(
              "#landing-staff, #landing-services",
            ) ?? ctaRef.current?.querySelector("button"));
      if (destino) focarNaAgenda(destino, "nearest");
    });
  }
  const agendarAqui = agendaNaVitrine ? abrirAgenda : undefined;

  // A sessão ajusta os atalhos de entrada quando a agenda está em outro domínio.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (preview) return;
    let active = true;
    void supabase.auth
      .getSession()
      .then(({ data: session }) => {
        if (active) setSignedIn(!!session.session);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [preview]);

  // A barra fixa do celular (e o botão do painel lateral no computador) só aparece quando o
  // botão principal do cartão "Hoje" sai da tela: nunca dois botões iguais à vista.
  const ctaRef = useRef<HTMLDivElement>(null);
  const [ctaVisible, setCtaVisible] = useState(true);
  useEffect(() => {
    if (preview) return;
    const node = ctaRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setCtaVisible(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, [preview]);

  const dayLong = useMemo(() => {
    const base = new Date(Date.UTC(2024, 0, 7));
    const format = new Intl.DateTimeFormat(intlLocale, { weekday: "long", timeZone: "UTC" });
    return (weekday: number) => format.format(new Date(base.getTime() + weekday * 86_400_000));
  }, [intlLocale]);
  const dayShort = useMemo(() => {
    const base = new Date(Date.UTC(2024, 0, 7));
    const format = new Intl.DateTimeFormat(intlLocale, { weekday: "short", timeZone: "UTC" });
    return (weekday: number) => {
      const label = format.format(new Date(base.getTime() + weekday * 86_400_000));
      return label.charAt(0).toLocaleUpperCase(intlLocale) + label.slice(1);
    };
  }, [intlLocale]);
  const money = (cents: number) =>
    (cents / 100).toLocaleString(intlLocale, {
      style: "currency",
      currency: "BRL",
      currencyDisplay: "narrowSymbol",
    });

  const showStaff = landing.enabled && landing.show_staff && data.staff.length > 0;
  const showToday = showStaff && landing.show_today;
  const showServices = landing.enabled && landing.show_services && data.services.length > 0;
  const catalogoPublico = useCatalogoAgendaPublica(
    hostDaLoja ?? "",
    shop.slug,
    agendaNaVitrine && showToday && showServices,
  );
  const servicosAgendaveis = useMemo(
    () => servicosAgendaveisDaVitrine(shop.id, data.services, catalogoPublico.data),
    [shop.id, data.services, catalogoPublico.data],
  );
  const showHours = landing.enabled && landing.show_hours && data.hours.length > 0;
  const gradeEquipe = useRef<HTMLUListElement>(null);
  const gradeServicos = useRef<HTMLUListElement>(null);
  const [layoutEquipe, setLayoutEquipe] = useState<LayoutDaEquipe>("celular");
  const fichaCompacta = layoutEquipe === "pc";
  const fichaDetalhada = layoutEquipe === "tablet";
  const servicosDaEquipe = useServicosDaEquipe(data, hostDaLoja, intlLocale, layoutEquipe);
  useLayoutEffect(() => {
    // Na prévia do editor, a largura da moldura pode ser diferente da janela principal.
    const janela = gradeEquipe.current?.ownerDocument.defaultView;
    if (!wide || !showStaff || !janela) {
      setLayoutEquipe("celular");
      return;
    }
    const tablet = janela.matchMedia(`(min-width: ${DEVICE_MIN.tablet}px)`);
    const pc = janela.matchMedia("(min-width: 1024px)");
    const atualizar = () =>
      setLayoutEquipe(pc.matches ? "pc" : tablet.matches ? "tablet" : "celular");
    atualizar();
    tablet.addEventListener("change", atualizar);
    pc.addEventListener("change", atualizar);
    return () => {
      tablet.removeEventListener("change", atualizar);
      pc.removeEventListener("change", atualizar);
    };
  }, [wide, showStaff]);
  const primeiroServico = data.services[0]?.name;
  useLayoutEffect(() => {
    const equipe = gradeEquipe.current;
    const servicos = gradeServicos.current;
    const linha = servicos?.firstElementChild;
    if (!fichaCompacta || !showStaff || !showServices || !equipe || !servicos || !linha) return;
    // O catálogo iguala as linhas à mais alta. Três linhas incluem dois intervalos.
    const medir = () => {
      const altura = linha.getBoundingClientRect().height;
      if (!altura) return;
      const intervalo = parseFloat(getComputedStyle(servicos).rowGap) || 0;
      equipe.style.setProperty("--altura-tres-servicos", `${3 * altura + 2 * intervalo}px`);
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(linha);
    observador.observe(servicos);
    const janela = servicos.ownerDocument.defaultView;
    janela?.addEventListener("resize", medir);
    return () => {
      janela?.removeEventListener("resize", medir);
      observador.disconnect();
      equipe.style.removeProperty("--altura-tres-servicos");
    };
  }, [fichaCompacta, showStaff, showServices, primeiroServico]);
  const contact = {
    map: mapsUrl(landing.address),
    instagram: instagramUrl(landing.instagram),
    whatsapp: whatsappUrl(landing.whatsapp),
  };
  const address = landing.enabled ? landing.address.trim() : "";
  const showAbout = landing.enabled && !!landing.about.trim();

  // Equipe: quem tem vaga hoje primeiro; o horário mais cedo vira o "Próximo horário livre".
  const staff = useMemo(() => sortStaffByAvailability(data.staff), [data.staff]);
  const freeStaff = staff.filter((member) => member.offers_services && member.free_today.length);
  const nextSlot =
    showToday && freeStaff[0] ? { time: freeStaff[0].free_today[0], member: freeStaff[0] } : null;
  const dayOver = !today.is_open || open.kind === "closed";
  const dayState: MemberDay = dayOver ? (ended ? "ended" : "off") : "full";
  const memberDay = (member: (typeof staff)[number]): MemberDay =>
    !member.offers_services ? "noOnline" : member.free_today.length > 0 ? "free" : dayState;
  const anyOnline = staff.some((member) => member.offers_services);
  const nextDayLabel = nextOpen
    ? t("shopLanding.nextDay", { day: dayLong(nextOpen.weekday) })
    : null;

  const statusLabel =
    open.kind === "open"
      ? t("shopLanding.openUntil", { time: formatClock(open.until, intlLocale) })
      : open.kind === "later"
        ? t("shopLanding.opensAt", { time: formatClock(open.opens, intlLocale) })
        : nextOpen
          ? nextOpen.inDays === 1
            ? t("shopLanding.closedOpensTomorrow", {
                time: formatClock(nextOpen.opens, intlLocale),
              })
            : t("shopLanding.closedOpensDay", {
                day: dayLong(nextOpen.weekday),
                time: formatClock(nextOpen.opens, intlLocale),
              })
          : t("shopLanding.closedToday");
  const statusTone: Tone =
    open.kind === "open" ? "success" : open.kind === "later" ? "info" : "neutral";
  const statusIcon = open.kind === "later" ? Clock3 : open.kind === "closed" ? Moon : undefined;
  const updatedLabel = freshness?.updatedAt
    ? new Date(freshness.updatedAt).toLocaleTimeString(intlLocale, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  /** O selo aberto/fechado do topo leva ao horário da semana (o visível nesta largura). */
  const scrollToHours = () => {
    const target = Array.from(document.querySelectorAll<HTMLElement>("[data-landing-hours]")).find(
      (element) => element.offsetParent !== null,
    );
    if (!target) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
  };

  const style: Record<string, string> = brandVariables(
    shop.primary_color,
    shop.accent_color,
    shop.font_family,
    shop.custom_font_url,
    shop.header_font_weight,
    shop.header_font_style,
    shop.corner_style,
  );
  const statusBadge = (
    <StatusBadge
      className="shop-badge"
      tone={statusTone}
      icon={statusIcon}
      live={open.kind === "open"}
      size="lg"
      label={statusLabel}
    />
  );
  const hoursSection = (aside: boolean) =>
    showHours && (
      <section
        aria-labelledby={aside ? "landing-hours-aside" : "landing-hours"}
        data-landing-hours
        tabIndex={-1}
        className={cn("scroll-mt-6 space-y-3 outline-none", wide && !aside && "lg:hidden")}
      >
        <h2 id={aside ? "landing-hours-aside" : "landing-hours"} className="shop-section-title">
          <Clock3 className={`size-5 ${accentIconClass}`} aria-hidden />
          {t("shopLanding.hoursTitle")}
        </h2>
        <WeekHours
          groups={splitClosedToday(groupHours(data.hours), today.weekday, today.is_open)}
          todayWeekday={today.weekday}
          openNow={open.kind === "open"}
          dayShort={dayShort}
        />
      </section>
    );

  return (
    <div
      className={cn(
        "shop-landing public-page bg-background text-foreground",
        !preview && "brand-page min-h-dvh",
        brandCornerClass(shop.corner_style),
      )}
      data-tema-loja={style["--brand-esquema"]}
      style={style as CSSProperties}
    >
      {!preview && (
        <BrandRootVariables
          vars={{
            ...style,
            "--brand-capa-navegador": style["--brand-chao-claro"],
          }}
        />
      )}
      {preview ? (
        <BrandFontFace url={shop.custom_font_url} faces={previewFontFaces} />
      ) : (
        <FontesDaPagina
          shopId={shop.id}
          url={shop.custom_font_url}
          familia={shop.font_family}
          peso={shop.header_font_weight}
          estilo={shop.header_font_style}
        />
      )}
      <CabecalhoVitrine
        foto={shop.hero_image_url}
        topBar={topBar}
        amplo={wide}
        mostrarControles={!preview}
        identidade={
          <div className="marca-da-barbearia marca-vitrine">
            <span
              className="quadro-logo-loja shop-hero-logo size-12 rounded-[var(--control-radius)]"
              style={{ backgroundColor: shop.logo_background_color ?? undefined }}
            >
              {shop.logo_url ? (
                <img src={enderecoPublicoDaLogo(shop.logo_url)} alt="" />
              ) : (
                <SeloBarbearia lojaId={shop.id} tema={shop} nome={name} tamanho={48} />
              )}
            </span>
            <h1 className="nome-da-barbearia shop-hero-title">{name}</h1>
          </div>
        }
      >
        <div
          className={cn(
            "shop-hero-body mx-auto max-w-3xl px-4 pb-6 pt-5",
            // A partir de 768 px (tablet) a capa fica em duas colunas: texto | cartão "Hoje".
            wide &&
              "tablet:grid tablet:grid-cols-[minmax(0,1fr)_22rem] tablet:items-start tablet:gap-8 tablet:pb-10 lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-10",
          )}
        >
          <div className="min-w-0 space-y-4">
            <p className="shop-hero-chamada max-w-xl text-lg leading-snug">{headline}</p>
            {showHours ? (
              <button
                type="button"
                onClick={scrollToHours}
                aria-label={`${statusLabel}. ${t("shopLanding.seeWeek")}`}
                className="shop-hero-focus inline-flex min-h-11 max-w-full items-center gap-1 rounded-[var(--button-radius)] text-left"
              >
                {statusBadge}
                <ChevronDown className="size-4 shrink-0" aria-hidden />
              </button>
            ) : (
              <p>{statusBadge}</p>
            )}
            {landing.enabled && (
              <QuickActions
                preview={preview}
                map={contact.map}
                whatsapp={contact.whatsapp}
                instagram={contact.instagram}
                instagramHandle={landing.instagram.trim()}
              />
            )}
            {address && (
              <p className="flex max-w-md items-start gap-1.5 text-sm leading-snug">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="min-w-0 [overflow-wrap:anywhere]">{address}</span>
              </p>
            )}
          </div>
          <TodayCard
            slug={shop.slug}
            preview={preview}
            signedIn={signedIn}
            onStart={agendarAqui}
            showToday={showToday}
            escolhaLivre={politica.data?.manual !== false}
            next={nextSlot}
            day={today.date || undefined}
            freeCount={freeStaff.length}
            dayState={anyOnline ? dayState : null}
            nextDayLabel={nextDayLabel}
            ctaRef={ctaRef}
            agendaAberta={agendaAberta}
            className={cn("mt-6", wide && "tablet:mt-0")}
          />
        </div>
      </CabecalhoVitrine>

      <div
        className={cn(
          "shop-public-body mx-auto max-w-3xl px-4 py-8",
          // Corpo em duas colunas a partir de 1024 px: conteúdo | horários e agendar (fixos ao
          // rolar). No tablet em pé (768–1023) fica em coluna única, com equipe e serviços em
          // duas colunas: a lateral de 22rem ficava só com o horário e 1.500 px vazios.
          wide &&
            "pb-[calc(6rem+env(safe-area-inset-bottom))] lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-10 lg:pb-12",
        )}
      >
        <main ref={corpoVitrine} className="min-w-0 space-y-8">
          {showStaff && (
            <section aria-labelledby="landing-staff" hidden={agendaAberta} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="landing-staff" tabIndex={-1} className="shop-section-title scroll-mt-6">
                  <Users className={`size-5 ${accentIconClass}`} aria-hidden />
                  {t("shopLanding.staffTitle")}
                </h2>
                {showToday && freshness && !freshness.failed && updatedLabel && (
                  <StatusBadge
                    tone="success"
                    variant="dot"
                    live
                    label={t("shopLanding.live", { time: updatedLabel })}
                  />
                )}
              </div>
              {showToday && freshness?.failed && (
                <Notice
                  tone="warning"
                  icon={WifiOff}
                  title={t("shopLanding.offlineTitle")}
                  action={{
                    label: t("shopLanding.refresh"),
                    onClick: freshness.onRefresh,
                    icon: RefreshCw,
                  }}
                >
                  {t("shopLanding.offlineText")}
                </Notice>
              )}
              <ul
                ref={gradeEquipe}
                data-com-descricao={
                  showServices || staff.some((member) => member.bio.trim()) || undefined
                }
                className="grade-equipe-profissionais grid grid-cols-2 gap-3"
              >
                {staff.map((member, indice) => {
                  const day = memberDay(member);
                  const bookable = member.offers_services;
                  const proximosDias = showToday && day !== "free";
                  const textoAgenda = t(
                    proximosDias ? "shopLanding.otherDays" : "shopLanding.bookCta",
                  );
                  const slug = member.booking_slug;
                  const chave = slug ?? member.name;
                  const temPerfil = Boolean(slug && !preview);
                  const servicos =
                    member.booking_slug && bookable
                      ? servicosDaEquipe.get(member.booking_slug)
                      : undefined;
                  const bio = member.bio.trim();
                  const descricao = fichaCompacta
                    ? bio || servicos
                    : fichaDetalhada && bio !== servicos
                      ? bio
                      : undefined;
                  const horarios = showToday && day === "free" && (
                    <SlotPills
                      member={member}
                      slug={shop.slug}
                      preview={preview}
                      signedIn={signedIn}
                      onStart={agendarAqui}
                      day={today.date || undefined}
                    />
                  );
                  const identidade = (
                    <>
                      <span
                        key={member.avatar_url}
                        className="foto-ficha-profissional"
                        onLoadCapture={prepararBordasDoRetrato}
                      >
                        <StaffPhoto
                          src={member.avatar_url}
                          loading={indice < 2 ? "eager" : "lazy"}
                          className="absolute inset-0 size-full"
                          fallback={
                            <span aria-hidden>
                              {member.name.trim().slice(0, 1).toLocaleUpperCase(intlLocale)}
                            </span>
                          }
                        />
                      </span>
                      <span className="nome-ficha-profissional">
                        <span className="min-w-0" title={member.name}>
                          {member.name}
                        </span>
                        {temPerfil && (
                          <ChevronRight
                            className="size-5 shrink-0 text-muted-foreground"
                            aria-hidden
                          />
                        )}
                      </span>
                    </>
                  );
                  return (
                    <li
                      key={chave}
                      className={cn(
                        "public-card cartao-profissional flex min-w-0 flex-col overflow-clip rounded-[var(--panel-radius)] border border-border",
                        bookable ? "transition-colors hover:border-foreground/40" : "border-dashed",
                      )}
                    >
                      <h3>
                        {agendarAqui && bookable && slug ? (
                          <button
                            type="button"
                            aria-label={t("shopLanding.selectStaff", { name: member.name })}
                            className="perfil-ficha-profissional"
                            onClick={(event) => agendarAqui({ barber: slug }, event.currentTarget)}
                          >
                            {identidade}
                          </button>
                        ) : slug && !preview ? (
                          <Link
                            to="/$barberSlug"
                            params={{ barberSlug: slug }}
                            aria-label={t("team.profile.aria", { name: member.name })}
                            className="perfil-ficha-profissional"
                          >
                            {identidade}
                          </Link>
                        ) : (
                          <span className="perfil-ficha-profissional">{identidade}</span>
                        )}
                      </h3>
                      <div className="dados-ficha-profissional">
                        <div className="texto-ficha-profissional">
                          {horarios ? (
                            <Popover
                              open={vagasAbertas === chave}
                              onOpenChange={(aberta) =>
                                setVagasAbertas((atual) =>
                                  aberta ? chave : atual === chave ? null : atual,
                                )
                              }
                            >
                              <PopoverTrigger asChild>
                                <button
                                  type="button"
                                  aria-label={t("shopLanding.slotsOf", { name: member.name })}
                                  className="relative inline-flex min-h-11 max-w-full items-center rounded-[var(--tag-radius)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                                >
                                  <MemberDayBadge state="free" className="pr-6" />
                                  <ChevronDown
                                    className="pointer-events-none absolute right-2 size-3"
                                    aria-hidden
                                  />
                                </button>
                              </PopoverTrigger>
                              <PopoverContent
                                align="start"
                                onCloseAutoFocus={(event) => {
                                  if (!selecionarPelaJanela.current) return;
                                  selecionarPelaJanela.current = false;
                                  event.preventDefault();
                                }}
                                aria-label={t("shopLanding.slotsOf", { name: member.name })}
                                className={cn(
                                  "shop-landing public-page max-h-[var(--radix-popover-content-available-height)] overflow-auto rounded-[var(--panel-radius)]",
                                  brandCornerClass(shop.corner_style),
                                )}
                                data-tema-loja={style["--brand-esquema"]}
                                style={style as CSSProperties}
                              >
                                {horarios}
                              </PopoverContent>
                            </Popover>
                          ) : (
                            (showToday || !bookable) && (
                              <MemberDayBadge state={showToday ? day : "noOnline"} />
                            )
                          )}
                          {fichaDetalhada && servicos && (
                            <div className="servicos-ficha-profissional space-y-1">
                              <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                                <ListChecks className="size-4 shrink-0" aria-hidden />
                                {t("shopLanding.servicesTitle")}
                              </h4>
                              <p className="descricao-ficha-profissional">{servicos}</p>
                            </div>
                          )}
                          {descricao && (
                            <DescricaoDaFicha
                              texto={descricao}
                              nome={member.name}
                              compacta={fichaCompacta}
                              cores={style}
                              cantos={shop.corner_style}
                            />
                          )}
                        </div>
                        {bookable && (
                          <div className="agenda-ficha-profissional">
                            <BookLink
                              slug={shop.slug}
                              preview={preview}
                              signedIn={signedIn}
                              onStart={agendarAqui}
                              barber={member.booking_slug}
                              ariaLabel={`${textoAgenda} · ${member.name}`}
                              className="shop-acao-profissional public-accent"
                            >
                              <CalendarDays className="size-4 shrink-0" aria-hidden />
                              <span title={textoAgenda}>{textoAgenda}</span>
                            </BookLink>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {showServices && (
            <section aria-labelledby="landing-services" hidden={agendaAberta} className="space-y-3">
              <h2 id="landing-services" tabIndex={-1} className="shop-section-title scroll-mt-6">
                <ListChecks className={`size-5 ${accentIconClass}`} aria-hidden />
                {t("shopLanding.servicesTitle")}
              </h2>
              <ul
                ref={gradeServicos}
                className={cn(
                  "grade-servicos grid gap-2",
                  wide &&
                    "tablet:grid-cols-2 tablet:gap-3 lg:grid-cols-1 lg:gap-2 pc:grid-cols-2 pc:gap-3",
                )}
              >
                {data.services.map((service, index) => {
                  const id = servicosAgendaveis.get(service);
                  return (
                    <ServiceRow
                      key={service.id ?? id ?? `${service.name}-${index}`}
                      service={service}
                      price={money(service.price_cents)}
                      onStart={
                        agendarAqui && id
                          ? (acionador) => agendarAqui({ service: id }, acionador)
                          : undefined
                      }
                    />
                  );
                })}
              </ul>
            </section>
          )}

          {hostDaLoja && aberturaAgenda && (
            <div className="min-w-0 lg:col-span-full" hidden={!agendaAberta}>
              <AgendamentoNaPagina
                voltarAVitrine={voltarAVitrine}
                revisaoEscolha={aberturaAgenda.versao}
                host={hostDaLoja}
                loja={shop.slug}
                lojaId={shop.id}
                equipe
                barber={aberturaAgenda.barber}
                service={aberturaAgenda.service}
                day={aberturaAgenda.day}
                time={aberturaAgenda.time}
              />
            </div>
          )}

          {hoursSection(false)}

          {showAbout && (
            <section aria-labelledby="landing-about" className="space-y-2">
              <h2 id="landing-about" className="shop-section-title">
                <Info className={`size-5 ${accentIconClass}`} aria-hidden />
                {t("shopLanding.about")}
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {landing.about}
              </p>
            </section>
          )}

          {!preview && (
            <footer className="space-y-2 border-t border-border pt-6 text-center text-xs text-muted-foreground">
              <p className="flex justify-center">{t("shopLanding.footer")}</p>
              <p className="flex justify-center gap-2">
                <Link
                  to="/privacidade"
                  className="inline-flex min-h-11 items-center px-2 font-semibold text-foreground underline underline-offset-4"
                >
                  {t("shopLanding.privacy")}
                </Link>
                <Link
                  to="/termos"
                  className="inline-flex min-h-11 items-center px-2 font-semibold text-foreground underline underline-offset-4"
                >
                  {t("shopLanding.terms")}
                </Link>
              </p>
            </footer>
          )}
        </main>

        {wide && (
          // Computador: painel lateral fixo com o horário e, quando o cartão "Hoje" sai da
          // tela, o botão de agendar (sem barra atravessando a tela).
          <aside className="hidden space-y-6 lg:sticky lg:top-6 lg:block">
            {!ctaVisible && !agendaAberta && (
              <div className="public-card space-y-2 rounded-[var(--panel-radius)] border border-border p-4">
                <p className="text-sm font-bold">{name}</p>
                <p>{statusBadge}</p>
                <BookLink
                  slug={shop.slug}
                  preview={preview}
                  signedIn={signedIn}
                  onStart={agendarAqui}
                  className="shop-cta w-full"
                >
                  <CalendarPlus aria-hidden />
                  {t("shopLanding.bookCta")}
                </BookLink>
              </div>
            )}
            {hoursSection(true)}
          </aside>
        )}
      </div>

      {!preview && !ctaVisible && !agendaAberta && (
        <div className="public-sticky-bar shop-booking-bar fixed z-20 lg:hidden">
          <div className="mx-auto max-w-3xl">
            <BookLink
              slug={shop.slug}
              preview={preview}
              signedIn={signedIn}
              onStart={agendarAqui}
              className="shop-cta w-full"
            >
              <CalendarPlus aria-hidden />
              {t("shopLanding.bookCta")}
            </BookLink>
          </div>
        </div>
      )}
    </div>
  );
}
