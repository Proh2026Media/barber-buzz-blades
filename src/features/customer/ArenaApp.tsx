import { PedidoEncaixe } from "@/features/inteligencia/Encaixes";
import { useOfertas } from "@/features/produtos/useOfertas";
import { Ofertas, MeusProdutos } from "@/features/produtos/Ofertas";
import { useAtualizacao } from "@/features/refresh/registro";
import { useGravarReserva } from "./booking/gravar-reserva";
import {
  garantirPrazo,
  assumirAntesDaGrade,
  consultarPrazo,
  esquecerPrazo,
  liberarPrazo,
  motivoPrazo,
} from "./booking/reserva-temporaria";
import { mesmoHorario, type Prazo } from "./booking/prazo";
import { Contagem, PrazoEncerrado } from "./booking/Contagem";
import { medir, comVisita, useSiteCliente } from "../site/visita";
import { Medicao } from "../site/medicao";
import { ServicosAgenda, DatasAgenda, FichaAgenda } from "./booking/AgendaVisual";
import { orientar } from "./booking/foco";
import { vagasDoAtalho } from "./booking/atalho";
import { Expediente } from "@/features/marketing/Expediente";
import { PainelEquipe } from "@/features/marketing/EquipeVitrine";
import { ProximoHorario } from "@/features/marketing/ProximoHorario";
import { horarioPreferido } from "@/features/marketing/horario-preferido";
import "@/features/marketing/vitrine-agenda.css";
import "@/features/marketing/painel-publico.css";
import "@/styles/agenda-cliente.css";
import { nomeDaMarca } from "@/lib/shop/nome-de-marca";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { lerIlustracoes } from "@/lib/shop/modelos-servico";
import { useRegrasAgenda, useVezAgenda } from "./booking/sugestoes";
import { AtivarChave } from "@/features/auth/AcessoRapido";
import { emDominioDeLoja } from "@/lib/auth/agendamento-rapido";
import { Abertura } from "@/components/Abertura";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import { WhatsAppHealthIndicator } from "@/features/platform/WhatsAppHealthIndicator";
import { PwaInstallBanner } from "@/components/pwa-install-banner";
import { voltarAoTopo } from "@/lib/rolagem";
import { WorkspaceFrame, WorkspaceHeading } from "@/components/visual/WorkspaceHeader";
import { SurveyCard } from "@/features/insights/SurveyCard";
import { friendlyAuthError } from "@/lib/auth/friendly-error";
import { t as tNow, useI18n, type MessageKey } from "@/lib/i18n";
import { useWaiting } from "@/features/waiting/useWaiting";
import { WaitingCards } from "@/features/waiting/WaitingUI";
import { mayOpenStarts, waitOpportunities } from "@/features/waiting/model";
import { demoStaffSlots } from "@/features/demo/slots";
import { demoBookingTerms, demoServiceTerms } from "@/features/demo/catalog";
import { showSportsTab, sportsMatches } from "./sports";
import { CancellationDialog } from "@/features/insights/CancellationDialog";
import { cancellationReasonLabel, type CancellationReason } from "@/features/insights/cancellation";
// Agendar e Reservas: passos, ticket da reserva, filtros e janelas.
import {
  BookingDone,
  BookingProfessionalCard,
  RepeatPicker,
  RescheduleFromTo,
  TimeGrid,
  type RepeatChoice,
} from "./booking/BookingParts";
import { AppointmentTicket, ReservationStatusBadge, type TicketData } from "./booking/ticket";
import { useGroupReservations, useShortSlot } from "./booking/format";
import { ReservationFilters, StopRepeatDialog } from "./booking/ReservationsParts";
import { useClosedWeekdays } from "./booking/useClosedWeekdays";
import {
  CardGrid,
  LoadingState as BookingLoading,
  SplitLayout,
  StatusBadge as BookingBadge,
} from "@/components/visual";
import {
  BellRing,
  CalendarCheck as CalendarCheckIcon,
  RefreshCw,
  Repeat2,
  RotateCcw,
  Star as StarIcon,
  Store as StoreIcon,
} from "lucide-react";
import { PointsHistory, type AppointmentContext } from "./PointsHistory";
import { CustomerRewards } from "@/features/loyalty/CustomerRewards";
import {
  FALLBACK_PROGRAM,
  parseLoyaltyProgram,
  type LoyaltyProgram,
} from "@/features/loyalty/program";
import { usePendingRedemptions } from "@/features/loyalty/usePendingRedemptions";
import { CustomerRhythm } from "./CustomerRhythm";
import { CustomerProfile } from "./CustomerProfile";
import { SportsBoard } from "./SportsBoard";
import { ProfileSetup } from "./ProfileSetup";
import { MemberCard } from "./MemberCard";
import { NextVisitCard } from "./NextVisitCard";
import { ClubInfoDialog } from "./ClubInfoDialog";
import { CustomerNotices, type SessionNotice } from "./CustomerNotices";
import { offersFor } from "./offers";
import { CustomerPageHeader } from "./CustomerPageHeader";
import { shortWhen } from "./when";
import {
  AttentionList,
  Countdown,
  CountBadge,
  Notice,
  type AttentionItem,
} from "@/components/visual";
import { readSeenCancellations, writeSeenCancellations } from "./seenCancellations";
import { SpinningLoader } from "./SpinningLoader";
import { toast } from "sonner";
import { TermsUpdateGate } from "@/features/legal/TermsUpdateGate";
import { PasswordChangeGate } from "@/features/auth/PasswordChangeGate";
import { CatalogViewToggle } from "@/features/shop/CatalogViewToggle";
import {
  readCatalogViewPreference,
  writeCatalogViewPreference,
  type CatalogViewMode,
} from "@/features/shop/catalog-view-model";
import { useScrollIndicators } from "@/lib/use-scroll-indicators";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTheme } from "@/lib/use-theme";
import { brandCornerClass, brandFontScopeClass, brandVariables } from "@/lib/shop/branding";
import { useShopFavicon } from "@/lib/shop/favicon";
import { FontesDaPagina } from "@/features/shop/FontesDaPagina";
import { BrandRootVariables } from "@/features/shop/BrandRootVariables";
import { EmptyState } from "@/components/ui/empty-state";
import { useState, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import {
  Bell,
  Calendar,
  CalendarClock,
  CalendarPlus,
  Check,
  Compass,
  Plus,
  Trophy,
  User,
  Timer,
  X,
  XCircle,
  Zap,
  ReceiptText,
  Scissors,
  ChevronRight,
  Clock3,
  SprayCan,
  Crown,
  Gem,
  Droplet,
  Flame,
  Wind,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { isPlatformApexHost } from "@/lib/shop/host";
import {
  getCustomerSessionProfile,
  getSessionProfile,
  type SessionProfile,
} from "@/lib/auth/session";
import type { AccessNotice } from "@/lib/auth/destination";
import { useAreaSwitch, useMyAreas, useRememberArea } from "@/features/account/useAreas";
import { CUSTOMER_META } from "@/features/shop/roles-model";
import { CustomerAccountMenu } from "./CustomerAccountMenu";
import { AskShopLink } from "./AskShopLink";
import { useDemo } from "@/features/demo/context";
import { useDevice } from "@/lib/device";
import { useDemoChrome } from "@/features/demo/chrome";
import { DemoAccountMenu, DemoRoleSelector } from "@/features/demo/DemoAccountMenu";
import {
  DEMO_REWARDS,
  demoLifetimePoints,
  DEMO_CUSTOMER_ID,
  type DemoState,
} from "@/features/demo/model";
import {
  filterReservations,
  type ReservationFilter,
  buildBookingDateKeys,
  formatShopDate as formatShopDateIn,
  formatSlotLabel as formatSlotLabelIn,
  shiftDateKey,
  shopDateKey,
  shopDateTime,
  shopDayRange,
  termsFor,
  validTimeZone,
  weekdayForDateKey,
  DEFAULT_SHOP_TIMEZONE,
  type ServiceTerms,
} from "@/lib/shop/appointments";
import { useAvailabilitySignal } from "@/lib/shop/availability-signal";

type CustomerAppointment = Tables<"appointments"> & {
  service: Pick<Tables<"services">, "name" | "duration_minutes" | "icon"> | null;
  staff: Pick<Tables<"staff">, "display_name"> | null;
  barbershop: Pick<Tables<"barbershops">, "name"> | null;
};

import { ShopJoinDialog } from "./ShopJoinDialog";

/**
 * Demonstração: horários livres de um profissional, com as regras da tela de Agendar
 * (atendimentos com preparo, bloqueios da loja e dele, vagas guardadas da lista de espera).
 * "Qualquer profissional" junta a grade de cada um, como `get_available_slots` com
 * `p_staff_id` nulo na loja real.
 */
/**
 * Lista curta (até 6): sem a troca grade/lista, que só ajuda com muitas opções; vale o jeito
 * padrão (serviços em lista, profissionais em grade). Simplificação de 16/10/2026.
 */
const SHORT_CHOICE_LIST = 6;

/**
 * Início: coluna única sem cartão de membro (clube desligado ou sem barbearia); com ele, duas
 * colunas a partir de 768 px (SplitLayout; larguras por faixa em src/styles/cliente.css) com o
 * cartão fixo à direita. No celular, o mesmo empilhado de sempre.
 */
function HomeLayout({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  if (!aside) return <div className="customer-home relative z-10">{children}</div>;
  return (
    <SplitLayout
      aside={aside}
      asideWidth="24rem"
      stickyTop="1rem"
      gap="1rem"
      className="customer-home relative z-10"
    >
      {children}
    </SplitLayout>
  );
}

/**
 * Meus agendamentos: o que pede ação e "Minha fila" antes da lista (celular e tablet) e na
 * coluna da direita a partir de 1024 px. Quando não há nada ali, a coluna some (CSS em
 * src/styles/cliente.css, pelo `:empty`).
 */
function ReservationsLayout({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <SplitLayout
      aside={aside}
      asideWidth="22rem"
      asideFirstOnPhone
      stickyTop="1rem"
      gap="1.25rem"
      className="customer-reservas-split"
      asideClassName="space-y-5"
    >
      <div className="space-y-5">{children}</div>
    </SplitLayout>
  );
}

/** Motivo da recusa (lib/auth/guards) → tom e frases do aviso. */
const REFUSAL_TONE: Record<AccessNotice, "info" | "pending" | "neutral"> = {
  "sem-acesso": "info",
  removido: "neutral",
  aguardando: "pending",
  "sem-plataforma": "info",
};

const REFUSAL_TEXT: Record<AccessNotice, { title: MessageKey; body: MessageKey }> = {
  "sem-acesso": { title: "access.noPanel.title", body: "access.noPanel.body" },
  removido: { title: "access.removed.title", body: "access.removed.body" },
  aguardando: { title: "access.pending.title", body: "access.pending.body" },
  "sem-plataforma": { title: "access.noPlatform.title", body: "access.noPlatform.body" },
};

function ArenaApp({
  headerActions,
  directBarberSlug,
  directShopSlug,
  promptJoin = false,
  initialTab,
  initialSlot,
  initialDay,
  initialStaffSlug,
  initialService,
  escolhaPublica,
  focusWhatsapp = false,
  focusGroup = false,
  focusReservationToken,
  accessNotice,
}: {
  headerActions?: ReactNode;
  /** Por que o painel (ou a plataforma) recusou a conta: o app explica no topo do Início. */
  accessNotice?: AccessNotice;
  /** Horário tocado na página pública (dia AAAA-MM-DD e HH:MM no fuso da loja): só pré-escolhe. */
  initialSlot?: { day: string; time: string };
  initialDay?: string;
  /** Profissional pré-selecionado pela vitrine da loja, com troca disponível. */
  initialStaffSlug?: string;
  initialService?: string;
  escolhaPublica?: { barber: string; turno: string };
  /** Conta aberta pelo link "Número errado?": leva ao cartão do WhatsApp. */
  focusWhatsapp?: boolean;
  focusGroup?: boolean;
  directBarberSlug?: string;
  directShopSlug?: string;
  /** Vindo do pós-login (?join=1); o diálogo também abre se o Host/?shop= apontar loja nova. */
  promptJoin?: boolean;
  initialTab?: string;
  focusReservationToken?: string;
} = {}) {
  useScrollIndicators();
  const demo = useDemo();
  const gravarReserva = useGravarReserva();
  // O estado da demonstração ganha objeto novo a cada tique do relógio; o catálogo
  // só pode recarregar quando a loja muda, senão desfaz a escolha do cliente.
  const demoRef = useRef(demo);
  demoRef.current = demo;
  const demoShopId = demo?.shop.id ?? null;
  const { t, intlLocale } = useI18n();
  const formatShopDate = (
    date: Date | string,
    timeZone: string,
    options: Intl.DateTimeFormatOptions,
  ) => formatShopDateIn(date, timeZone, options, intlLocale);
  const formatSlotLabel = (date: Date, timeZone?: string) =>
    formatSlotLabelIn(date, timeZone, intlLocale);
  const formatMoney = (cents: number) =>
    (cents / 100).toLocaleString(intlLocale, {
      style: "currency",
      currency: "BRL",
      currencyDisplay: "narrowSymbol",
    });
  const demoChrome = useDemoChrome();
  const [tabEscolhida, setTab] = useState(initialTab);
  const tab = tabEscolhida ?? "dashboard";
  const [focusToken] = useState(focusReservationToken);
  // Foco no WhatsApp só na primeira abertura da Conta pelo link (some ao trocar de aba).
  const [whatsappFocus, setWhatsappFocus] = useState(focusWhatsapp);
  const [groupFocus, setGroupFocus] = useState(focusGroup);
  useEffect(() => {
    if (tab !== "perfil") {
      setWhatsappFocus(false);
      setGroupFocus(false);
    }
  }, [tab]);
  // Cada aba abre no topo da área que rola neste aparelho.
  // Atalhos que rolam até uma reserva rodam depois (setTimeout) e continuam valendo.
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    voltarAoTopo(mainRef.current);
  }, [tab]);
  const [points, setPoints] = useState(0);
  const [lifetimePoints, setLifetimePoints] = useState(0);
  const [loyaltyProgram, setLoyaltyProgram] = useState<LoyaltyProgram>(FALLBACK_PROGRAM);
  const [pointsVersion, setPointsVersion] = useState(0);
  const { isDark: isDarkMode } = useTheme();
  const [showVipInfo, setShowVipInfo] = useState(false);
  const [serviceIdx, setServiceIdx] = useState(-1);
  const servicoInicialIndisponivel = useRef(false);
  // Horário do link que não dá para manter (dia que já passou ou fora do prazo de agendamento).
  const [pickedSlotLost, setPickedSlotLost] = useState<"past" | "far" | null>(null);
  const [staffIdx, setStaffIdx] = useState(-1);
  const [aceite, setAceite] = useState(escolhaPublica ?? null);
  const [semPreferencia, setAnyAvailable] = useState(false);
  const [favoriteStaffId, setFavoriteStaffId] = useState<string | null>(null);
  const [staffAssignmentMode, setStaffAssignmentMode] = useState<
    "client_pick" | "favorite_then_pick" | "random_available"
  >("client_pick");
  const [serviceView, setServiceView] = useState<CatalogViewMode>("list");
  const [staffView, setStaffView] = useState<CatalogViewMode>("grid");
  const [repeatEnabled, setRepeatEnabled] = useState(false);
  const [repeatKind, setRepeatKind] = useState<"weekday" | "interval_days">("weekday");
  const [repeatInterval, setRepeatInterval] = useState<7 | 15 | 21>(7);
  const [selectedSlotAt, setSelectedSlotAt] = useState<string | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [prazoAtual, definirPrazo] = useState<Prazo | null>(null);
  const retomada = useRef<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  // Passos do Agendar: a escolha que já vem pronta aparece como "Sugerido" até a pessoa tocar;
  // o passo escolhido recolhe numa linha-resumo com "Trocar".
  const [serviceChosen, setServiceChosen] = useState(false);
  const [staffChosen, setStaffChosen] = useState(false);
  /** "Agendar de novo": serviço/profissional do atendimento antigo que saiu do catálogo. */
  const [againMissing, setAgainMissing] = useState<{
    service?: string | null;
    staff?: string | null;
  } | null>(null);
  const [salvandoFavorito, setSalvandoFavorito] = useState(false);
  const [favoriteSaved, setFavoriteSaved] = useState<string | null>(null);
  const [bookingDone, setBookingDone] = useState<{
    ticket: TicketData;
    rescheduled: boolean;
    previous: string | null;
    repeatLabel: string | null;
  } | null>(null);
  // Falha sem resposta clara: a reserva pode ter sido gravada (confira antes de repetir).
  const [bookingUncertain, setBookingUncertain] = useState(false);
  const bookingLock = useRef(false);
  const [shopId, setShopId] = useState<string | null>(null);
  const siteCliente = useSiteCliente(shopId);
  const [customerName, setCustomerName] = useState("");
  // Conta conectada (para "Minhas áreas" e o selo "Cliente" de quem tem outro ambiente).
  const [account, setAccount] = useState<SessionProfile | null>(null);
  const [refusal, setRefusal] = useState<AccessNotice | undefined>(accessNotice);
  const outsideDemo = !demo && !demoChrome;
  const shopSwitch = useAreaSwitch();
  const contaNaPlataforma = !directShopSlug && !directBarberSlug && isPlatformApexHost();
  const myAreas = useMyAreas(outsideDemo && contaNaPlataforma ? account : null);
  useRememberArea(outsideDemo ? (account?.user.id ?? null) : null, "app");
  const dismissRefusal = () => {
    setRefusal(undefined);
    // Some do endereço também: recarregar não mostra o aviso de novo.
    const url = new URL(window.location.href);
    url.searchParams.delete("aviso");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  };
  const [shopName, setShopName] = useState("");
  /** Fuso da barbearia: define os horários oferecidos, independente do aparelho. */
  const [shopTimeZone, setShopTimeZone] = useState<string>(DEFAULT_SHOP_TIMEZONE);
  const [shopSettings, setShopSettings] = useState<
    Pick<
      Tables<"barbershop_settings">,
      | "tagline"
      | "display_name"
      | "logo_url"
      | "logo_background_color"
      | "font_family"
      | "custom_font_url"
      | "custom_font_name"
      | "custom_font_faces"
      | "font_scope"
      | "header_font_weight"
      | "header_font_style"
      | "brand_name_case"
      | "corner_style"
      | "floating_chrome"
      | "primary_color"
      | "accent_color"
      | "booking_instructions"
      | "booking_horizon_days"
      | "survey_program_enabled"
      | "sports_enabled"
    >
  >({
    display_name: null,
    logo_url: null,
    logo_background_color: null,
    font_family: "inter",
    custom_font_url: null,
    custom_font_name: null,
    custom_font_faces: [],
    font_scope: "header",
    header_font_weight: 700,
    header_font_style: "normal",
    brand_name_case: "original",
    corner_style: "soft",
    floating_chrome: false,
    primary_color: "#292925",
    accent_color: "#8A602F",
    tagline: "Club & Lounge",
    booking_instructions: "",
    booking_horizon_days: 14,
    survey_program_enabled: true,
    sports_enabled: false,
  });
  useShopFavicon(shopSettings.logo_url);
  const [userId, setUserId] = useState<string | null>(null);
  const [services, setServices] = useState<Tables<"services">[]>([]);
  const [midiaEquipe, setMidiaEquipe] = useState<
    Pick<Tables<"staff_services">, "staff_id" | "service_id" | "icon" | "midia_secoes">[]
  >([]);
  const [staff, setStaff] = useState<Tables<"staff">[]>([]);
  // A demonstração resolve o catálogo local pela mesma regra de get_booking_terms.
  const [loadedServiceTerms, setServiceTerms] = useState<ServiceTerms[] | null>(null);
  const serviceTerms = useMemo(
    () => (demo ? demoBookingTerms(demo) : loadedServiceTerms),
    [demo, loadedServiceTerms],
  );

  useEffect(() => {
    if (!shopId) return;
    setServiceView(readCatalogViewPreference(shopId, "services", "list"));
    setStaffView(readCatalogViewPreference(shopId, "staff", "grid"));
  }, [shopId]);

  function changeServiceView(value: CatalogViewMode) {
    setServiceView(value);
    writeCatalogViewPreference(shopId, "services", value);
  }

  function changeStaffView(value: CatalogViewMode) {
    setStaffView(value);
    writeCatalogViewPreference(shopId, "staff", value);
  }

  const [slots, setSlots] = useState<Date[]>([]);
  const [slotsFor, setSlotsFor] = useState("");
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [availabilityVersion, setAvailabilityVersion] = useState(0);
  const waiting = useWaiting(shopId);
  const waitingKey = waiting.waits.map((w) => `${w.id}:${w.has_interest}:${w.state}`).join("|");
  useEffect(() => {
    setAvailabilityVersion((v) => v + 1);
  }, [waitingKey]);
  useEffect(() => {
    if (!demoChrome?.openProfileRequest) return;
    setTab("perfil");
    demoChrome.clearOpenProfileRequest();
  }, [demoChrome, demoChrome?.openProfileRequest]);
  useEffect(() => {
    const changed = () => setAvailabilityVersion((v) => v + 1);
    const timer = window.setInterval(() => {
      if (!document.hidden) changed();
    }, 10000);
    window.addEventListener("waiting-changed", changed);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("waiting-changed", changed);
    };
  }, []);
  const [primeiraCargaPronta, setPrimeiraCargaPronta] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinOwnTeam, setJoinOwnTeam] = useState(false);
  const [joinShopName, setJoinShopName] = useState("");
  const [joinShopRef, setJoinShopRef] = useState<string | null>(null);
  // Falha ao entrar na barbearia do link: aparece dentro da janela, com "Tentar de novo".
  const [joinError, setJoinError] = useState<string | null>(null);
  // "Agora não" sem outra barbearia: Agendar mostra como entrar (em vez de "sem serviços").
  // Conta sem nenhuma barbearia de cliente (cadastro sem link): "Peça o link à sua barbearia".
  const [noShop, setNoShop] = useState(false);
  // A loja do endereço (?shop= ou subdomínio) não existe ou não está aberta: sem outra loja,
  // o pedido de link mostra "não encontramos" em vez de voltar vazio.
  const [directShopMissing, setDirectShopMissing] = useState(false);
  const [joinDeclined, setJoinDeclined] = useState<{ ref: string; name: string } | null>(null);
  // Barbearias em que o cliente entrou (Conta → Minhas barbearias).

  const [catalogRevision, setCatalogRevision] = useState(0);
  // Link de profissional que mudou para uma loja em que o cliente ainda não entrou:
  // o profissional do link não está neste catálogo, então a reserva segue o fluxo normal.
  const [directLinkBroken, setDirectLinkBroken] = useState(false);
  const directLinkActive = Boolean(directBarberSlug) && !directLinkBroken;
  const [linkedStaffId, setLinkedStaffId] = useState<string | null>(null);
  // Valor inicial provisório: o efeito abaixo realinha ao fuso da barbearia
  // assim que ela é carregada.
  const [selectedDay, setSelectedDay] = useState(() =>
    shopDateKey(demo?.now ?? new Date(), DEFAULT_SHOP_TIMEZONE),
  );
  const [appointments, setAppointments] = useState<CustomerAppointment[]>([]);
  // Cada loja é um ambiente separado: só as reservas da loja aberta aparecem aqui
  // (fuso, catálogo e remarcação são desta loja).
  // Sem loja aberta, nada aparece misturado: as reservas de outras lojas viram o aviso
  // "1 reserva na Loja B · Abrir" (OtherShopNotices).
  const shopAppointments = useMemo(
    () => (shopId ? appointments.filter((row) => row.barbershop_id === shopId) : []),
    [appointments, shopId],
  );
  const [reservationFilter, setReservationFilter] = useState<ReservationFilter>("upcoming");
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsRefreshing, setAppointmentsRefreshing] = useState(false);
  const chaveDosHorarios = demo
    ? `demo:${demo.shop.id}:${DEMO_CUSTOMER_ID}`
    : shopId && userId
      ? `${shopId}:${userId}`
      : null;
  const horariosCarregados = useRef<string | null>(null);
  const [appointmentsLoadedFor, setAppointmentsLoadedFor] = useState<string | null>(null);
  const [appointmentsError, setAppointmentsError] = useState<string | null>(null);
  const [appointmentsNotice, setAppointmentsNotice] = useState<string | null>(null);
  const [appointmentVersion, setAppointmentVersion] = useState(0);
  // Qual ação da vaga liberada está em andamento no Início: o "busy" da fila é um só, e o giro
  // precisa aparecer no botão tocado (Confirmar ou Desistir), não sempre no principal.
  const [waitRun, setWaitRun] = useState<{ id: string; action: "claim" | "leave" } | null>(null);
  const [appointmentBusy, setAppointmentBusy] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const profissionalFixo = directLinkActive && !rescheduleId;
  const [cancelTarget, setCancelTarget] = useState<CustomerAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState<CancellationReason | "">("");
  const [stopSeriesTarget, setStopSeriesTarget] = useState<string | null>(null);
  const [cancellationDetails, setCancellationDetails] = useState<
    Record<string, { reason: CancellationReason | null; source: "customer" | "shop" }>
  >({});
  // Reservas: reserva aberta pelo link do aviso (destaque) e data em foco em cada repetição.
  const [focusedReservation, setFocusedReservation] = useState<string | null>(null);
  // De onde veio o destaque: link de um aviso ou "Ver detalhes" do Início (muda o selo).
  const [focusedFrom, setFocusedFrom] = useState<"notice" | "home">("notice");
  const [focusMissing, setFocusMissing] = useState(false);
  const [seriesFocus, setSeriesFocus] = useState<Record<string, string>>({});
  // Pontos ganhos em cada atendimento concluído (pílula "+50 pts" no ticket de Anteriores).
  const [earnedByAppointment, setEarnedByAppointment] = useState<Record<string, number>>({});
  const [appointmentsUpdatedAt, setAppointmentsUpdatedAt] = useState<number | null>(null);
  const [noticeShowsCancelled, setNoticeShowsCancelled] = useState(false);

  useEffect(() => {
    if (demo) {
      setCancellationDetails(demo.cancellationReasons as typeof cancellationDetails);
      return;
    }
    if (!userId || !shopId) return;
    let cancelled = false;
    void supabase.rpc("get_my_shop_cancellations", { p_shop_id: shopId }).then(({ data }) => {
      if (cancelled || !Array.isArray(data)) return;
      const rows = data as {
        appointment_id: string;
        reason: CancellationReason | null;
        source: "customer" | "shop";
      }[];
      setCancellationDetails(
        Object.fromEntries(
          rows.map((row) => [row.appointment_id, { reason: row.reason, source: row.source }]),
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [demo, userId, shopId, appointmentVersion]);

  const regras = useRegrasAgenda(shopId, directBarberSlug ?? staff[staffIdx]?.booking_slug);
  const manual = Boolean(demo) || regras.data?.manual !== false;
  const anyAvailable = semPreferencia && !manual;
  const rodizio = useVezAgenda(
    shopId,
    services[serviceIdx]?.id,
    selectedDay,
    tab === "agenda" &&
      !demo &&
      !manual &&
      !directLinkActive &&
      !anyAvailable &&
      staffIdx < 0 &&
      !aceite,
  );
  const turno =
    !manual && !directLinkActive && !anyAvailable && !rescheduleId
      ? (aceite ??
        (staffIdx < 0 && rodizio.data
          ? { barber: rodizio.data.slug, turno: rodizio.data.turno }
          : null))
      : null;
  const favorito =
    favoriteStaffId &&
    (manual || staffAssignmentMode === "favorite_then_pick") &&
    !staffChosen &&
    !aceite
      ? staff.find((m) => m.id === favoriteStaffId)
      : null;
  const vinculado = profissionalFixo ? staff.find((m) => m.id === linkedStaffId) : null;
  const pickedStaff = anyAvailable
    ? null
    : (vinculado ??
      staff[staffIdx] ??
      favorito ??
      (turno ? staff.find((m) => m.booking_slug === turno.barber) : null) ??
      null);
  // Favorito e rodízio não escondem serviços antes da escolha explícita.
  const profissionalDoCatalogo = staffChosen || profissionalFixo || aceite ? pickedStaff : null;
  const catalogoPessoal = new Map(
    (demo ? demo.staffServices.filter((s) => s.active) : midiaEquipe)
      .filter((s) => s.staff_id === profissionalDoCatalogo?.id)
      .map((s) => [s.service_id, s]),
  );
  const servicosVisiveis = (
    profissionalDoCatalogo
      ? services.filter((s) => termsFor(serviceTerms, profissionalDoCatalogo.id, s))
      : services
  ).map((s) => {
    const propria = catalogoPessoal.get(s.id);
    const icon =
      lerIlustracoes(propria?.midia_secoes).agendamento ??
      lerIlustracoes(s.midia_secoes).agendamento ??
      (propria?.icon || s.icon);
    return icon === s.icon ? s : { ...s, icon };
  });
  const selectedService =
    servicosVisiveis.find((s) => s.id === services[serviceIdx]?.id) ??
    servicosVisiveis.find((s) => s.id === regras.data?.servico) ??
    null;
  const sugerirServico =
    !serviceChosen && selectedService != null && selectedService.id === regras.data?.servico;
  const sugerirEquipe = Boolean(turno && !favorito && pickedStaff?.booking_slug === turno.barber);
  const sportsTab = showSportsTab(shopSettings.sports_enabled, sportsMatches(Boolean(demo)));
  useEffect(() => {
    if (tab === "esportes" && !sportsTab) setTab("dashboard");
  }, [tab, sportsTab]);
  useEffect(() => {
    if (demo || !shopId) return;
    let cancelled = false;
    void supabase
      .from("barbershop_settings")
      .select("sports_enabled")
      .eq("barbershop_id", shopId)
      .single()
      .then(({ data, error }) => {
        if (!cancelled && !error && data)
          setShopSettings((current) => ({ ...current, sports_enabled: data.sports_enabled }));
      });
    return () => {
      cancelled = true;
    };
  }, [demo, shopId, availabilityVersion]);
  const pickedStaffTerms =
    pickedStaff && selectedService ? termsFor(serviceTerms, pickedStaff.id, selectedService) : null;
  const selectedStaff = pickedStaff && (!selectedService || pickedStaffTerms) ? pickedStaff : null;
  // Serviço com a duração e o preço do profissional escolhido.
  const bookingService =
    selectedService && pickedStaffTerms
      ? { ...selectedService, ...pickedStaffTerms }
      : selectedService;
  const staffChoices = staff
    .map((m, i) => ({ m, i }))
    .filter(({ m }) =>
      services.some(
        (s) =>
          (staffChosen || !serviceChosen || s.id === selectedService?.id) &&
          termsFor(serviceTerms, m.id, s),
      ),
    );
  const selectedServiceId = selectedService?.id;
  const selectedServiceDuration = bookingService?.duration_minutes;
  const selectedStaffId = anyAvailable ? null : selectedStaff?.id;
  const selectionKey = `${shopId}:${selectedServiceId}:${selectedStaffId ?? "any"}:${selectedDay}:${anyAvailable ? "1" : "0"}`;
  // Chaves de data no fuso da loja: evitam qualquer conversão pelo fuso do aparelho.
  const bookingDayKeys = buildBookingDateKeys(
    demo?.now ?? new Date(),
    shopSettings.booking_horizon_days,
    shopTimeZone,
  );
  /**
   * Alinha o dia selecionado ao fuso da barbearia assim que ela é carregada.
   * O estado inicial usa o fuso do aparelho porque a loja ainda não é conhecida;
   * sem este acerto um cliente em outro fuso cairia no dia errado.
   */
  const alignedShop = useRef<string | null>(null);
  useEffect(() => {
    const identity = demo ? "demo" : shopId ? `${shopId}:${shopTimeZone}` : null;
    if (!identity || alignedShop.current === identity) return;
    alignedShop.current = identity;
    setSelectedDay(shopDateKey(demo?.now ?? new Date(), shopTimeZone));
  }, [demo, shopId, shopTimeZone]);
  /**
   * Horário vindo da página pública: guarda o dia e a hora até que a grade da combinação escolhida
   * confirme a disponibilidade. Roda depois do acerto de fuso acima.
   */
  const initialSlotFor = useRef<string | null>(null);
  const initialSlotIso = useRef<string | null>(null);
  useEffect(() => {
    const identity = demo ? "demo" : shopId ? `${shopId}:${shopTimeZone}` : null;
    if (
      servicoInicialIndisponivel.current ||
      !(initialSlot || initialDay) ||
      !identity ||
      initialSlotFor.current === identity
    )
      return;
    initialSlotFor.current = identity;
    const keys = buildBookingDateKeys(
      demo?.now ?? new Date(),
      shopSettings.booking_horizon_days,
      shopTimeZone,
    );
    const day = initialSlot?.day ?? initialDay;
    if (!day) return;
    const inRange = keys.includes(day);
    if (!initialSlot) {
      if (inRange) setSelectedDay(day);
      return;
    }
    const at = shopDateTime(day, `${initialSlot.time}:00`, shopTimeZone);
    const now = demo?.now ?? new Date();
    // Link reaberto depois (dia ou hora que já passou) ou além do prazo: o horário não fica;
    // o passo "Dia e horário" avisa e mostra as opções.
    const lost = !inRange
      ? keys[0] && initialSlot.day < keys[0]
        ? "past"
        : "far"
      : at.getTime() <= now.getTime()
        ? "past"
        : null;
    if (lost) {
      setPickedSlotLost(lost);
      if (inRange) setSelectedDay(day);
      return;
    }
    const iso = at.toISOString();
    initialSlotIso.current = iso;
    setSelectedDay(day);
    setSelectedSlotAt(iso);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma vez por loja/fuso
  }, [demo, shopId, shopTimeZone]);
  // Virada do dia com o app aberto: o dia escolhido não pode ficar no passado.
  const firstBookingDay = bookingDayKeys[0];
  useEffect(() => {
    if (firstBookingDay && selectedDay < firstBookingDay) setSelectedDay(firstBookingDay);
  }, [firstBookingDay, selectedDay]);
  const availableSlots =
    slotsFor === selectionKey
      ? slots.filter((slot) => slot.getTime() > (demo?.now.getTime() ?? Date.now()))
      : [];
  useAtualizacao({
    contexto: JSON.stringify([tab, selectionKey, selectedSlotAt, rescheduleId]),
    ocupado: bookingBusy,
    agenda: true,
    edicao: Boolean(tab === "agenda" && selectedSlotAt && !bookingDone),
  });
  const selectedSlot = availableSlots.find((slot) => slot.toISOString() === selectedSlotAt) ?? null;

  useAvailabilitySignal(demo ? null : shopId, () => {
    setAvailabilityVersion((v) => v + 1);
    setAppointmentVersion((v) => v + 1);
  });
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        setAvailabilityVersion((v) => v + 1);
        setAppointmentVersion((v) => v + 1);
      }
    };
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    if (demo) {
      setPoints(demo.points);
      setLifetimePoints(demoLifetimePoints(demo));
      return;
    }
    if (!userId || !shopId) return;
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase
        .from("loyalty_accounts")
        .select("points, lifetime_points")
        .eq("user_id", userId)
        .eq("barbershop_id", shopId)
        .maybeSingle();
      if (cancelled || error) return;
      setPoints(data?.points ?? 0);
      setLifetimePoints(data?.lifetime_points ?? data?.points ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [demo, userId, shopId, tab, availabilityVersion, pointsVersion]);

  useEffect(() => {
    if (demo) {
      setLoyaltyProgram({
        ...FALLBACK_PROGRAM,
        enabled: demo.settings.loyalty_enabled !== false,
        rewards: DEMO_REWARDS,
      });
      return;
    }
    if (!shopId) return;
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase.rpc("get_shop_loyalty_program", {
        p_shop_id: shopId,
      });
      // Sem resposta, mantém a regra padrão visível em vez de esconder os pontos do cliente.
      if (!cancelled && !error) setLoyaltyProgram(parseLoyaltyProgram(data));
    })();
    return () => {
      cancelled = true;
    };
  }, [demo, shopId, tab, pointsVersion]);

  useEffect(() => {
    if (demo) {
      setAppointments(
        demo.appointments
          .filter((row) => row.customer_id === DEMO_CUSTOMER_ID)
          .map((row) => ({
            ...row,
            service: demo.services.find((service) => service.id === row.service_id) ?? null,
            staff: demo.staff.find((member) => member.id === row.staff_id) ?? null,
            barbershop: { name: demo.shop.name },
          }))
          .sort((a, b) => b.starts_at.localeCompare(a.starts_at)),
      );
      setAppointmentsLoading(false);
      setAppointmentsRefreshing(false);
      setAppointmentsLoadedFor(chaveDosHorarios);
      horariosCarregados.current = null;
      return;
    }
    if (!userId || !shopId || !chaveDosHorarios) return;
    let cancelled = false;
    const initialLoad = horariosCarregados.current !== chaveDosHorarios;
    if (initialLoad) {
      setAppointments([]);
      setAppointmentsLoadedFor(null);
    }
    setAppointmentsLoading(initialLoad);
    setAppointmentsRefreshing(true);
    setAppointmentsError(null);
    void (async () => {
      try {
        const { data, error } = await supabase
          .from("appointments")
          .select(
            "*, service:services(name, duration_minutes, icon), staff:staff(display_name), barbershop:barbershops(name)",
          )
          .eq("customer_id", userId)
          .eq("barbershop_id", shopId)
          .order("starts_at", { ascending: false });
        if (cancelled) return;
        if (error) setAppointmentsError(tNow("cust.appointmentsLoadError"));
        else {
          setAppointments(data ?? []);
          horariosCarregados.current = chaveDosHorarios;
          setAppointmentsUpdatedAt(Date.now());
        }
      } catch {
        if (!cancelled) setAppointmentsError(tNow("cust.appointmentsRefreshError"));
      } finally {
        if (!cancelled) {
          setAppointmentsLoading(false);
          setAppointmentsRefreshing(false);
          setAppointmentsLoadedFor(chaveDosHorarios);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [demo, userId, shopId, chaveDosHorarios, appointmentVersion]);

  useEffect(() => {
    const demo = demoShopId ? demoRef.current : null;
    if (demo) {
      setPrimeiraCargaPronta(true);
      setShopId(demo.shop.id);
      setCustomerName(demo.customerName);
      setShopName(demo.shop.name);
      setShopSettings(demo.settings);
      const demoMode = demo.settings.staff_assignment_mode;
      const mode =
        demoMode === "favorite_then_pick" || demoMode === "random_available"
          ? demoMode
          : "client_pick";
      setStaffAssignmentMode(mode);
      setAnyAvailable(false);
      setUserId(DEMO_CUSTOMER_ID);
      setServices(demo.services.filter((row) => row.active));
      setServiceTerms(demoBookingTerms(demo));
      const demoStaff = demo.staff.filter((row) => row.active);
      setStaff(demoStaff);
      setCatalogLoading(false);
      setCatalogError(null);
      setJoinOpen(false);
      const titular = demoStaff.find((m) => m.booking_slug === directBarberSlug);
      const predefinido = titular ?? demoStaff.find((m) => m.booking_slug === initialStaffSlug);
      const ativos = demo.services.filter((row) => row.active);
      const indice = ativos.findIndex((item) => item.id === initialService);
      setServiceIdx(indice);
      setServiceChosen(indice >= 0);
      setStaffIdx(predefinido ? demoStaff.indexOf(predefinido) : -1);
      setStaffChosen(Boolean(predefinido));
      setLinkedStaffId(titular?.id ?? null);
      return;
    }
    let cancelled = false;
    (async () => {
      setCatalogLoading(true);
      setCatalogError(null);
      setNoShop(false);
      setDirectShopMissing(false);
      setDirectLinkBroken(false);
      try {
        const profile = await (contaNaPlataforma
          ? getSessionProfile()
          : getCustomerSessionProfile());
        if (!cancelled) {
          setCustomerName(profile?.profile?.full_name?.trim() || "");
          setAccount(profile);
        }
        if (!profile?.user.id) {
          if (!cancelled) {
            setServices([]);
            setStaff([]);
            setCatalogError(tNow("cust.sessionInvalid"));
          }
          return;
        }

        let catalogShopId: string | null = null;
        let directStaffId: string | null = null;
        let pendingJoinRef: string | null = null;
        let pendingJoinName = "";

        // Contexto do link / Host tem prioridade sobre a “primeira” membership.
        if (directShopSlug) {
          const preview = await supabase.rpc("get_shop_join_preview", {
            p_shop_ref: directShopSlug,
          });
          if (preview.error) throw preview.error;
          const info = preview.data as {
            found?: boolean;
            shop_id?: string;
            shop_name?: string;
            shop_slug?: string;
            is_member?: boolean;
          } | null;

          if (info?.found && info.shop_id) {
            if (info.is_member) {
              catalogShopId = info.shop_id;
              if (!cancelled && info.shop_name) setShopName(info.shop_name);
            } else {
              const team = await supabase
                .from("shop_members")
                .select("id")
                .eq("barbershop_id", info.shop_id)
                .eq("user_id", profile.user.id)
                .eq("active", true)
                .limit(1);
              if (team.error) throw team.error;
              if (!cancelled) setJoinOwnTeam(Boolean(team.data?.length));
              pendingJoinRef = info.shop_slug || directShopSlug;
              pendingJoinName = info.shop_name || "";
            }
          } else if (directBarberSlug) {
            throw new Error(tNow("cust.shopLinkInvalid"));
          } else if (!cancelled) {
            setDirectShopMissing(true);
          }
        }

        if (pendingJoinRef) {
          if (!cancelled) {
            setJoinShopRef(pendingJoinRef);
            setJoinShopName(pendingJoinName);
            setJoinOpen(true);
          }
          // Se veio explicitamente com join=1 e não tem outra loja, não carrega catálogo errado.
          if (!catalogShopId) {
            if (!cancelled) {
              setUserId(profile.user.id);
              setShopId(null);
              setServices([]);
              setStaff([]);
              setCatalogError(null);
            }
            return;
          }
        } else if (!cancelled) {
          setJoinOpen(false);
          setJoinShopRef(null);
        }

        if (!catalogShopId) {
          // Sem nenhuma barbearia: estado vazio neutro ("Peça o link à sua barbearia"), sem erro.
          if (!cancelled) {
            setUserId(profile.user.id);
            setShopId(null);
            setServices([]);
            setStaff([]);
            setCatalogError(null);
            setNoShop(true);
          }
          return;
        }

        if (directBarberSlug && directShopSlug && !pendingJoinRef) {
          const resolved = await supabase.rpc("resolve_direct_booking_staff", {
            p_shop_slug: directShopSlug,
            p_staff_slug: directBarberSlug,
          });
          if (resolved.error) throw resolved.error;
          const target = resolved.data as {
            shop_id?: string;
            staff_id?: string;
            shop_name?: string;
            shop_slug?: string;
            via_redirect?: boolean;
          };
          if (!target.staff_id || target.shop_id !== catalogShopId) {
            throw new Error(tNow("cust.staffLinkUnavailable"));
          }
          const hasDestMembership = profile.memberships.some(
            (m) => m.barbershop_id === target.shop_id && m.role === "customer",
          );
          if (hasDestMembership || target.shop_id === catalogShopId) {
            catalogShopId = target.shop_id;
            directStaffId = target.staff_id;
            if (!cancelled && target.shop_name) setShopName(target.shop_name);
          } else if (target.via_redirect) {
            // Profissional mudou de loja e o cliente ainda não é dessa loja: oferece
            // entrar na loja de destino; até lá, o link não vale neste catálogo.
            directStaffId = null;
            if (!cancelled) {
              setDirectLinkBroken(true);
              setJoinShopRef(target.shop_slug || target.shop_id);
              setJoinShopName(target.shop_name || "");
              setJoinOpen(true);
            }
          } else {
            // Sem membership: força join no destino do link.
            if (!cancelled) {
              setJoinShopRef(directShopSlug);
              setJoinShopName(target.shop_name || "");
              setJoinOpen(true);
            }
          }
        }

        const [
          servicesResult,
          staffResult,
          loyaltyResult,
          settingsResult,
          shopResult,
          termsResult,
          ilustracoesResult,
        ] = await Promise.all([
          supabase
            .from("services")
            .select("*")
            .eq("barbershop_id", catalogShopId)
            .eq("active", true)
            .order("created_at", { ascending: true }),
          supabase
            .from("staff")
            .select("*")
            .eq("barbershop_id", catalogShopId)
            .eq("active", true)
            .order("created_at", { ascending: true }),
          supabase
            .from("loyalty_accounts")
            .select("points, lifetime_points")
            .eq("user_id", profile.user.id)
            .eq("barbershop_id", catalogShopId)
            .maybeSingle(),
          supabase
            .from("barbershop_settings")
            .select(
              "display_name, logo_url, logo_background_color, font_family, custom_font_url, custom_font_name, custom_font_faces, font_scope, header_font_weight, header_font_style, brand_name_case, corner_style, floating_chrome, primary_color, accent_color, tagline, booking_instructions, booking_horizon_days, survey_program_enabled, sports_enabled, staff_assignment_mode",
            )
            .eq("barbershop_id", catalogShopId)
            .single(),
          supabase.from("barbershops").select("timezone").eq("id", catalogShopId).maybeSingle(),
          supabase.rpc("get_booking_terms", { p_shop_id: catalogShopId }),
          supabase
            .from("staff_services")
            .select(
              "staff_id,service_id,icon,midia_secoes,display_name,duration_minutes,price_cents",
            )
            .eq("barbershop_id", catalogShopId)
            .eq("active", true),
        ]);
        if (servicesResult.error) throw servicesResult.error;
        if (staffResult.error) throw staffResult.error;
        // Pontos são secundários: se a carteira falhar, o catálogo ainda carrega.
        if (loyaltyResult.error) {
          console.warn("[catalog] loyalty_accounts", loyaltyResult.error.message);
        }
        let shopSettingsData = settingsResult.data;
        if (settingsResult.error) {
          // PGRST116 = 0 rows with .single(); loja sem settings não deve derrubar o catálogo.
          if (settingsResult.error.code === "PGRST116") {
            shopSettingsData = null;
          } else if (settingsResult.error.code !== "42703") {
            throw settingsResult.error;
          } else {
            const legacySettings = await supabase
              .from("barbershop_settings")
              .select(
                "display_name, logo_url, logo_background_color, font_family, custom_font_url, custom_font_name, custom_font_faces, font_scope, header_font_weight, header_font_style, corner_style, primary_color, accent_color, tagline, booking_instructions, booking_horizon_days, survey_program_enabled, sports_enabled",
              )
              .eq("barbershop_id", catalogShopId)
              .maybeSingle();
            if (legacySettings.error) throw legacySettings.error;
            shopSettingsData = legacySettings.data
              ? {
                  ...legacySettings.data,
                  brand_name_case: "original",
                  floating_chrome: false,
                  staff_assignment_mode: "client_pick",
                }
              : null;
          }
        }
        if (shopResult.error) throw shopResult.error;
        if (termsResult.error) {
          console.warn("[catalog] get_booking_terms", termsResult.error.message);
          // Sem as regras do catálogo, a seleção fica vazia até a consulta ser refeita.
          if (!cancelled) setCatalogError(tNow("cust.catalogLoadError"));
        }
        const terms: ServiceTerms[] | null = termsResult.error ? null : (termsResult.data ?? []);
        let availableServices = servicesResult.data ?? [];
        if (directStaffId) {
          if (ilustracoesResult.error) throw ilustracoesResult.error;
          const overrides = new Map(
            (ilustracoesResult.data ?? [])
              .filter((row) => row.staff_id === directStaffId)
              .map((row) => [row.service_id, row]),
          );
          availableServices = availableServices
            .filter((service) =>
              terms ? termsFor(terms, directStaffId!, service) : overrides.has(service.id),
            )
            .map((service) => {
              const own = overrides.get(service.id);
              return {
                ...service,
                name: own?.display_name || service.name,
                duration_minutes: own?.duration_minutes ?? service.duration_minutes,
                price_cents: own?.price_cents ?? service.price_cents,
                icon: own?.icon || service.icon,
              };
            });
        }
        if (!cancelled) {
          // Fuso junto com a loja: o alinhamento do dia não pode rodar com o fuso padrão.
          setShopTimeZone(validTimeZone(shopResult.data?.timezone));
          setShopId(catalogShopId);
          // A próxima abertura sem link volta para esta loja (por conta, neste aparelho).

          setUserId(profile.user.id);
          setServices(availableServices);
          setServiceTerms(terms ?? []);
          setMidiaEquipe(ilustracoesResult.data ?? []);
          const availableStaff = staffResult.data ?? [];
          setStaff(availableStaff);
          setPoints(loyaltyResult.error ? 0 : (loyaltyResult.data?.points ?? 0));
          setLifetimePoints(
            loyaltyResult.error
              ? 0
              : (loyaltyResult.data?.lifetime_points ?? loyaltyResult.data?.points ?? 0),
          );
          if (shopSettingsData) setShopSettings(shopSettingsData);
          const modeRaw = (shopSettingsData as { staff_assignment_mode?: string } | null)
            ?.staff_assignment_mode;
          const mode =
            modeRaw === "favorite_then_pick" || modeRaw === "random_available"
              ? modeRaw
              : "client_pick";
          setStaffAssignmentMode(mode);

          let favoriteId: string | null = null;
          if (!demo && profile.user.id) {
            const pref = await (
              supabase as unknown as {
                from: (t: string) => {
                  select: (c: string) => {
                    eq: (
                      a: string,
                      b: string,
                    ) => {
                      eq: (
                        a: string,
                        b: string,
                      ) => {
                        maybeSingle: () => Promise<{
                          data: { favorite_staff_id: string | null } | null;
                        }>;
                      };
                    };
                  };
                };
              }
            )
              .from("customer_shop_preferences")
              .select("favorite_staff_id")
              .eq("user_id", profile.user.id)
              .eq("barbershop_id", catalogShopId)
              .maybeSingle();
            // Uma recarga mais nova pode ter começado durante a consulta.
            if (cancelled) return;
            favoriteId = pref.data?.favorite_staff_id ?? null;
            setFavoriteStaffId(favoriteId);
          }

          const predefinido = directStaffId
            ? availableStaff.find((row) => row.id === directStaffId)
            : availableStaff.find(
                (row) => row.booking_slug && row.booking_slug === initialStaffSlug,
              );
          if (directStaffId && !predefinido) throw new Error(tNow("cust.staffLinkUnavailable"));
          setLinkedStaffId(directStaffId);
          setAnyAvailable(false);
          setStaffIdx(predefinido ? availableStaff.indexOf(predefinido) : -1);
          setStaffChosen(Boolean(predefinido));
          const alvo = predefinido?.id;
          const indice = initialService
            ? availableServices.findIndex(
                (s) => s.id === initialService && (!alvo || termsFor(terms, alvo, s)),
              )
            : -1;
          setServiceIdx(indice);
          setServiceChosen(indice >= 0);
          servicoInicialIndisponivel.current = Boolean(initialService && indice < 0);
          if (servicoInicialIndisponivel.current) {
            initialSlotIso.current = null;
            setSelectedSlotAt(null);
            setBookingError(tNow("booking.againServiceGoneAny"));
          }
        }
      } catch (err) {
        if (!cancelled) {
          setCatalogError(friendlyAuthError(err, tNow("cust.catalogLoadError")));
        }
      } finally {
        if (!cancelled) {
          setPrimeiraCargaPronta(true);
          setCatalogLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    demoShopId,
    directBarberSlug,
    directShopSlug,
    initialStaffSlug,
    initialService,
    promptJoin,
    catalogRevision,
    contaNaPlataforma,
  ]);

  async function confirmShopJoin() {
    if (!joinShopRef) return;
    setJoinBusy(true);
    setJoinError(null);
    try {
      const { error } = await supabase.rpc("join_shop_as_customer", {
        p_shop_ref: joinShopRef,
      });
      if (error) throw error;
      setJoinOpen(false);
      setJoinShopRef(null);
      setJoinDeclined(null);
      toast.success(t("conta.join.done", { shop: joinShopName || t("cust.thisShop") }));
      // Limpa ?join= da URL sem perder shop/barber.
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("join");
        if (joinShopRef && !url.searchParams.get("shop")) {
          url.searchParams.set("shop", joinShopRef);
        }
        window.history.replaceState({}, "", url.pathname + url.search);
      } catch {
        /* ignore */
      }
      setCatalogRevision((v) => v + 1);
    } catch (err) {
      // A janela continua aberta, com o motivo e "Tentar de novo".
      setJoinError(friendlyAuthError(err, t("cust.joinError")));
    } finally {
      setJoinBusy(false);
    }
  }

  function dismissShopJoin() {
    setJoinOpen(false);
    setJoinError(null);
    if (joinShopRef) setJoinDeclined({ ref: joinShopRef, name: joinShopName });
    setJoinShopRef(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("join");
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch {
      /* ignore */
    }
    // Se não havia outra membership, o catálogo já mostrou o aviso.
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setSlotsError(null);
      if (!selectedServiceId || !selectedServiceDuration || (!selectedStaffId && !anyAvailable)) {
        setSlotsLoading(false);
        return;
      }
      setSlotsLoading(true);
      try {
        if (demo) {
          // "Qualquer profissional": a união das grades da equipe, como na loja real.
          const staffIds = anyAvailable ? staff.map((row) => row.id) : [selectedStaffId!];
          const union = new Map<string, Date>();
          for (const id of staffIds) {
            for (const slot of demoStaffSlots(
              demo,
              id,
              selectedDay,
              selectedServiceId,
              shopTimeZone,
            )) {
              union.set(slot.toISOString(), slot);
            }
          }
          setSlots([...union.values()].sort((a, b) => a.getTime() - b.getTime()));
          setSlotsFor(selectionKey);
          return;
        }
        // A reserva do visitante permanece invisível para todos até a vinculação à conta.
        const prazoAnterior = shopId ? consultarPrazo(shopId) : null;
        if (
          shopId &&
          userId &&
          selectedSlotAt &&
          prazoAnterior &&
          prazoAnterior.inicio === selectedSlotAt &&
          prazoAnterior.servico === selectedServiceId &&
          retomada.current !== prazoAnterior.id
        ) {
          try {
            const retomado = await assumirAntesDaGrade(shopId, selectedSlotAt, selectedServiceId);
            if (cancelled) return;
            if (retomado) {
              retomada.current = retomado.id;
              definirPrazo(retomado);
            }
          } catch (e) {
            if (cancelled) return;
            const motivo = motivoPrazo(e);
            setBookingError(motivo === "prazo.fim" ? motivo : tNow(motivo));
            setSelectedSlotAt(null);
          }
        }
        // Fonte única: a mesma função do banco que a página pública e a escolha de profissional usam.
        const { data, error } = await supabase.rpc("get_available_slots", {
          p_shop_id: shopId!,
          p_service_id: selectedServiceId,
          p_date: selectedDay,
          p_staff_id: anyAvailable ? null : selectedStaffId!,
        });
        if (error) throw error;
        if (!cancelled) {
          const union = new Map<string, Date>();
          for (const row of data ?? []) {
            const slot = new Date(row.starts_at);
            union.set(slot.toISOString(), slot);
          }
          setSlots([...union.values()].sort((a, b) => a.getTime() - b.getTime()));
          setSlotsFor(selectionKey);
        }
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : "";
          if (/not authorized|42501|permission|forbidden|403/i.test(message)) {
            setSlotsError(tNow("booking.errorShopUnavailable"));
          } else {
            setSlotsError(tNow("booking.errorTimes"));
          }
        }
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    selectedServiceDuration,
    selectedServiceId,
    selectedStaffId,
    anyAvailable,
    staff,
    selectionKey,
    selectedSlotAt,
    userId,
    availabilityVersion,
    demo,
    selectedDay,
    shopId,
    shopTimeZone,
  ]);

  function recordUsage(event: string) {
    if (demo || !shopId) return;
    void supabase.rpc("record_customer_usage", {
      p_id: crypto.randomUUID(),
      p_shop_id: shopId,
      p_event: event,
    });
  }

  const confirmBooking = async () => {
    if (
      bookingLock.current ||
      !revisaoPronta ||
      slotsLoading ||
      !shopId ||
      !userId ||
      !bookingService ||
      !selectedSlot
    )
      return;
    if (!anyAvailable && !selectedStaff) return;
    if (!demo && (!prazoValido || prazoValido.limite <= Date.now())) {
      encerrarPrazo(true);
      return;
    }
    if (selectedSlot.getTime() <= (demo?.now.getTime() ?? Date.now())) {
      setBookingError(t("booking.errorPast"));
      setAvailabilityVersion((v) => v + 1);
      return;
    }
    if (aceite && !rescheduleId && !sugerirEquipe) {
      setBookingError(t("rodizio.mudou"));
      setAceite(null);
      setSelectedSlotAt(null);
      setStaffIdx(-1);
      setStaffChosen(false);
      orientar("va-equipe");
      return;
    }
    if (!rescheduleId) medir(shopId, "confirmar");
    recordUsage("booking_started");
    bookingLock.current = true;
    setBookingBusy(true);
    setBookingError(null);
    setBookingUncertain(false);
    let endsAt = new Date(selectedSlot.getTime() + bookingService.duration_minutes * 60_000);
    let bookedPrice = bookingService.price_cents;
    let staffId = selectedStaff?.id ?? null;
    let staffName = selectedStaff?.display_name ?? t("booking.staffFallback");
    const previousRow = rescheduleId
      ? (shopAppointments.find((row) => row.id === rescheduleId) ?? null)
      : null;
    /** Mostra o ticket do sucesso e registra o aviso da sessão (a reserva já está gravada). */
    const finishBooking = (repeatApplied: boolean) => {
      if (prazoValido) {
        esquecerPrazo(prazoValido);
        definirPrazo(null);
      }
      const dateLabel = formatShopDate(selectedSlot, shopTimeZone, {
        day: "2-digit",
        month: "2-digit",
      });
      // Só anuncia a repetição quando uma série foi de fato criada.
      const repeatNote = repeatApplied
        ? repeatKind === "weekday"
          ? ` ${t("booking.repeatWeekdayNote")}`
          : ` ${t("booking.repeatIntervalNote", { days: repeatInterval })}`
        : "";
      const summary = `${rescheduleId ? t("booking.rescheduledPrefix") : ""}${t(
        "booking.describe",
        {
          service: bookingService.name,
          staff: staffName,
          date: dateLabel,
          time: formatSlotLabel(selectedSlot, shopTimeZone),
        },
      )}.${repeatNote}`;
      const previous = previousRow ? shortSlot(previousRow.starts_at, shopTimeZone) : null;
      setBookingDone({
        ticket: {
          startsAt: selectedSlot.toISOString(),
          endsAt: endsAt.toISOString(),
          serviceName: bookingService.name,
          serviceIcon: bookingService.icon,
          staffName,
          staffId,
          staffPhoto: staff.find((row) => row.id === staffId)?.avatar_url,
          // Remarcação com o mesmo serviço e profissional mantém o preço já reservado.
          priceCents:
            previousRow &&
            previousRow.service_id === bookingService.id &&
            previousRow.staff_id === staffId &&
            typeof previousRow.booked_price_cents === "number"
              ? previousRow.booked_price_cents
              : bookedPrice,
        },
        rescheduled: Boolean(rescheduleId),
        previous: previous ? `${previous.day} · ${previous.time}` : null,
        repeatLabel: repeatApplied
          ? repeatKind === "weekday"
            ? t("booking.repeatCreatedWeekly")
            : t("booking.repeatCreatedDays", { days: repeatInterval })
          : null,
      });
      setRepeatEnabled(false);
      setRescheduleId(null);
      setSlotsFor("");
      setSelectedSlotAt(null);
      setAvailabilityVersion((v) => v + 1);
      setAppointmentVersion((v) => v + 1);
      setNotifications((n) => [
        {
          id: Date.now(),
          title: rescheduleId ? t("booking.rescheduled") : t("booking.reserved"),
          text: summary,
          at: (demo?.now ?? new Date()).getTime(),
          read: false,
        },
        ...n,
      ]);
    };
    try {
      if (anyAvailable && demo) {
        // Demonstração: o primeiro da equipe livre nesse horário (o favorito antes), pela mesma
        // grade da tela. Na loja real quem escolhe é `pick_available_staff`.
        const prefer = staffAssignmentMode === "favorite_then_pick" ? favoriteStaffId : null;
        const order = [...staff].sort((a, b) => Number(b.id === prefer) - Number(a.id === prefer));
        const iso = selectedSlot.toISOString();
        const free = order.find((row) =>
          demoStaffSlots(demo, row.id, selectedDay, bookingService.id, shopTimeZone).some(
            (slot) => slot.toISOString() === iso,
          ),
        );
        if (!free) throw new Error(t("cust.noStaffAtTime"));
        staffId = free.id;
        staffName = free.display_name;
      }
      if (anyAvailable && !demo) {
        // Conserva o profissional alocado pela consulta de disponibilidade ao iniciar o prazo.
        const picked = prazoValido?.profissional;
        if (!picked) {
          throw new Error(t("cust.noStaffAtTime"));
        }
        staffId = picked;
        const termos = termsFor(serviceTerms, picked, bookingService);
        if (termos) {
          endsAt = new Date(selectedSlot.getTime() + termos.duration_minutes * 60000);
          bookedPrice = termos.price_cents;
        }
        staffName =
          staff.find((row) => row.id === staffId)?.display_name ?? t("booking.anyStaffFallback");
      }
      if (!staffId) throw new Error(t("cust.pickStaff"));
      if (demo) {
        const terms = demoServiceTerms(demo, staffId, bookingService.id);
        if (!terms) throw new Error(t("cust.noStaffAtTime"));
        endsAt = new Date(selectedSlot.getTime() + terms.duration_minutes * 60_000);
        bookedPrice = terms.price_cents;
      }

      const booking = {
        barbershop_id: shopId,
        customer_id: userId,
        service_id: bookingService.id,
        staff_id: staffId,
        starts_at: selectedSlot.toISOString(),
        ends_at: endsAt.toISOString(),
        status: "confirmed" as const,
        booked_price_cents: bookedPrice,
      };
      let repeatApplied = false;
      if (demo) {
        if (rescheduleId) {
          demo.dispatch({
            type: "reschedule",
            id: rescheduleId,
            starts_at: booking.starts_at,
            ends_at: booking.ends_at,
            service_id: booking.service_id,
            staff_id: booking.staff_id,
          });
        } else {
          // Demonstração: mantém o aviso de recorrência como antes.
          repeatApplied = repeatEnabled && !directLinkActive;
          demo.dispatch({
            type: "book",
            appointment: {
              ...booking,
              id: crypto.randomUUID(),
              public_token: crypto.randomUUID().replace(/-/g, "").slice(0, 32),
              series_id: null,
              created_at: demo.now.toISOString(),
              updated_at: demo.now.toISOString(),
            },
          });
        }
      } else if (rescheduleId) {
        const { error } = await comVisita(
          supabase.rpc("reschedule_own_appointment", {
            p_appointment_id: rescheduleId,
            p_service_id: booking.service_id,
            p_staff_id: booking.staff_id,
            p_starts_at: booking.starts_at,
            p_ends_at: booking.ends_at,
          }),
          shopId,
          prazoValido?.id,
        );
        if (error) throw error;
      } else if (sugerirEquipe && turno) {
        await gravarReserva(
          booking,
          prazoValido?.id,
          {
            tipo: "rodizio",
            turno: turno.turno,
            direto: Boolean(escolhaPublica),
            serie: !escolhaPublica && repeatEnabled ? repeatKind : undefined,
            intervalo: repeatKind === "interval_days" ? repeatInterval : undefined,
          },
          produtos.itens,
        );
        repeatApplied = !escolhaPublica && repeatEnabled;
        setAceite(null);
        setStaffIdx(-1);
        setStaffChosen(false);
        void rodizio.refetch();
      } else if (directLinkActive && directBarberSlug && directShopSlug) {
        await gravarReserva(
          booking,
          prazoValido?.id,
          {
            tipo: "direto",
            loja: directShopSlug,
            profissional: directBarberSlug,
          },
          produtos.itens,
        );
      } else if (repeatEnabled) {
        repeatApplied = true;
        await gravarReserva(
          booking,
          prazoValido?.id,
          {
            tipo: "serie",
            serie: repeatKind,
            intervalo: repeatKind === "interval_days" ? repeatInterval : undefined,
          },
          produtos.itens,
        );
      } else {
        await gravarReserva(booking, prazoValido?.id, { tipo: "equipe" }, produtos.itens);
      }
      produtos.limpar();
      recordUsage("booking_succeeded");
      finishBooking(repeatApplied);
    } catch (err) {
      recordUsage("booking_failed");
      const code = err && typeof err === "object" && "code" in err ? err.code : null;
      const message = err && typeof err === "object" && "message" in err ? String(err.message) : "";
      if (!rescheduleId) medir(shopId, code === "23P01" || code === "22023" ? "perdido" : "erro");
      if (message.includes("PRODUTO_INDISPONIVEL")) {
        produtos.limpar();
        setBookingError(t("prod.revisar"));
        return;
      }
      if (message.includes("PRAZO_ENCERRADO")) {
        encerrarPrazo(true);
        return;
      }
      if (message.includes("AGENDA_RODADA_ATUALIZADA")) {
        setSelectedSlotAt(null);
        setAceite(null);
        setStaffIdx(-1);
        setStaffChosen(false);
        orientar("va-equipe");
        setBookingError(t("rodizio.mudou"));
        void regras.refetch();
        void rodizio.refetch();
        return;
      }
      // Erro da própria tela (sem profissional livre etc.): a frase já diz o que fazer.
      if (err instanceof Error && !code) {
        setBookingError(err.message || t("booking.errorGeneric"));
        setAvailabilityVersion((v) => v + 1);
        return;
      }
      // Resultado incerto (conexão caiu, ou o horário "acabou de ser reservado" por nós mesmos
      // numa segunda tentativa): confere se a reserva já existe antes de dizer que falhou.
      if (!demo && code !== "22023" && staffId) {
        try {
          const { data: own } = await supabase
            .from("appointments")
            .select("id")
            .eq("customer_id", userId)
            .eq("staff_id", staffId)
            .eq("starts_at", selectedSlot.toISOString())
            .in("status", ["pending", "confirmed"])
            .limit(1);
          if (own?.length) {
            finishBooking(false);
            return;
          }
        } catch {
          /* Sem resposta: segue para o aviso de resultado incerto. */
        }
      }
      if (code === "23P01") setBookingError(t("booking.errorTaken"));
      else if (code === "22023")
        setBookingError(
          /passou/i.test(message)
            ? t("booking.errorPast")
            : /antecedência/i.test(message)
              ? t("booking.errorLeadTime")
              : t("booking.errorUnavailable"),
        );
      else setBookingUncertain(true);
      setAvailabilityVersion((v) => v + 1);
    } finally {
      bookingLock.current = false;
      setBookingBusy(false);
    }
  };

  const describeAppointment = (row: CustomerAppointment) =>
    t("booking.describe", {
      service: row.service?.name ?? t("booking.serviceFallback"),
      staff: row.staff?.display_name ?? t("booking.staffFallback"),
      date: formatShopDate(row.starts_at, shopTimeZone, {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
      }),
      time: formatSlotLabel(new Date(row.starts_at), shopTimeZone),
    });

  const cancelAppointment = async () => {
    const row = cancelTarget;
    if (!row) return;
    setAppointmentBusy(row.id);
    setAppointmentsError(null);
    setAppointmentsNotice(null);
    try {
      if (demo)
        demo.dispatch({
          type: "cancel",
          id: row.id,
          reason: cancelReason || null,
          source: "customer",
        });
      else {
        const { error } = await supabase.rpc("cancel_appointment", {
          p_id: row.id,
          p_reason: cancelReason || null,
        });
        if (error) throw error;
      }
      setAppointmentVersion((v) => v + 1);
      setAvailabilityVersion((v) => v + 1);
      setCancelTarget(null);
      setCancelReason("");
      const when = shortSlot(row.starts_at, shopTimeZone);
      const cancelledText = t("bookings.cancelledNotice", {
        summary: `${when.day} · ${when.time}`,
      });
      setAppointmentsNotice(cancelledText);
      setNoticeShowsCancelled(true);
      // Fora de Reservas (ex.: item de atenção do Início) o aviso da lista não aparece:
      // confirma com o aviso rápido, com ícone e cor de sucesso.
      if (tab !== "reservas") toast.success(cancelledText);
    } catch {
      setAppointmentsError(t("bookings.cancelError"));
    } finally {
      setAppointmentBusy(null);
    }
  };

  /** Para a repetição. Lança erro para a janela mostrar a falha dentro dela. */
  const stopSeries = async (seriesId: string) => {
    setAppointmentBusy(seriesId);
    setAppointmentsError(null);
    setAppointmentsNotice(null);
    setNoticeShowsCancelled(false);
    try {
      // Na demonstração não há repetição gravada: a janela mostra o aviso.
      if (demo) throw new Error(t("bookings.repeatDemo"));
      const { error } = await supabase.rpc("stop_booking_series", { p_series_id: seriesId });
      if (error) throw error;
      setAppointmentVersion((v) => v + 1);
      setAvailabilityVersion((v) => v + 1);
      setStopSeriesTarget(null);
      setAppointmentsNotice(t("bookings.repeatStopped"));
    } finally {
      setAppointmentBusy(null);
    }
  };

  /** Abre Reservas no filtro certo, rola até a reserva e a destaca por alguns segundos. */
  const revealReservation = (match: CustomerAppointment, from: "notice" | "home" = "notice") => {
    setTab("reservas");
    setFocusedFrom(from);
    const upcoming =
      filterReservations([match], "upcoming", demo?.now.getTime() ?? Date.now()).length > 0;
    setReservationFilter(upcoming ? "upcoming" : "history");
    if (match.series_id) {
      const seriesId = match.series_id;
      setSeriesFocus((current) => ({ ...current, [seriesId]: match.id }));
    }
    setFocusedReservation(match.id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      const card = document.getElementById(`reserva-${match.id}`);
      card?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      card?.focus({ preventScroll: true });
    }, 300);
    window.setTimeout(
      () => setFocusedReservation((current) => (current === match.id ? null : current)),
      8000,
    );
  };

  // Link de um aviso (?reserva=): abre a reserva no filtro certo, rola até ela e a destaca.
  const focusHandled = useRef(false);
  useEffect(() => {
    if (!focusToken || focusHandled.current) return;
    // Espera a loja abrir também: sem ela, toda reserva pareceria de outra loja.
    if (!appointmentsLoadedFor || appointmentsLoading || catalogLoading) return;
    focusHandled.current = true;
    setTab("reservas");
    const match = shopAppointments.find((row) => row.public_token === focusToken);
    if (!match) {
      setFocusMissing(true);
      return;
    }
    revealReservation(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revealReservation e a troca de loja só usam setters e a demo.
  }, [
    focusToken,
    shopAppointments,
    appointments,
    appointmentsLoadedFor,
    appointmentsLoading,
    catalogLoading,
    shopId,
    directShopSlug,
    demo,
  ]);

  const beginReschedule = (row: CustomerAppointment) => {
    const serviceIndex = services.findIndex((item) => item.id === row.service_id);
    const staffIndex = staff.findIndex((item) => item.id === row.staff_id);
    // Sem o serviço ou o profissional originais no catálogo, remarcar trocaria a
    // reserva por outra seleção sem aviso: avisa e não entra no modo remarcação.
    if (serviceIndex < 0 || staffIndex < 0) {
      // Aviso (não erro): um erro esconderia a lista de reservas.
      setAppointmentsError(null);
      setNoticeShowsCancelled(false);
      setAppointmentsNotice(t("fix.cliente-app.rescheduleUnavailable"));
      return;
    }
    setAceite(null);
    setServiceIdx(serviceIndex);
    setAnyAvailable(false);
    setStaffIdx(staffIndex);
    setRepeatEnabled(false);
    const originalDay = shopDateKey(new Date(row.starts_at), shopTimeZone);
    setSelectedDay(bookingDayKeys.includes(originalDay) ? originalDay : bookingDayKeys[0]);
    setRescheduleId(row.id);
    setBookingError(null);
    setBookingUncertain(false);
    setBookingDone(null);
    setSelectedSlotAt(null);
    // Remarcar mantém serviço e profissional: os dois passos já vêm feitos (com "Trocar").
    setAgainMissing(null);
    setServiceChosen(true);
    setStaffChosen(true);
    setTab("agenda");
    orientar("va-dia");
  };

  /* ---------------------------------------------------------------------------------------- */
  /* Agendar e Reservas: dados derivados para os passos, o resumo e os tickets.                */
  /* ---------------------------------------------------------------------------------------- */
  const bookingNow = demo?.now ?? new Date();
  const shortSlot = useShortSlot();
  const groupReservations = useGroupReservations();
  const { days: closedWeekdays, vitrine } = useClosedWeekdays(
    tab === "agenda" ? shopId : null,
    tab === "agenda" ? (demo ?? null) : null,
    shopTimeZone,
    appointmentVersion,
  );
  // O sucesso não fica preso na aba: ao sair de Agendar, volta o formulário.
  useEffect(() => {
    if (tab === "agenda") return;
    setBookingDone(null);
    setBookingUncertain(false);
  }, [tab]);
  useEffect(() => {
    if (!favoriteSaved) return;
    const id = window.setTimeout(() => setFavoriteSaved(null), 4000);
    return () => window.clearTimeout(id);
  }, [favoriteSaved]);
  const staffPhotoOf = (id: string | null | undefined) =>
    staff.find((member) => member.id === id)?.avatar_url ?? null;
  const ticketFor = (row: CustomerAppointment): TicketData => ({
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    serviceName: row.service?.name ?? t("booking.serviceFallback"),
    serviceIcon: row.service?.icon,
    staffName: row.staff?.display_name ?? t("bookings.staffFallback"),
    staffId: row.staff_id,
    staffPhoto: staffPhotoOf(row.staff_id),
    priceCents: row.booked_price_cents,
    finished: row.status === "completed" || row.status === "cancelled",
  });
  const rescheduleRow = rescheduleId
    ? (shopAppointments.find((row) => row.id === rescheduleId) ?? null)
    : null;
  // Preço mostrado em Conferir e no resumo: na remarcação com o mesmo serviço e o mesmo
  // profissional, o servidor mantém o preço já reservado.
  const reviewPriceCents =
    rescheduleRow &&
    bookingService &&
    !anyAvailable &&
    rescheduleRow.service_id === bookingService.id &&
    rescheduleRow.staff_id === selectedStaff?.id &&
    typeof rescheduleRow.booked_price_cents === "number"
      ? rescheduleRow.booked_price_cents
      : bookingService?.price_cents;
  const scrollToStep = (id: string) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      const target = document.getElementById(id);
      target?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
      // O foco do teclado acompanha a rolagem: título do passo ou o próprio cartão (tabIndex -1).
      (document.getElementById(`${id}-title`) ?? target)?.focus({ preventScroll: true });
    }, 50);
  };
  const pickService = (index: number) => {
    if (!rescheduleId && index >= 0) medir(shopId, "servico");
    if (index < 0) return;
    const guardouHorario = !serviceChosen && selectedSlotAt === initialSlotIso.current;
    if (services[index]?.id !== selectedService?.id && !guardouHorario) setSelectedSlotAt(null);
    setServiceIdx(index);
    setServiceChosen(true);
    setAgainMissing((prev) => (prev?.staff !== undefined ? { staff: prev.staff } : null));
    setBookingError(null);
    setBookingUncertain(false);
    if (!equipeConfirmada) orientar("va-equipe");
    else if (!guardouHorario || !selectedSlotAt) orientar("va-dia");
  };
  const pickStaff = (index: number) => {
    if (!rescheduleId && !directBarberSlug) medir(shopId, "profissional");
    const member = staff[index];
    if (!member) return;
    setAceite(sugerirEquipe && member.booking_slug === turno?.barber ? turno : null);
    const guardouHorario = !staffChosen && selectedSlotAt === initialSlotIso.current;
    if (pickedStaff?.id !== member.id && !guardouHorario) setSelectedSlotAt(null);
    if (selectedService && !termsFor(serviceTerms, member.id, selectedService)) {
      setServiceIdx(-1);
      setServiceChosen(false);
    }
    setAnyAvailable(false);
    setStaffIdx(index);
    setStaffChosen(true);
    setAgainMissing((prev) => (prev?.service !== undefined ? { service: prev.service } : null));
    setBookingError(null);
    setBookingUncertain(false);
    if (
      !servicoConfirmado ||
      !selectedService ||
      !termsFor(serviceTerms, member.id, selectedService)
    )
      orientar("va-servicos");
    else if (!guardouHorario || !selectedSlotAt) orientar("va-dia");
  };
  const salvarFavorito = async () => {
    if (!shopId || !userId || !selectedStaff || salvandoFavorito) return;
    setSalvandoFavorito(true);
    try {
      const { error } = await supabase.rpc("set_favorite_staff", {
        p_shop_id: shopId,
        p_staff_id: selectedStaff.id,
      });
      if (error) throw error;
      setFavoriteStaffId(selectedStaff.id);
      setFavoriteSaved(selectedStaff.display_name);
    } catch {
      setBookingError(t("ins.att.saveErrorShort"));
    } finally {
      setSalvandoFavorito(false);
    }
  };
  const pickAnyStaff = () => {
    if (manual) return;
    if (!rescheduleId) medir(shopId, "profissional");
    setAceite(null);
    if (staffChosen || selectedSlotAt !== initialSlotIso.current) setSelectedSlotAt(null);
    setAnyAvailable(true);
    setStaffChosen(true);
    orientar(servicoConfirmado ? "va-dia" : "va-servicos");
    setAgainMissing((prev) => (prev?.service !== undefined ? { service: prev.service } : null));
    setBookingError(null);
    setBookingUncertain(false);
  };
  const pickDay = (key: string, guiar = true) => {
    if (!rescheduleId && guiar) medir(shopId, "dia");
    if (guiar)
      orientar(!equipeConfirmada ? "va-equipe" : !servicoConfirmado ? "va-servicos" : "va-horas");
    if (selectedDay !== key) setSelectedSlotAt(null);
    setSelectedDay(key);
    setPickedSlotLost(null);
    setBookingError(null);
    setBookingUncertain(false);
  };
  const refreshTimes = () => {
    setBookingError(null);
    setSlotsFor("");
    setSelectedSlotAt(null);
    setAvailabilityVersion((v) => v + 1);
    orientar("va-horas");
  };
  const slotLabel = (date: Date | string) => shortSlot(date, shopTimeZone);
  const staffHasValue = Boolean(selectedStaff) || anyAvailable;
  const equipeConfirmada =
    staffHasValue && (staffChosen || profissionalFixo || Boolean(aceite && turno));
  const servicoConfirmado = Boolean(
    selectedService && serviceChosen && selectedService.id === services[serviceIdx]?.id,
  );
  const revisaoPronta = Boolean(
    selectedSlot && !slotsError && equipeConfirmada && servicoConfirmado,
  );
  const prazoValido =
    shopId &&
    selectedServiceId &&
    selectedSlotAt &&
    mesmoHorario(prazoAtual, shopId, selectedServiceId, selectedSlotAt, selectedStaffId)
      ? prazoAtual
      : null;
  const produtos = useOfertas({
    loja: shopId,
    usuario: !demo && tab === "agenda" && revisaoPronta && !rescheduleId ? userId : null,
    servico: selectedServiceId,
    profissional: selectedStaffId ?? prazoValido?.profissional,
    inicio: selectedSlotAt,
  });
  function encerrarPrazo(expirou = false) {
    if (prazoAtual) void liberarPrazo(prazoAtual);
    definirPrazo(null);
    setSelectedSlotAt(null);
    setBookingError(expirou ? "prazo.fim" : null);
    if (expirou) orientar("va-horas");
    setAvailabilityVersion((v) => v + 1);
  }
  const preferidoPrazo =
    anyAvailable && staffAssignmentMode === "favorite_then_pick" ? favoriteStaffId : undefined;
  // O sinal emitido pelo próprio bloqueio pode atualizar a grade durante a chamada.
  // Só uma mudança real de escolha cancela um pedido que ainda está em trânsito.
  const chaveEscolha = JSON.stringify([
    shopId,
    userId,
    tab,
    selectedServiceId,
    selectedStaffId,
    selectedSlotAt,
  ]);
  const escolhaEmCurso = useRef<string | null>(null);
  useEffect(() => {
    escolhaEmCurso.current = chaveEscolha;
    return () => {
      escolhaEmCurso.current = null;
    };
  }, [chaveEscolha]);
  useEffect(() => {
    if (demo || !shopId || !userId || bookingBusy) return;
    if (prazoAtual && (tab !== "agenda" || !prazoValido)) {
      void liberarPrazo(prazoAtual);
      definirPrazo(null);
      return;
    }
    if (
      tab !== "agenda" ||
      !revisaoPronta ||
      !selectedSlotAt ||
      !selectedServiceId ||
      prazoValido ||
      slotsLoading
    )
      return;
    const inicio = selectedSlotAt;
    const tarefa = window.setTimeout(() => {
      void garantirPrazo({
        loja: shopId,
        servico: selectedServiceId,
        inicio,
        profissional: selectedStaffId ?? undefined,
        preferido: preferidoPrazo ?? undefined,
      })
        .then((p) => {
          if (escolhaEmCurso.current !== chaveEscolha) {
            void liberarPrazo(p);
            return;
          }
          retomada.current = p.id;
          definirPrazo(p);
        })
        .catch((e) => {
          if (escolhaEmCurso.current !== chaveEscolha) return;
          const motivo = motivoPrazo(e);
          setBookingError(motivo === "prazo.fim" ? motivo : tNow(motivo));
          setSelectedSlotAt(null);
          setAvailabilityVersion((v) => v + 1);
        });
    }, 120);
    return () => clearTimeout(tarefa);
  }, [
    chaveEscolha,
    demo,
    shopId,
    userId,
    tab,
    revisaoPronta,
    bookingBusy,
    prazoAtual,
    prazoValido,
    selectedSlotAt,
    selectedServiceId,
    selectedStaffId,
    preferidoPrazo,
    slotsLoading,
  ]);
  // O horário escolhido deixou de estar livre com a nova combinação (serviço/profissional).
  const slotGone =
    equipeConfirmada &&
    servicoConfirmado &&
    Boolean(selectedSlotAt) &&
    !selectedSlot &&
    slotsFor === selectionKey &&
    !slotsLoading &&
    !bookingBusy;
  // O horário da página pública só é mantido até a grade confirmar a disponibilidade.
  useEffect(() => {
    const iso = initialSlotIso.current;
    if (tab !== "agenda" || !iso || selectedSlotAt !== iso || (!revisaoPronta && !slotGone)) return;
    initialSlotIso.current = null;
    orientar(revisaoPronta ? "va-resumo" : "va-horas");
  }, [tab, revisaoPronta, slotGone, selectedSlotAt]);
  const gridState: "needChoice" | "loading" | "error" | "empty" | "ready" =
    !equipeConfirmada || !servicoConfirmado
      ? "needChoice"
      : slotsError
        ? "error"
        : slotsFor !== selectionKey
          ? "loading"
          : availableSlots.length === 0
            ? "empty"
            : "ready";
  // Vagas da lista de espera que podem abrir neste dia (aparecem na grade como "pode vagar").
  // "Qualquer profissional" vê as de todos; cada vaga usa a duração do próprio profissional.
  // Quem não está na equipe carregada (desligado ou fora da lista) não oferece vaga, mesmo sem a
  // lista de termos (falha ao carregar), em que `termsFor` aceitaria qualquer id.
  const waitDurationFor = (staffId: string) =>
    selectedService && staff.some((member) => member.id === staffId)
      ? (termsFor(serviceTerms, staffId, selectedService)?.duration_minutes ?? null)
      : null;
  const mayOpenWaits =
    selectedService && (selectedStaffId || anyAvailable)
      ? waitOpportunities(waiting.waits, {
          staffId: anyAvailable ? null : (selectedStaffId ?? null),
          durationFor: waitDurationFor,
          day: selectedDay,
          timeZone: shopTimeZone,
          now: waiting.now,
        })
      : [];
  const selectedDayIndex = bookingDayKeys.indexOf(selectedDay);
  const nextOpenDay = bookingDayKeys
    .slice(selectedDayIndex + 1)
    .find((key) => !closedWeekdays?.has(weekdayForDateKey(key)));
  // "amanhã" ou "qua 07" (botão "Ver …" do dia sem horários).
  const dayChipLabel = (key: string) => {
    if (key === bookingDayKeys[1]) return t("booking.tomorrow").toLocaleLowerCase(intlLocale);
    const noon = shopDateTime(key, "12:00:00", shopTimeZone);
    const weekday = formatShopDate(noon, shopTimeZone, { weekday: "short" }).replace(".", "");
    return `${weekday} ${formatShopDate(noon, shopTimeZone, { day: "2-digit" })}`;
  };
  const entradaPendente =
    tab === "agenda" &&
    !catalogLoading &&
    !catalogError &&
    ((initialService && servicoConfirmado && !equipeConfirmada && !profissionalFixo) ||
      (initialSlot && (!equipeConfirmada || !servicoConfirmado)));
  const entradaOrientada = useRef(false);
  useEffect(() => {
    if (entradaOrientada.current || tab !== "agenda" || catalogLoading || catalogError) return;
    if (entradaPendente) {
      entradaOrientada.current = true;
      orientar(!equipeConfirmada ? "va-equipe" : "va-servicos");
    }
  }, [tab, catalogLoading, catalogError, entradaPendente, equipeConfirmada]);
  const limparHorario = () => {
    initialSlotIso.current = null;
    setSelectedSlotAt(null);
    setPickedSlotLost(null);
    setBookingError(null);
    setBookingUncertain(false);
  };
  const limparProfissional = () => {
    if (profissionalFixo) return;
    limparHorario();
    setAnyAvailable(false);
    setStaffIdx(-1);
    setStaffChosen(false);
    setAceite(null);
  };
  const limparServico = () => {
    limparHorario();
    setServiceIdx(-1);
    setServiceChosen(false);
  };
  const primeiroAberto =
    bookingDayKeys.find((d) => !closedWeekdays?.has(weekdayForDateKey(d))) ?? firstBookingDay;
  const limparAgenda = () => {
    limparProfissional();
    limparServico();
    setAgainMissing(null);
    setRepeatEnabled(false);
    setSelectedDay(primeiroAberto);
    orientar(profissionalFixo ? "va-servicos" : "va-equipe");
  };
  // Não mudar a data original de uma remarcação nem a data trazida pelo link.
  useEffect(() => {
    if (
      selectedDay === firstBookingDay &&
      !initialDay &&
      !initialSlot &&
      !rescheduleId &&
      !selectedSlotAt &&
      primeiroAberto !== firstBookingDay
    )
      setSelectedDay(primeiroAberto);
  }, [
    selectedDay,
    firstBookingDay,
    primeiroAberto,
    initialDay,
    initialSlot,
    rescheduleId,
    selectedSlotAt,
  ]);
  const nomeDoFavorito =
    staffAssignmentMode === "favorite_then_pick"
      ? staff.find((m) => m.id === favoriteStaffId)?.display_name
      : null;
  const horaDaLoja = formatSlotLabelIn(bookingNow, shopTimeZone, "pt-BR");
  const vitrineAtual = vitrine?.today.date === firstBookingDay ? vitrine : null;
  const habitual = useMemo(
    () =>
      !chaveDosHorarios || appointmentsLoadedFor !== chaveDosHorarios
        ? null
        : horarioPreferido(
            shopAppointments
              .filter((row) => row.status === "completed")
              .map((row) => row.starts_at),
            firstBookingDay,
            shopTimeZone,
          ),
    [chaveDosHorarios, appointmentsLoadedFor, shopAppointments, firstBookingDay, shopTimeZone],
  );
  const combinado = equipeConfirmada && servicoConfirmado;
  useEffect(() => {
    if (tab !== "agenda" || !shopId || demo || rescheduleId || !combinado) return;
    if (pickedSlotLost) medir(shopId, "perdido");
    else if (gridState === "error") medir(shopId, "erro");
    else if (gridState === "empty") medir(shopId, "sem_vagas");
    else if (selectedSlot) medir(shopId, "revisao");
  }, [shopId, tab, demo, rescheduleId, combinado, pickedSlotLost, gridState, selectedSlot]);
  // Antes de escolher o serviço, o atalho é apenas uma intenção. Só a grade da
  // combinação atual pode liberar a confirmação, inclusive nos links diretos.
  const vagasAtalho = vagasDoAtalho({
    data: vitrineAtual,
    agora: horaDaLoja,
    habilitados: staffChoices.map(({ m }) => m.booking_slug),
    profissional:
      equipeConfirmada && !anyAvailable ? (selectedStaff?.booking_slug ?? null) : undefined,
    servicoEscolhido: servicoConfirmado,
    hoje: selectedDay === firstBookingDay,
    gradeDoDia:
      combinado && gridState === "ready"
        ? availableSlots.map((d) => formatSlotLabelIn(d, shopTimeZone, "pt-BR"))
        : [],
  });
  const horaAtalho =
    (combinado || selectedDay === firstBookingDay) && selectedSlotAt
      ? formatSlotLabelIn(new Date(selectedSlotAt), shopTimeZone, "pt-BR")
      : undefined;
  const selecionarHorario = (iso: string) => {
    if (!rescheduleId) medir(shopId, "hora");
    if (sugerirEquipe && turno) setAceite(turno);
    setSelectedSlotAt(iso);
    setPickedSlotLost(null);
    setBookingError(null);
    setBookingUncertain(false);
    orientar("va-resumo");
  };
  const escolherAtalho = (hora?: string) => {
    if (!hora) {
      limparHorario();
      return;
    }
    if (combinado) {
      const livre = availableSlots.find(
        (d) => formatSlotLabelIn(d, shopTimeZone, "pt-BR") === hora,
      );
      if (livre) selecionarHorario(livre.toISOString());
      return;
    }
    const iso = shopDateTime(firstBookingDay, hora + ":00", shopTimeZone).toISOString();
    pickDay(firstBookingDay, false);
    initialSlotIso.current = iso;
    setSelectedSlotAt(iso);
    orientar(equipeConfirmada ? "va-servicos" : "va-equipe");
  };

  const repeatChoice: RepeatChoice = !repeatEnabled
    ? "once"
    : repeatKind === "weekday" || repeatInterval === 7
      ? "weekday"
      : (String(repeatInterval) as RepeatChoice);
  const canRepeat = !rescheduleId && !directLinkActive;
  // O resultado da remarcação ("Horário remarcado") continua sob o título "Remarcar reserva".
  const rescheduleTitle = Boolean(rescheduleId) || Boolean(bookingDone?.rescheduled);
  const chosenSlot = selectedSlot ? slotLabel(selectedSlot) : null;
  const bookingButton = !selectedSlot
    ? { label: t("booking.chooseTime"), icon: Clock3 }
    : bookingBusy
      ? { label: t("booking.booking"), icon: CalendarCheckIcon }
      : rescheduleId
        ? {
            label: t("booking.moveTo", { day: chosenSlot!.day, time: chosenSlot!.time }),
            icon: CalendarClock,
          }
        : repeatEnabled && canRepeat
          ? {
              label: t("booking.confirmRepeat", { day: chosenSlot!.day, time: chosenSlot!.time }),
              icon: Repeat2,
            }
          : {
              label: t("booking.confirmAt", { day: chosenSlot!.day, time: chosenSlot!.time }),
              icon: CalendarCheckIcon,
            };
  const reservationCounts = {
    upcoming: filterReservations(shopAppointments, "upcoming", reservationNowMs()).length,
    history: filterReservations(shopAppointments, "history", reservationNowMs()).length,
    completed: filterReservations(shopAppointments, "completed", reservationNowMs()).length,
    cancelled: filterReservations(shopAppointments, "cancelled", reservationNowMs()).length,
  };
  function reservationNowMs() {
    return demo?.now.getTime() ?? Date.now();
  }
  const seriesUpcoming = (seriesId: string) =>
    shopAppointments
      .filter(
        (row) =>
          row.series_id === seriesId &&
          filterReservations([row], "upcoming", reservationNowMs()).length > 0,
      )
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  /**
   * Etiqueta da repetição com a frequência ("Repete toda semana", "Repete a cada 15 dias"). A regra
   * da série não vem para o cliente: usa o menor intervalo entre as datas já carregadas (um dia
   * ocupado pulado não engana). Com uma data só, fica o "Repete" genérico.
   */
  const seriesLabel = (seriesId: string) => {
    const keys = [
      ...new Set(
        shopAppointments
          .filter((row) => row.series_id === seriesId)
          .map((row) => shopDateKey(new Date(row.starts_at), shopTimeZone)),
      ),
    ].sort();
    let step = 0;
    for (let i = 1; i < keys.length; i += 1) {
      const diff = Math.round((Date.parse(keys[i]) - Date.parse(keys[i - 1])) / 86_400_000);
      if (diff > 0 && (step === 0 || diff < step)) step = diff;
    }
    if (step === 7) return t("booking.repeatCreatedWeekly");
    if (step > 0) return t("booking.repeatCreatedDays", { days: step });
    return t("bookings.recurring");
  };
  // Datas que "Parar repetição" cancela: as futuras ainda abertas, a mesma regra de
  // stop_booking_series (a data em andamento e a com remarcação pedida ficam).
  const seriesStoppable = (row: CustomerAppointment) =>
    (row.status === "pending" || row.status === "confirmed") &&
    Date.parse(row.starts_at) > reservationNowMs();
  const stopSeriesDates = stopSeriesTarget
    ? seriesUpcoming(stopSeriesTarget)
        .filter(seriesStoppable)
        .map((row) => row.starts_at)
    : [];
  /** Em Próximos, cada repetição vira um só ticket (a data em foco) com as outras em pílulas. */
  const displayedReservations = (rows: CustomerAppointment[]) =>
    reservationFilter !== "upcoming"
      ? rows
      : rows.filter((row) => {
          if (!row.series_id) return true;
          const dates = seriesUpcoming(row.series_id);
          const shown = dates.find((item) => item.id === seriesFocus[row.series_id!]) ?? dates[0];
          return !shown || shown.id === row.id;
        });
  const renderReservation = (row: CustomerAppointment) => {
    const upcomingView = reservationFilter === "upcoming";
    const canManage =
      row.status === "reschedule_requested" ||
      row.status === "pending" ||
      (row.status === "confirmed" && new Date(row.starts_at).getTime() > reservationNowMs());
    const series = upcomingView && row.series_id ? seriesUpcoming(row.series_id) : [];
    const cancelled = row.status === "cancelled" ? cancellationDetails[row.id] : undefined;
    const seriesId = row.series_id;
    // A data em foco já começou (selo "Agora"): sem Remarcar/Cancelar, mas a repetição continua
    // podendo parar enquanto houver datas futuras.
    const canStopSeries = upcomingView && !!seriesId && series.some(seriesStoppable);
    return (
      <AppointmentTicket
        key={row.id}
        id={`reserva-${row.id}`}
        data={ticketFor(row)}
        now={bookingNow}
        timeZone={shopTimeZone}
        status={
          <ReservationStatusBadge
            status={row.status}
            startsAt={row.starts_at}
            endsAt={row.ends_at}
            now={bookingNow}
            size="sm"
            actionable={canManage}
          />
        }
        struck={row.status === "cancelled"}
        showUntil={upcomingView}
        repeatLabel={seriesId ? seriesLabel(seriesId) : undefined}
        className={
          row.status === "reschedule_requested"
            ? "tone-warning border-l-4 border-l-[color:var(--tone-line)]"
            : undefined
        }
        highlight={
          focusedReservation === row.id ? (
            <span className="absolute -top-3 left-4 z-10">
              <BookingBadge
                tone="highlight"
                icon={focusedFrom === "home" ? CalendarClock : BellRing}
                label={focusedFrom === "home" ? t("home.nextTitle") : t("bookings.fromNotice")}
                size="sm"
              />
            </span>
          ) : undefined
        }
        extra={
          <>
            {row.status === "completed" && showEarned && earnedByAppointment[row.id] ? (
              <p className="flex">
                <BookingBadge
                  tone="success"
                  icon={Gem}
                  size="sm"
                  label={`+${earnedByAppointment[row.id]} ${t("points.short")}`}
                />
              </p>
            ) : null}
            {row.status === "reschedule_requested" && (
              <Notice
                tone="warning"
                icon={CalendarClock}
                role="none"
                title={t("home.attention.rescheduleTitle")}
              >
                {t("bookings.shopRemovedConfirmation")}
              </Notice>
            )}
            {!demo && shopId && userId && (
              <MeusProdutos loja={shopId} usuario={userId} agendamento={row.id} />
            )}
            {cancelled && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <XCircle className="size-3.5 shrink-0" aria-hidden />
                {cancelled.source === "customer"
                  ? t("bookings.cancelledByCustomer")
                  : t("bookings.cancelledByShop")}
                {` · ${cancellationReasonLabel(cancelled.reason)}`}
              </p>
            )}
            {seriesId && series.length > 1 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  {t("bookings.seriesDates")}
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {series.map((item) => {
                    const active = item.id === row.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setSeriesFocus((current) => ({ ...current, [seriesId]: item.id }))
                          }
                          className={`min-h-11 rounded-xl border px-3 text-xs font-semibold tabular-nums ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background"
                          }`}
                        >
                          {slotLabel(item.starts_at).day}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </>
        }
        actions={
          canManage ? (
            // Celular: duas colunas iguais. A partir de 768 px: botões na largura do texto, à direita.
            <div className="appointment-ticket-actions grid grid-cols-2 gap-2 tablet:flex tablet:flex-wrap tablet:justify-end">
              <button
                type="button"
                disabled={appointmentBusy !== null}
                onClick={() => beginReschedule(row)}
                className="action-button action-edit min-h-11 w-full tablet:w-auto"
              >
                <CalendarClock aria-hidden />
                {t("bookings.reschedule")}
              </button>
              <button
                type="button"
                disabled={appointmentBusy !== null}
                onClick={() => setCancelTarget(row)}
                className="action-button action-danger min-h-11 w-full tablet:w-auto"
              >
                <X aria-hidden />
                {appointmentBusy === row.id ? t("bookings.cancelling") : t("bookings.cancel")}
              </button>
              {seriesId ? (
                <button
                  type="button"
                  disabled={appointmentBusy !== null}
                  onClick={() => setStopSeriesTarget(seriesId)}
                  className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold disabled:opacity-50 tablet:w-auto"
                >
                  <Repeat2 className="size-4 text-gold" aria-hidden />
                  {t("bookings.stopRepeat")}
                </button>
              ) : null}
            </div>
          ) : canStopSeries && seriesId ? (
            <button
              type="button"
              disabled={appointmentBusy !== null}
              onClick={() => setStopSeriesTarget(seriesId)}
              className="appointment-ticket-actions inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold disabled:opacity-50 tablet:ms-auto tablet:flex tablet:w-auto"
            >
              <Repeat2 className="size-4 text-gold" aria-hidden />
              {t("bookings.stopRepeat")}
            </button>
          ) : row.status === "completed" && row.service && row.staff ? (
            <button
              type="button"
              onClick={() => bookAgain(row)}
              className="appointment-ticket-actions inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold transition hover:border-primary/40 tablet:ms-auto tablet:flex tablet:w-auto"
            >
              <RotateCcw className="size-4 text-gold" aria-hidden />
              {t("bookings.bookAgain")}
            </button>
          ) : null
        }
      />
    );
  };
  const [notifications, setNotifications] = useState<SessionNotice[]>([]);
  useEffect(() => {
    if (tab !== "notifications") return;
    setNotifications((current) =>
      current.some((n) => !n.read) ? current.map((n) => ({ ...n, read: true })) : current,
    );
  }, [tab, notifications.length]);

  const loyaltyOn = loyaltyProgram.enabled;
  const pendingRedemptions = usePendingRedemptions(
    demo ? DEMO_CUSTOMER_ID : userId,
    shopId,
    pointsVersion,
  );
  // Só lê o extrato (a mesma tabela de "Meus pontos") quando a pessoa olha os Anteriores.
  const showEarned = loyaltyOn && tab === "reservas" && reservationFilter !== "upcoming";
  // A demonstração ganha objeto novo a cada tique: a lista de premiados vira uma chave estável.
  const demoAwardedKey = demo ? demo.awarded.join("|") : null;
  useEffect(() => {
    if (!showEarned) return;
    if (demoAwardedKey !== null) {
      // Mesmo valor que o extrato da demonstração mostra por atendimento concluído.
      const ids = demoAwardedKey ? demoAwardedKey.split("|") : [];
      setEarnedByAppointment(Object.fromEntries(ids.map((id) => [id, 50])));
      return;
    }
    if (!userId || !shopId) return;
    let cancelled = false;
    void supabase
      .from("loyalty_ledger")
      .select("appointment_id, delta")
      .eq("user_id", userId)
      .eq("barbershop_id", shopId)
      .not("appointment_id", "is", null)
      .gt("delta", 0)
      .limit(500)
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        const earned: Record<string, number> = {};
        for (const row of data) {
          if (row.appointment_id)
            earned[row.appointment_id] = (earned[row.appointment_id] ?? 0) + row.delta;
        }
        setEarnedByAppointment(earned);
      });
    return () => {
      cancelled = true;
    };
  }, [showEarned, demoAwardedKey, userId, shopId, pointsVersion, appointmentVersion]);

  // O aviso de remarcação impossível não é uma confirmação: sem o check verde.
  const rescheduleBlockedNotice = appointmentsNotice === t("fix.cliente-app.rescheduleUnavailable");
  const reservationNow = demo?.now.getTime() ?? Date.now();
  const visibleReservations = filterReservations(
    shopAppointments,
    reservationFilter,
    reservationNow,
  );
  // Em andamento conta até o término (a mesma regra de Meus agendamentos → Próximos).
  const upcomingAppointments = shopAppointments
    .filter(
      (row) =>
        (row.status === "pending" || row.status === "confirmed") &&
        new Date(row.ends_at || row.starts_at).getTime() > (demo?.now.getTime() ?? Date.now()),
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const nextAppointment = upcomingAppointments[0];
  const appointmentOwnerKey = demo ? `demo:${demo.shop.id}:${DEMO_CUSTOMER_ID}` : userId;

  // Início: o que pede ação do cliente (mudança pedida pela barbearia e vaga liberada na espera).
  const homeNow = demo?.now ?? new Date();
  const rescheduleRequests = shopAppointments
    .filter(
      (row) =>
        row.status === "reschedule_requested" && new Date(row.starts_at).getTime() > +homeNow,
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const waitOffers = offersFor(waiting);
  const staffNameById = (id: string) =>
    staff.find((member) => member.id === id)?.display_name ?? t("wait.card.staffFallback");
  // Cancelamentos feitos pela barbearia em horários que ainda não passaram.
  const shopCancelled = shopAppointments.filter(
    (row) =>
      row.status === "cancelled" &&
      cancellationDetails[row.id]?.source === "shop" &&
      new Date(row.starts_at).getTime() > +homeNow,
  );
  // Cancelamento da barbearia ainda não visto: acende o sininho e aparece no Início.
  const [seenCancelled, setSeenCancelled] = useState<string[]>(() =>
    readSeenCancellations(appointmentOwnerKey),
  );
  useEffect(() => {
    setSeenCancelled(readSeenCancellations(appointmentOwnerKey));
  }, [appointmentOwnerKey]);
  const unseenCancelled = shopCancelled
    .filter((row) => !seenCancelled.includes(row.id))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const markCancelledSeen = () => {
    if (!unseenCancelled.length) return;
    const next = [...seenCancelled, ...unseenCancelled.map((row) => row.id)];
    setSeenCancelled(next);
    writeSeenCancellations(appointmentOwnerKey, next);
  };
  useEffect(() => {
    if (tab === "notifications") markCancelledSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- marca ao abrir Avisos ou ao chegar outro.
  }, [tab, unseenCancelled.length]);
  // Cancelamento da barbearia mais próximo: explica o "sem horário" do cartão.
  const nearestShopCancelled = [...shopCancelled].sort((a, b) =>
    a.starts_at.localeCompare(b.starts_at),
  )[0];
  const unreadNotifications =
    notifications.filter((n) => !n.read).length +
    rescheduleRequests.length +
    waitOffers.length +
    unseenCancelled.length;
  const lastCompleted = shopAppointments
    .filter((row) => row.status === "completed")
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
  const openBookings = () => {
    setReservationFilter("upcoming");
    setTab("reservas");
  };
  const openRewards = () => {
    setShowVipInfo(false);
    setTab("pontos");
    // Leva direto à lista de prêmios, abaixo do resumo.
    window.setTimeout(
      () => document.getElementById("rewards-title")?.scrollIntoView({ block: "start" }),
      120,
    );
  };
  /** "Repetir o último": abre Agendar com o serviço e o profissional do último atendimento. */
  const bookAgain = (row: CustomerAppointment) => {
    const serviceIndex = services.findIndex((item) => item.id === row.service_id);
    const staffIndex = staff.findIndex((item) => item.id === row.staff_id);
    // Só vem marcado (✓ e recolhido) o que ainda existe; o que saiu abre o passo com aviso.
    setAceite(null);
    if (serviceIndex >= 0) setServiceIdx(serviceIndex);
    setServiceChosen(serviceIndex >= 0);
    if (staffIndex >= 0) {
      setAnyAvailable(false);
      setStaffIdx(staffIndex);
    }
    if (!directLinkActive) {
      setStaffChosen(staffIndex >= 0);
    }
    setAgainMissing(
      serviceIndex < 0 || (staffIndex < 0 && !directLinkActive)
        ? {
            service: serviceIndex < 0 ? (row.service?.name ?? null) : undefined,
            staff:
              staffIndex < 0 && !directLinkActive ? (row.staff?.display_name ?? null) : undefined,
          }
        : null,
    );
    setRescheduleId(null);
    setBookingError(null);
    setBookingDone(null);
    setSelectedSlotAt(null);
    setTab("agenda");
    orientar(
      staffIndex < 0 && !directLinkActive
        ? "va-equipe"
        : serviceIndex < 0
          ? "va-servicos"
          : "va-dia",
    );
  };
  const appointmentContext: AppointmentContext = Object.fromEntries(
    shopAppointments.map((row) => [
      row.id,
      {
        service: row.service?.name ?? t("booking.serviceFallback"),
        staff: row.staff?.display_name ?? t("bookings.staffFallback"),
      },
    ]),
  );
  const attentionItems: AttentionItem[] = [
    ...waitOffers.map((wait) => ({
      id: `offer-${wait.id}`,
      tone: "warning" as const,
      icon: Timer,
      title: t("home.attention.offerTitle"),
      description: `${shortWhen(wait.starts_at, homeNow, shopTimeZone, intlLocale)} · ${staffNameById(wait.staff_id)}`,
      // O Countdown usa o relógio do aparelho; a vaga segue o da loja (ou da demonstração).
      aside: (
        <Countdown
          endsAt={Date.parse(wait.claim_until) + (Date.now() - +waiting.now)}
          label={t("home.attention.offerLeft")}
        />
      ),
      action: {
        label:
          waitRun?.id === wait.id && waitRun.action === "claim"
            ? t("home.attention.offerBusy")
            : t("home.attention.offerAction"),
        icon: waitRun?.id === wait.id && waitRun.action === "claim" ? SpinningLoader : Check,
        disabled: waiting.busy || waitRun !== null,
        onClick: () => {
          setWaitRun({ id: wait.id, action: "claim" });
          void waiting
            .act(wait.id, "claim")
            .then((ok) => {
              if (!ok) return;
              setAppointmentVersion((v) => v + 1);
              toast.success(t("home.attention.offerDone"));
            })
            .finally(() => setWaitRun(null));
        },
      },
      // "Desistir": a mesma saída da vaga em Reservas; o erro aparece no aviso logo abaixo.
      secondaryAction: {
        label: t("wait.card.leave"),
        icon: waitRun?.id === wait.id && waitRun.action === "leave" ? SpinningLoader : X,
        disabled: waiting.busy || waitRun !== null,
        onClick: () => {
          setWaitRun({ id: wait.id, action: "leave" });
          void waiting
            .act(wait.id, "leave")
            .then((ok) => {
              if (ok) toast.success(t("wait.event.left"));
            })
            .finally(() => setWaitRun(null));
        },
      },
    })),
    ...rescheduleRequests.map((row) => ({
      id: `reschedule-${row.id}`,
      tone: "warning" as const,
      icon: CalendarClock,
      title: t("home.attention.rescheduleTitle"),
      description: (
        <>
          <span className="line-through decoration-muted-foreground/60">
            {shortWhen(row.starts_at, homeNow, shopTimeZone, intlLocale)}
          </span>
          {` · ${row.service?.name ?? t("booking.serviceFallback")} · ${
            row.staff?.display_name ?? t("bookings.staffFallback")
          }`}
        </>
      ),
      secondaryAction: {
        label: t("home.attention.cancelAction"),
        icon: XCircle,
        disabled: appointmentBusy !== null,
        onClick: () => setCancelTarget(row),
      },
      action: {
        label: t("home.attention.rescheduleAction"),
        icon: CalendarClock,
        onClick: () => beginReschedule(row),
      },
    })),
    ...unseenCancelled.map((row) => ({
      id: `cancelled-${row.id}`,
      tone: "danger" as const,
      icon: XCircle,
      title: t("notices.shopCancelled"),
      description: (
        <>
          <span className="line-through decoration-muted-foreground/60">
            {shortWhen(row.starts_at, homeNow, shopTimeZone, intlLocale)}
          </span>
          {` · ${row.service?.name ?? t("booking.serviceFallback")} · ${
            row.staff?.display_name ?? t("bookings.staffFallback")
          }`}
        </>
      ),
      // Abre Agendar com o mesmo serviço e profissional do horário cancelado.
      action: {
        label: t("notices.bookAnother"),
        icon: CalendarPlus,
        onClick: () => {
          markCancelledSeen();
          bookAgain(row);
        },
      },
    })),
  ];
  // Sem horário marcado, o item de atenção já conta a história (mudança pedida ou cancelamento
  // não visto): o cartão vazio com "Agendar horário" contradiria e convidaria a marcar em dobro.
  const attentionCoversVisit =
    !nextAppointment &&
    !appointmentsLoading &&
    !appointmentsError &&
    (rescheduleRequests.length > 0 || unseenCancelled.length > 0);

  // Só escolhe a aba na entrada normal, depois de conferir as reservas da loja aberta.
  const escolhendoInicio = Boolean(shopId && !tabEscolhida && !focusToken && !accessNotice);
  const semHorario =
    Boolean(chaveDosHorarios && appointmentsLoadedFor === chaveDosHorarios) &&
    !appointmentsLoading &&
    !appointmentsError &&
    reservationCounts.upcoming === 0;
  useEffect(() => {
    if (
      !escolhendoInicio ||
      catalogLoading ||
      appointmentsLoading ||
      !chaveDosHorarios ||
      appointmentsLoadedFor !== chaveDosHorarios
    )
      return;
    setTab((atual) => atual ?? (semHorario && !catalogError ? "agenda" : "dashboard"));
  }, [
    escolhendoInicio,
    catalogLoading,
    catalogError,
    appointmentsLoading,
    chaveDosHorarios,
    appointmentsLoadedFor,
    semHorario,
  ]);

  type NavItemProps = {
    id: string;
    icon: LucideIcon;
    label: string;
    /** Nome completo para leitor de tela quando a barra mostra um rótulo curto (contém o curto). */
    ariaLabel?: string;
    /** Textos medidos (invisíveis) para decidir o rótulo da barra: o curto e, se houver, o longo. */
    measure?: { short: string; long?: string };
  };

  // Meus pontos é uma tela filha do Início (o caminho para ela sai do cartão de membro).
  // Avisos não pertence a nenhum item da barra: o destaque fica no sininho do cabeçalho.
  const navTabFor = (current: string) => (current === "pontos" ? "dashboard" : current);
  // Faixa do aparelho (celular, tablet, computador): decide se a barra de baixo mede os rótulos.
  const device = useDevice();
  const isPhone = device === "celular";
  // Função, não componente: um componente declarado aqui dentro seria outro a cada render e
  // recriaria os botões da barra (e a medida da pílula ficaria presa aos botões antigos).
  const renderNavItem = ({ id, icon: Icon, label, ariaLabel, measure }: NavItemProps) => {
    const pressed = navTabFor(tab) === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => setTab(id)}
        aria-label={ariaLabel}
        aria-pressed={pressed}
        aria-current={pressed ? "page" : undefined}
        className={`relative z-10 flex min-w-0 flex-col items-center justify-center p-2.5 ${
          pressed ? "app-nav-current" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Icon
          className={`mb-1.5 h-5 w-5 transition-transform duration-300 ease-out ${pressed ? "scale-110" : ""}`}
        />
        <span className="text-xs font-semibold">{label}</span>
        {/* Réguas invisíveis: a largura natural dos rótulos, com a mesma fonte da barra. Só no
            celular, onde a barra mede; na coluna lateral não há o que medir. */}
        {isPhone && (
          <span aria-hidden data-measure="short" className="app-nav-measure text-xs font-semibold">
            {measure?.short ?? label}
          </span>
        )}
        {isPhone && measure?.long && (
          <span aria-hidden data-measure="long" className="app-nav-measure text-xs font-semibold">
            {measure.long}
          </span>
        )}
      </button>
    );
  };

  // P-32 (15/10): a barra mostra "Meus agendamentos" quando o nome cabe e "Agendamentos" quando
  // não cabe (Esportes ligado, tela estreita); se nem o curto couber (texto ampliado, zoom alto),
  // a barra volta a colunas iguais e corta o rótulo com reticências, sem esconder aba. As colunas
  // dividem a barra por igual, mas nenhuma fica menor que o próprio rótulo
  // (`minmax(min-content, 1fr)`), e a pílula acompanha o botão ativo medido (antes da primeira
  // medida vale a conta de colunas iguais, sem animar). A conta fica no topo (menu da conta ou
  // ícone "Minha conta"), fora da barra (dono, 15/10).
  // Nível 0: nome longo; 1: nome curto; 2: curto em colunas iguais, com reticências.
  // Fora do celular a barra vira coluna lateral (styles.css, faixas de docs/dispositivos-2026-10-21.md)
  // e a medição não roda: na coluna estreita do tablet (6rem) vale o nome curto; na coluna
  // completa do computador, o nome inteiro.
  const navRef = useRef<HTMLElement>(null);
  const [navPill, setNavPill] = useState<{ x: number; width: number } | null>(null);
  const [navPillAnimated, setNavPillAnimated] = useState(false);
  const [navLevel, setNavLevel] = useState<0 | 1 | 2>(0);
  const navLastActive = useRef(-1);
  const navLabelLevel: 0 | 1 | 2 = isPhone ? navLevel : device === "tablet" ? 1 : 0;
  const variosHorarios = upcomingAppointments.length > 1;
  const nomeHorarios = t(variosHorarios ? "nav.bookings" : "nav.booking");
  const nomeCurtoHorarios = t(variosHorarios ? "nav.bookingsShort" : "nav.bookingShort");
  const bookingsLabel = navLabelLevel === 0 ? nomeHorarios : nomeCurtoHorarios;
  const navItems: NavItemProps[] = [
    { id: "dashboard", icon: Compass, label: t("nav.home") },
    { id: "agenda", icon: Calendar, label: t("nav.book") },
    {
      id: "reservas",
      icon: Clock3,
      label: bookingsLabel,
      // Nome completo para o leitor de tela quando a barra mostra o curto (que está contido nele).
      ariaLabel: nomeHorarios,
      measure: { short: nomeCurtoHorarios, long: nomeHorarios },
    },
    ...(sportsTab ? [{ id: "esportes" as const, icon: Trophy, label: t("nav.sports") }] : []),
  ];
  const activeNavIndex = navItems.findIndex((item) => item.id === navTabFor(tab));
  useLayoutEffect(() => {
    const nav = navRef.current;
    // Tablet e computador: coluna lateral sem pílula, rótulo decidido pela faixa (navLabelLevel).
    if (!isPhone || !nav || typeof ResizeObserver === "undefined") return;
    const buttons = () => nav.querySelectorAll<HTMLElement>(":scope > button");
    let frame = 0;
    const measure = () => {
      const items = [...buttons()];
      if (!items.length) return;
      const navStyle = getComputedStyle(nav);
      // Nível pela largura natural dos rótulos (réguas invisíveis), não pelo transbordo da barra:
      // assim a posição antiga da pílula, um giro de tela ou o texto ampliado não enganam a conta.
      const available =
        nav.clientWidth - parseFloat(navStyle.paddingLeft) - parseFloat(navStyle.paddingRight);
      const gap = parseFloat(navStyle.columnGap) || 0;
      const need = (kind: "long" | "short") =>
        items.reduce((sum, item) => {
          const style = getComputedStyle(item);
          const ruler =
            item.querySelector<HTMLElement>(`[data-measure="${kind}"]`) ??
            item.querySelector<HTMLElement>('[data-measure="short"]');
          return (
            sum +
            (ruler?.getBoundingClientRect().width ?? 0) +
            parseFloat(style.paddingLeft) +
            parseFloat(style.paddingRight)
          );
        }, 0) +
        gap * (items.length - 1);
      const level = need("long") <= available + 0.5 ? 0 : need("short") <= available + 0.5 ? 1 : 2;
      if (level !== navLevel) {
        setNavLevel(level);
        return;
      }
      const pill = nav.querySelector<HTMLElement>(".app-mobile-nav-indicator");
      const button = items[activeNavIndex];
      // Sem aba ativa (Conta ou Avisos, abertos pelo topo), a pílula some onde está; ao voltar,
      // aparece direto no lugar, sem deslizar de onde estava.
      const appearing = navLastActive.current < 0 && activeNavIndex >= 0;
      navLastActive.current = activeNavIndex;
      if (!pill || !button) return;
      const next = {
        x: button.offsetLeft - pill.offsetLeft,
        width: button.offsetWidth,
      };
      if (appearing) setNavPillAnimated(false);
      setNavPill((prev) => (prev && prev.x === next.x && prev.width === next.width ? prev : next));
      frame = requestAnimationFrame(() => setNavPillAnimated(true));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    buttons().forEach((button) => observer.observe(button));
    // As réguas mudam de tamanho com o idioma, a fonte que termina de carregar e o texto ampliado.
    nav.querySelectorAll("[data-measure]").forEach((ruler) => observer.observe(ruler));
    // A fonte do rótulo pode chegar depois da primeira medida.
    void document.fonts?.ready.then(measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
    // O modo de cantos (raio da pílula) pode chegar depois da primeira medida, sem mudar tamanho.
  }, [
    primeiraCargaPronta,
    shopId,
    nomeHorarios,
    activeNavIndex,
    navItems.length,
    navLevel,
    isPhone,
    shopSettings.corner_style,
  ]);
  const nomeDoCabecalho = nomeDaMarca(
    shopSettings.display_name?.trim() || shopName || t("cust.shopFallback"),
    shopSettings.brand_name_case,
  );
  const brandStyle = brandVariables(
    shopSettings.primary_color,
    shopSettings.accent_color,
    shopSettings.font_family,
    shopSettings.custom_font_url,
    shopSettings.header_font_weight,
    shopSettings.header_font_style,
    shopSettings.corner_style,
  );

  // Sem barbearia aberta, o slogan padrão ("Club & Lounge") não é de ninguém: some.
  const showTagline = Boolean(shopSettings.tagline) && !noShop;

  const timeGrid = (
    <TimeGrid
      visualAgenda
      state={gridState}
      error={slotsError}
      onRetry={() => setAvailabilityVersion((v) => v + 1)}
      slots={availableSlots}
      selectedIso={selectedSlot ? selectedSlotAt : null}
      onSelect={selecionarHorario}
      timeZone={shopTimeZone}
      currentIso={
        rescheduleRow &&
        shopDateKey(new Date(rescheduleRow.starts_at), shopTimeZone) === selectedDay
          ? new Date(rescheduleRow.starts_at).toISOString()
          : null
      }
      mayOpen={mayOpenStarts(mayOpenWaits).map(({ iso, waitId }) => ({
        iso,
        onClick: () => scrollToStep(`wait-${waitId}`),
      }))}
      disabled={bookingBusy}
      empty={{
        closed: closedWeekdays?.has(weekdayForDateKey(selectedDay)) ?? false,
        nextDay: nextOpenDay
          ? {
              label: dayChipLabel(nextOpenDay),
              onClick: () => pickDay(nextOpenDay),
            }
          : null,
        onChangeStaff:
          !anyAvailable && !profissionalFixo && staffChoices.length > 1
            ? () => orientar("va-equipe")
            : null,
      }}
      notice={
        slotGone && selectedSlotAt ? (
          <Notice
            tone="warning"
            title={
              selectedStaff && !anyAvailable
                ? t("booking.slotGone", {
                    time: slotLabel(selectedSlotAt).time,
                    name: selectedStaff.display_name,
                  })
                : t("booking.slotGoneAny", {
                    time: slotLabel(selectedSlotAt).time,
                  })
            }
          />
        ) : pickedSlotLost ? (
          <Notice
            tone="warning"
            title={t(
              pickedSlotLost === "past" ? "booking.pickedSlotPast" : "booking.pickedSlotFar",
            )}
          />
        ) : null
      }
    />
  );
  const repeatPicker = selectedSlot && canRepeat && chosenSlot && (
    <RepeatPicker
      value={repeatChoice}
      onChange={(value) => {
        if (value === "once") {
          setRepeatEnabled(false);
          return;
        }
        setRepeatEnabled(true);
        if (value === "weekday") setRepeatKind("weekday");
        else {
          setRepeatKind("interval_days");
          setRepeatInterval(value === "15" ? 15 : 21);
        }
      }}
      startKey={selectedDay}
      horizonDays={shopSettings.booking_horizon_days}
      timeLabel={chosenSlot.time}
      timeZone={shopTimeZone}
      disabled={bookingBusy}
    />
  );
  // Meus agendamentos: o que pede ação e a fila (coluna da direita no computador; antes da lista
  // no celular e no tablet) e os filtros (na linha do título fora do celular).
  const reservationsAside = (
    <>
      <AttentionList
        title={t("home.attention.title")}
        items={attentionItems.filter((item) => !item.id.startsWith("offer-"))}
        headingLevel="h3"
      />

      <WaitingCards
        controller={waiting}
        mode="mine"
        staff={staff}
        timeZone={shopTimeZone}
        onChanged={() => setAppointmentVersion((v) => v + 1)}
      />
    </>
  );
  const reservationFilters = (
    <ReservationFilters
      value={reservationFilter}
      counts={reservationCounts}
      onChange={setReservationFilter}
      compact={!isPhone}
    />
  );
  const shopNote = shopSettings.booking_instructions && (
    <p className="flex items-start gap-2 rounded-xl border border-border bg-background/60 p-3 text-sm">
      <StoreIcon className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
      <span className="min-w-0">
        <span className="sr-only">{t("booking.shopNoteAria")}: </span>
        {shopSettings.booking_instructions}
      </span>
    </p>
  );

  const acaoDeFavorito =
    !demo &&
    regras.data &&
    (regras.data.manual || staffAssignmentMode === "favorite_then_pick") &&
    selectedStaff &&
    (staffChosen || profissionalFixo) &&
    !aceite &&
    selectedStaff.id !== favoriteStaffId ? (
      <button
        type="button"
        className="action-button min-h-11"
        disabled={salvandoFavorito || bookingBusy}
        onClick={() => void salvarFavorito()}
      >
        <StarIcon className="size-4" aria-hidden />
        {t("booking.salvarFavorito")}
      </button>
    ) : null;

  const avisosDaReserva = (
    <>
      {bookingError && bookingError !== "prazo.fim" && (
        <Notice
          tone="danger"
          title={bookingError}
          action={{
            label: t("booking.refreshTimes"),
            icon: RefreshCw,
            onClick: refreshTimes,
          }}
        />
      )}
      {bookingUncertain && (
        <Notice
          tone="pending"
          title={t("booking.uncertainTitle")}
          action={{
            label: t(variosHorarios ? "booking.track" : "booking.trackOne"),
            icon: CalendarCheckIcon,
            onClick: () => {
              setReservationFilter("upcoming");
              setTab("reservas");
            },
          }}
        >
          {t("booking.uncertainHint", { aba: nomeHorarios })}
        </Notice>
      )}
    </>
  );

  if (!primeiraCargaPronta || (!shopId && catalogLoading) || escolhendoInicio) return <Abertura />;
  if (!shopId && catalogError) {
    return <Abertura erro={catalogError} tentar={() => setCatalogRevision((v) => v + 1)} />;
  }
  return (
    <WorkspaceFrame
      data-site-cliente={siteCliente || undefined}
      className={`arena-workspace customer-workspace bg-background text-foreground font-sans selection:bg-primary/20 transition-colors duration-300 ${brandFontScopeClass(shopSettings.font_scope)} ${brandCornerClass(shopSettings.corner_style)} ${shopSettings.floating_chrome ? "brand-chrome-floating" : ""}`}
      style={brandStyle as React.CSSProperties}
    >
      <BrandRootVariables vars={brandStyle} />
      {!demo && shopId && tab === "agenda" && !rescheduleId && (
        <Medicao key={shopId} loja={shopId} slug={directBarberSlug} agenda />
      )}
      <FontesDaPagina
        familia={shopSettings.font_family}
        peso={shopSettings.header_font_weight}
        estilo={shopSettings.header_font_style}
        url={shopSettings.custom_font_url}
        faces={shopSettings.custom_font_faces}
      />
      <PasswordChangeGate userId={userId} disabled={Boolean(demoShopId)} />
      <TermsUpdateGate userId={userId} disabled={Boolean(demoShopId)} />
      <CancellationDialog
        open={!!cancelTarget}
        busy={appointmentBusy !== null}
        reason={cancelReason}
        summary={cancelTarget ? describeAppointment(cancelTarget) : null}
        details={
          cancelTarget ? (
            <AppointmentTicket
              variant="mini"
              data={ticketFor(cancelTarget)}
              now={bookingNow}
              timeZone={shopTimeZone}
            />
          ) : null
        }
        error={cancelTarget ? appointmentsError : null}
        onReason={setCancelReason}
        onCancel={() => {
          setCancelTarget(null);
          setCancelReason("");
          setAppointmentsError(null);
        }}
        onConfirm={() => void cancelAppointment()}
      />
      <StopRepeatDialog
        open={!!stopSeriesTarget}
        dates={stopSeriesDates}
        timeZone={shopTimeZone}
        errorText={demo ? t("bookings.repeatDemo") : t("bookings.repeatStopError")}
        onKeep={() => setStopSeriesTarget(null)}
        onConfirm={() => (stopSeriesTarget ? stopSeries(stopSeriesTarget) : undefined)}
      />
      <ShopJoinDialog
        open={joinOpen}
        shopName={joinShopName || t("cust.thisShop")}
        busy={joinBusy}
        error={joinError}
        ownTeam={joinOwnTeam}
        onConfirm={() => void confirmShopJoin()}
        onDismiss={dismissShopJoin}
      />
      <svg width="0" height="0" className="absolute pointer-events-none">
        <defs>
          {/*
            BACKUP — os gradientes prata e holográfico usavam classes dark:stop para
            trocar suas cores no tema escuro. As classes foram removidas para que os
            gradientes dos níveis sejam idênticos nos dois modos.
          */}
          <linearGradient id="silver-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#000000" />
            <stop offset="30%" stopColor="#404040" />
            <stop offset="60%" stopColor="#808080" />
            <stop offset="100%" stopColor="#404040" />
          </linearGradient>
          <linearGradient id="bronze-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFCBA4" />
            <stop offset="40%" stopColor="#CD7F32" />
            <stop offset="70%" stopColor="#8B4513" />
            <stop offset="100%" stopColor="#FFCBA4" />
          </linearGradient>
          <linearGradient id="gold-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFE29F" />
            <stop offset="35%" stopColor="#D4AF37" />
            <stop offset="75%" stopColor="#8A6623" />
            <stop offset="100%" stopColor="#FFE29F" />
          </linearGradient>
          <linearGradient id="hologram-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#050505" />
            <stop offset="10%" stopColor="#0d0d0d" />
            <stop offset="30%" stopColor="#B3E5FC" />
            <stop offset="45%" stopColor="#4FC3F7" />
            <stop offset="60%" stopColor="#F8BBD0" />
            <stop offset="75%" stopColor="#FFF9C4" />
            <stop offset="90%" stopColor="#4FC3F7" />
            <stop offset="100%" stopColor="#050505" />
          </linearGradient>
          <linearGradient id="loyalty-card-silver-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--loyalty-silver-1)" />
            <stop offset="48%" stopColor="var(--loyalty-silver-2)" />
            <stop offset="100%" stopColor="var(--loyalty-silver-3)" />
          </linearGradient>
          <linearGradient id="loyalty-card-bronze-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--loyalty-bronze-1)" />
            <stop offset="48%" stopColor="var(--loyalty-bronze-2)" />
            <stop offset="100%" stopColor="var(--loyalty-bronze-3)" />
          </linearGradient>
          <linearGradient id="loyalty-card-gold-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--loyalty-gold-1)" />
            <stop offset="48%" stopColor="var(--loyalty-gold-2)" />
            <stop offset="100%" stopColor="var(--loyalty-gold-3)" />
          </linearGradient>
          <linearGradient id="loyalty-card-hologram-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--loyalty-hologram-1)" />
            <stop offset="30%" stopColor="var(--loyalty-hologram-2)" />
            <stop offset="65%" stopColor="var(--loyalty-hologram-3)" />
            <stop offset="100%" stopColor="var(--loyalty-hologram-4)" />
          </linearGradient>
        </defs>
      </svg>
      {/* Header */}
      <header className="workspace-header-grid brand-header sticky top-0 z-30 bg-card border-b border-border/50 p-4 flex items-center justify-between gap-2 max-[359px]:gap-1 max-[359px]:px-3">
        <div className="marca-da-barbearia flex-1">
          {shopSettings.logo_url ? (
            <span
              className="brand-header-logo-wrap quadro-logo-loja"
              style={
                shopSettings.logo_background_color
                  ? { backgroundColor: shopSettings.logo_background_color }
                  : undefined
              }
            >
              <img src={enderecoPublicoDaLogo(shopSettings.logo_url)} alt="" />
            </span>
          ) : (
            <span
              className="brand-header-logo-wrap quadro-logo-loja brand-header-logo-fallback"
              style={
                shopSettings.logo_background_color
                  ? { backgroundColor: shopSettings.logo_background_color }
                  : undefined
              }
            >
              <SeloBarbearia
                lojaId={shopId}
                tema={shopSettings}
                nome={nomeDoCabecalho}
                tamanho={44}
              />
            </span>
          )}
          <div className="@container flex min-w-0 flex-1 flex-col justify-center">
            <h1 className="nome-da-barbearia brand-header-title text-sm font-bold leading-tight tracking-tight">
              {nomeDoCabecalho}
            </h1>
            {/* Onde estou "como quem": quem tem outro ambiente vê o selo "Cliente" no lugar do
                slogan; conta só de cliente continua igual. */}
            {myAreas.length > 0 ? (
              <BookingBadge
                size="sm"
                tone={CUSTOMER_META.tone}
                icon={CUSTOMER_META.icon}
                label={t(CUSTOMER_META.label)}
                className="mt-1 self-start"
              />
            ) : (
              showTagline && (
                <p className="mt-1 hidden truncate text-[11px] font-medium text-primary @min-[5.5rem]:block">
                  {shopSettings.tagline}
                </p>
              )
            )}
          </div>
        </div>

        <div className="workspace-header-actions flex shrink-0 items-center gap-1 max-[359px]:gap-0.5 sm:gap-2">
          {device === "computador" && tab !== "agenda" && !noShop && (
            <button
              type="button"
              className="action-button action-confirm"
              onClick={() => setTab("agenda")}
            >
              <Calendar size={18} aria-hidden />
              {t("nav.book")}
            </button>
          )}
          {/* Abaixo de 260 px (zoom alto) não cabem todos os botões: o da conta, única entrada
              para a conta, fica; o do tema sai (o app segue o tema do aparelho). */}
          <ThemeToggle className="max-[259px]:hidden" />
          <button
            type="button"
            onClick={() => setTab("notifications")}
            aria-label={
              unreadNotifications > 0
                ? t(unreadNotifications === 1 ? "nav.noticesUnreadOne" : "nav.noticesUnreadMany", {
                    count: unreadNotifications,
                  })
                : t("nav.notices")
            }
            aria-current={tab === "notifications" ? "page" : undefined}
            className={`app-icon-button relative ${tab === "notifications" ? "app-nav-current" : ""}`}
          >
            <Bell size={20} />
            <span aria-hidden className="absolute -right-1 -top-1">
              <CountBadge
                count={unreadNotifications}
                tone="danger"
                max={9}
                className="ring-2 ring-[color:var(--app-header-surface)]"
              />
            </span>
          </button>

          {headerActions}
          {demoChrome ? (
            <>
              <DemoAccountMenu onViewProfile={() => setTab("perfil")} current={tab === "perfil"} />
              <DemoRoleSelector />
            </>
          ) : myAreas.length > 0 && account ? (
            <CustomerAccountMenu
              name={customerName || account.user.email || t("cust.customerFallback")}
              email={account.user.email}
              areas={myAreas}
              current={tab === "perfil"}
              onOpenAccount={() => setTab("perfil")}
            />
          ) : (
            <button
              type="button"
              aria-label={t("nav.myAccount")}
              aria-current={tab === "perfil" ? "page" : undefined}
              onClick={() => setTab("perfil")}
              className={`app-icon-button ${tab === "perfil" ? "app-nav-current" : ""}`}
            >
              <User size={20} />
            </button>
          )}
        </div>
      </header>

      {shopSwitch.overlay}
      {/* Main Viewport */}
      <main
        ref={mainRef}
        className={`p-4 max-w-xl mx-auto ${
          // Abas que usam a largura larga de leitura no computador (styles.css, --app-read-width).
          tab === "dashboard" ||
          tab === "agenda" ||
          tab === "perfil" ||
          tab === "esportes" ||
          tab === "pontos" ||
          tab === "reservas" ||
          tab === "notifications"
            ? "customer-main-wide"
            : ""
        }`}
      >
        <PwaInstallBanner />
        <div key={tab} className="mb-panel">
          {/* Veio de uma recusa do painel ou da plataforma: diz o motivo, uma vez. */}
          {refusal && (
            <Notice
              tone={REFUSAL_TONE[refusal]}
              title={t(REFUSAL_TEXT[refusal].title)}
              onDismiss={dismissRefusal}
              className="mb-4"
            >
              {t(REFUSAL_TEXT[refusal].body)}
            </Notice>
          )}
          {tab === "perfil" && (
            <CustomerProfile
              shopId={shopId}
              userId={userId}
              onSaved={setCustomerName}
              focusWhatsapp={whatsappFocus}
              focusGroup={groupFocus}
            >
              <CustomerRhythm
                shopId={shopId}
                visits={shopAppointments
                  .filter((row) => row.status === "completed")
                  .map((row) => row.starts_at)}
                upcoming={nextAppointment?.starts_at ?? null}
                timeZone={shopTimeZone}
                now={homeNow}
                onOpenBookings={openBookings}
                onBook={(dayKey) => {
                  if (dayKey && bookingDayKeys.includes(dayKey)) setSelectedDay(dayKey);
                  if (lastCompleted) bookAgain(lastCompleted);
                  else setTab("agenda");
                }}
              />
            </CustomerProfile>
          )}
          {tab === "pontos" &&
            (loyaltyOn ? (
              <PointsHistory
                userId={userId}
                shopId={shopId}
                refreshKey={pointsVersion}
                appointments={appointmentContext}
                now={homeNow}
                timeZone={shopTimeZone}
                onBack={() => setTab("dashboard")}
                summary={
                  <MemberCard
                    variant="summary"
                    name={customerName || t("cust.customerFallback")}
                    program={loyaltyProgram}
                    points={points}
                    lifetimePoints={lifetimePoints}
                    onOpenClub={() => setShowVipInfo(true)}
                  />
                }
              >
                <CustomerRewards
                  program={loyaltyProgram}
                  points={points}
                  pending={pendingRedemptions}
                  now={homeNow}
                  onChanged={() => setPointsVersion((value) => value + 1)}
                />
              </PointsHistory>
            ) : (
              <div className="space-y-5">
                <CustomerPageHeader
                  icon={ReceiptText}
                  title={t("points.title")}
                  onBack={() => setTab("dashboard")}
                />
                <EmptyState
                  tone="gift"
                  title={t("rewards.clubOffTitle")}
                  description={t("rewards.clubOffText")}
                />
              </div>
            ))}
          {tab === "dashboard" && (
            // Início em faixas: (1) o que pede ação, (2) o próximo horário, (3) o cartão de
            // membro. A partir de 768 px, duas colunas de verdade (SplitLayout; a largura das
            // colunas por faixa está em src/styles/cliente.css): o que acontece à esquerda e o
            // cartão de membro fixo à direita. Sem clube ou sem barbearia, uma coluna só.
            <HomeLayout
              aside={
                loyaltyOn && !noShop ? (
                  <MemberCard
                    name={customerName || t("cust.customerFallback")}
                    program={loyaltyProgram}
                    points={points}
                    lifetimePoints={lifetimePoints}
                    pending={pendingRedemptions}
                    onOpenRewards={openRewards}
                    onOpenHistory={() => setTab("pontos")}
                    onOpenClub={() => setShowVipInfo(true)}
                  />
                ) : null
              }
            >
              <div className="mb-stagger min-w-0 space-y-4">
                <ProfileSetup
                  userId={userId}
                  disabled={Boolean(demoShopId)}
                  onNameSaved={setCustomerName}
                />

                {noShop && !directShopSlug && (
                  <AskShopLink
                    onOpen={shopSwitch.go}
                    initialError={directShopMissing ? t("cust.askLink.notFound") : null}
                  />
                )}
                <AttentionList
                  title={t("home.attention.title")}
                  items={attentionItems}
                  headingLevel="h2"
                />
                {waiting.error && waitOffers.length > 0 && (
                  <Notice tone="danger" title={waiting.error} />
                )}
                {!attentionCoversVisit && !noShop && (
                  <NextVisitCard
                    cancelledAt={!nextAppointment ? nearestShopCancelled?.starts_at : undefined}
                    loading={appointmentsLoading}
                    error={appointmentsError}
                    onRetry={() => setAppointmentVersion((version) => version + 1)}
                    now={homeNow}
                    timeZone={shopTimeZone}
                    visit={
                      nextAppointment
                        ? {
                            ...ticketFor(nextAppointment),
                            status: nextAppointment.status,
                          }
                        : null
                    }
                    moreCount={Math.max(0, upcomingAppointments.length - 1)}
                    onDetails={
                      nextAppointment
                        ? () => revealReservation(nextAppointment, "home")
                        : openBookings
                    }
                    onMore={openBookings}
                    manage={
                      nextAppointment && Date.parse(nextAppointment.starts_at) > +homeNow
                        ? {
                            busy: appointmentBusy !== null,
                            onReschedule: () => beginReschedule(nextAppointment),
                            onCancel: () => setCancelTarget(nextAppointment),
                          }
                        : undefined
                    }
                    onBook={() => setTab("agenda")}
                    repeat={
                      lastCompleted && lastCompleted.service && lastCompleted.staff
                        ? {
                            service: lastCompleted.service.name,
                            staff: lastCompleted.staff.display_name,
                            onClick: () => bookAgain(lastCompleted),
                          }
                        : null
                    }
                  />
                )}
                {!demo && shopId && userId && nextAppointment && (
                  <MeusProdutos loja={shopId} usuario={userId} agendamento={nextAppointment.id} />
                )}
                <SurveyCard
                  enabled={shopSettings.survey_program_enabled}
                  appointments={appointmentContext}
                  timeZone={shopTimeZone}
                />
              </div>
            </HomeLayout>
          )}

          {tab === "agenda" && (
            <div className="booking-flow agenda-conta space-y-4">
              <div className="workspace-section-title app-section-title">
                <WorkspaceHeading>
                  {rescheduleTitle ? <CalendarClock /> : <Calendar />}
                  <h2>{rescheduleTitle ? t("booking.titleReschedule") : t("booking.title")}</h2>
                </WorkspaceHeading>
              </div>
              {!demo && !rescheduleId && shopId && userId && !combinado && (
                <PedidoEncaixe
                  loja={shopId}
                  cliente={userId}
                  servico=""
                  profissional=""
                  dia={firstBookingDay}
                  ultimoDia={firstBookingDay}
                  nome=""
                  somenteAtivo
                />
              )}
              {noShop ? (
                // Sem barbearia: o link da loja é o único caminho (sem busca de lojas).
                <div className="mx-auto max-w-xl">
                  <AskShopLink
                    onOpen={shopSwitch.go}
                    initialError={directShopMissing ? t("cust.askLink.notFound") : null}
                  />
                </div>
              ) : joinDeclined && !shopId ? (
                <EmptyState
                  variant="plain"
                  tone="store"
                  title={t("conta.join.notYet", { shop: joinDeclined.name || t("cust.thisShop") })}
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        setJoinShopRef(joinDeclined.ref);
                        setJoinShopName(joinDeclined.name);
                        setJoinError(null);
                        setJoinOpen(true);
                      }}
                      className="action-button action-confirm"
                    >
                      <Plus aria-hidden />
                      {t("conta.join.enter")}
                    </button>
                  }
                />
              ) : bookingDone ? (
                <div className="mx-auto max-w-xl">
                  <BookingDone
                    variosHorarios={variosHorarios}
                    title={
                      bookingDone.rescheduled ? t("booking.rescheduled") : t("booking.reserved")
                    }
                    data={bookingDone.ticket}
                    previous={bookingDone.previous}
                    repeatLabel={bookingDone.repeatLabel}
                    now={bookingNow}
                    timeZone={shopTimeZone}
                    onSeeBookings={() => {
                      setReservationFilter("upcoming");
                      setTab("reservas");
                    }}
                    onAnother={() => {
                      setBookingDone(null);
                      setBookingError(null);
                      setAgainMissing(null);
                      orientar(profissionalFixo ? "va-servicos" : "va-equipe");
                    }}
                  />
                  {outsideDemo && emDominioDeLoja() && shopId && directShopSlug && <AtivarChave />}
                </div>
              ) : (
                <div className="space-y-3">
                  {!rescheduleId && semHorario && (
                    <>
                      <ProfileSetup
                        userId={userId}
                        disabled={Boolean(demoShopId)}
                        onNameSaved={setCustomerName}
                      />
                      <AttentionList
                        title={t("home.attention.title")}
                        items={attentionItems}
                        headingLevel="h3"
                      />
                      {waiting.error && waitOffers.length > 0 && (
                        <Notice tone="danger" title={waiting.error} />
                      )}
                    </>
                  )}
                  {rescheduleRow && (
                    <RescheduleFromTo
                      original={ticketFor(rescheduleRow)}
                      next={chosenSlot}
                      now={bookingNow}
                      timeZone={shopTimeZone}
                      disabled={bookingBusy}
                      onBack={() => {
                        setRescheduleId(null);
                        setSelectedSlotAt(null);
                        setBookingError(null);
                        setBookingUncertain(false);
                      }}
                    />
                  )}
                  {catalogLoading && (
                    <BookingLoading variant="cards" count={2} label={t("booking.loadingCatalog")} />
                  )}
                  {catalogError && (
                    <Notice
                      tone="danger"
                      title={catalogError}
                      action={{
                        label: t("visual.retry"),
                        icon: RotateCcw,
                        onClick: () => setCatalogRevision((v) => v + 1),
                      }}
                    />
                  )}

                  {!revisaoPronta && avisosDaReserva}
                  {againMissing?.staff !== undefined && !profissionalFixo && (
                    <Notice
                      tone="warning"
                      role="none"
                      title={
                        againMissing.staff
                          ? t("booking.againStaffGone", { name: againMissing.staff })
                          : t("booking.againStaffGoneAny")
                      }
                    />
                  )}
                  {!catalogLoading && !catalogError && (
                    <fieldset
                      className="va va-cliente"
                      disabled={bookingBusy}
                      aria-busy={bookingBusy}
                      aria-label={t(rescheduleTitle ? "booking.titleReschedule" : "booking.title")}
                    >
                      {profissionalFixo && selectedStaff && (
                        <BookingProfessionalCard
                          name={selectedStaff.display_name}
                          photo={selectedStaff.avatar_url}
                          seed={selectedStaff.id}
                        />
                      )}
                      {vitrineAtual?.landing.enabled &&
                        vitrineAtual.landing.show_hours &&
                        vitrineAtual.hours.length > 0 && (
                          <Expediente data={vitrineAtual} hora={horaDaLoja} />
                        )}
                      <div className="agenda-publica">
                        <div className="painel">
                          <PainelEquipe
                            equipe={staffChoices.map(({ m }) => ({
                              profissional: m.id,
                              pessoa: m.display_name,
                              foto: m.avatar_url ?? null,
                              bio: null,
                            }))}
                            fixo={profissionalFixo ? directBarberSlug : undefined}
                            selecionado={equipeConfirmada ? selectedStaff?.id : undefined}
                            sugerido={
                              sugerirEquipe && !equipeConfirmada ? pickedStaff?.id : undefined
                            }
                            favorito={favoriteStaffId}
                            exibirLista={staffView === "list"}
                            alterarLista={(lista) => changeStaffView(lista ? "list" : "grid")}
                            servico={servicoConfirmado ? selectedServiceId : undefined}
                            marcar={(id) => {
                              if (profissionalFixo) return;
                              if (!id || (equipeConfirmada && selectedStaff?.id === id)) {
                                limparProfissional();
                                return;
                              }
                              const escolha = staffChoices.find(({ m }) => m.id === id);
                              if (escolha) pickStaff(escolha.i);
                            }}
                            complemento={
                              <>
                                {!profissionalFixo && !staffChoices.length && (
                                  <EmptyState
                                    variant="plain"
                                    tone="people"
                                    title={t("booking.noStaff")}
                                  />
                                )}
                                {!profissionalFixo &&
                                  !manual &&
                                  (staffAssignmentMode === "random_available" ||
                                    staffAssignmentMode === "favorite_then_pick") && (
                                    <button
                                      type="button"
                                      className="toda"
                                      aria-pressed={anyAvailable}
                                      onClick={anyAvailable ? limparProfissional : pickAnyStaff}
                                    >
                                      <span>
                                        <strong className="block">{t("booking.anyStaff")}</strong>
                                        <small>
                                          {nomeDoFavorito
                                            ? t("booking.anyStaffFavorite", {
                                                name: nomeDoFavorito,
                                              })
                                            : t("booking.anyStaffHint")}
                                        </small>
                                      </span>
                                      {anyAvailable ? <Check /> : <ChevronRight />}
                                    </button>
                                  )}
                                {acaoDeFavorito}
                                {favoriteSaved && (
                                  <Notice
                                    tone="success"
                                    icon={StarIcon}
                                    title={t("booking.favoriteSaved", { name: favoriteSaved })}
                                  />
                                )}
                              </>
                            }
                          />
                          <ServicosAgenda
                            servicos={servicosVisiveis.map((item) => ({
                              ...item,
                              ...(profissionalDoCatalogo &&
                                termsFor(serviceTerms, profissionalDoCatalogo.id, item)),
                            }))}
                            selecionado={servicoConfirmado ? selectedServiceId : undefined}
                            sugerido={sugerirServico ? selectedServiceId : undefined}
                            dinheiro={formatMoney}
                            descricao
                            grade={
                              servicosVisiveis.length > SHORT_CHOICE_LIST && serviceView === "grid"
                            }
                            controle={
                              servicosVisiveis.length > SHORT_CHOICE_LIST && (
                                <CatalogViewToggle
                                  viewMode={serviceView}
                                  onViewMode={changeServiceView}
                                />
                              )
                            }
                            aviso={
                              !servicosVisiveis.length ? (
                                <EmptyState
                                  variant="plain"
                                  tone="scissors"
                                  title={t("booking.noServices")}
                                />
                              ) : (
                                againMissing?.service !== undefined && (
                                  <Notice
                                    tone="warning"
                                    role="none"
                                    title={
                                      againMissing.service
                                        ? t("booking.againServiceGone", {
                                            name: againMissing.service,
                                          })
                                        : t("booking.againServiceGoneAny")
                                    }
                                  />
                                )
                              )
                            }
                            escolher={(id) => {
                              if (!id) {
                                limparServico();
                                return;
                              }
                              pickService(services.findIndex((s) => s.id === id));
                            }}
                          >
                            <ProximoHorario
                              vagas={vagasAtalho}
                              estado={
                                !servicoConfirmado
                                  ? "geral"
                                  : !equipeConfirmada
                                    ? "profissional"
                                    : gridState === "error"
                                      ? "erro"
                                      : gridState === "loading"
                                        ? "carregando"
                                        : "grade"
                              }
                              dia={selectedDay}
                              hoje={firstBookingDay}
                              habitual={habitual}
                              horaAtalho={horaAtalho}
                              proximo={escolherAtalho}
                              atualizar={refreshTimes}
                            />
                          </ServicosAgenda>
                          <DatasAgenda
                            datas={bookingDayKeys}
                            dia={selectedDay}
                            hoje={firstBookingDay}
                            fechados={closedWeekdays}
                            mudarDia={pickDay}
                            limpar={limparAgenda}
                          >
                            {bookingError === "prazo.fim" && <PrazoEncerrado />}
                            {timeGrid}
                            {!demo &&
                              !rescheduleId &&
                              shopId &&
                              userId &&
                              selectedStaff?.booking_slug &&
                              selectedService &&
                              combinado &&
                              !anyAvailable &&
                              !selectedSlot &&
                              (gridState === "ready" || gridState === "empty") && (
                                <PedidoEncaixe
                                  loja={shopId}
                                  cliente={userId}
                                  servico={selectedService.id}
                                  profissional={selectedStaff.booking_slug}
                                  dia={selectedDay}
                                  ultimoDia={bookingDayKeys[bookingDayKeys.length - 1]}
                                  nome={`${selectedService.name} · ${selectedStaff.display_name}`}
                                />
                              )}
                          </DatasAgenda>
                        </div>
                      </div>
                      {equipeConfirmada && servicoConfirmado && mayOpenWaits.length > 0 && (
                        <WaitingCards
                          controller={{ ...waiting, waits: mayOpenWaits }}
                          mode="opportunities"
                          staff={staff}
                          service={bookingService ?? undefined}
                          timeZone={shopTimeZone}
                          day={selectedDay}
                          onChanged={() => setTab("reservas")}
                        />
                      )}
                      {revisaoPronta && selectedSlot && bookingService && chosenSlot && (
                        <section
                          className="va-etapa revisao-cliente"
                          id="va-resumo"
                          aria-label={t("booking.summaryAria")}
                        >
                          <div className="agenda-publica">
                            <div className="final">
                              <FichaAgenda
                                foto={
                                  anyAvailable || profissionalFixo
                                    ? null
                                    : selectedStaff?.avatar_url
                                }
                                servico={bookingService.name}
                                icone={bookingService.icon}
                                profissional={
                                  anyAvailable
                                    ? t("booking.anyStaff")
                                    : (selectedStaff?.display_name ?? t("booking.staff"))
                                }
                                preco={formatMoney(reviewPriceCents ?? bookingService.price_cents)}
                                dia={selectedDay}
                                hora={chosenSlot.time}
                                duracao={bookingService.duration_minutes}
                              />
                            </div>
                          </div>
                          {!demo &&
                            (prazoValido ? (
                              <Contagem
                                key={prazoValido.id}
                                prazo={prazoValido}
                                encerrar={() => {
                                  if (!bookingLock.current) encerrarPrazo(true);
                                }}
                                liberar={bookingBusy ? undefined : () => encerrarPrazo()}
                              />
                            ) : (
                              <p role="status">{t("prazo.validando")}</p>
                            ))}
                          <Ofertas
                            selecao={produtos}
                            preco={reviewPriceCents ?? bookingService.price_cents}
                            ocupado={bookingBusy}
                            serie={repeatEnabled}
                          />
                          {repeatPicker}
                          {shopNote}
                          {avisosDaReserva}
                          <div className="agenda-publica">
                            <button
                              type="button"
                              className="principal w-full"
                              disabled={bookingBusy || slotsLoading || (!demo && !prazoValido)}
                              onClick={() => void confirmBooking()}
                            >
                              <bookingButton.icon aria-hidden />
                              {bookingButton.label}
                            </button>
                          </div>
                        </section>
                      )}
                    </fieldset>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === "reservas" && (
            // Reservas: título → o que pede ação (Precisa de você, lista de espera) → filtros →
            // tickets agrupados por quando acontecem. No tablet e no computador os filtros ficam
            // na linha do título; a partir de 1024 px o que pede ação e "Minha fila" vão para a
            // coluna da direita e os tickets ocupam a largura em grade (ver src/styles/cliente.css).
            <div className="customer-reservas space-y-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {/* Fora do celular os filtros dividem a linha com o título: o título não encolhe abaixo de
                    16rem (os filtros descem para a linha de baixo quando não cabem). */}
                <div className="workspace-section-title app-section-title min-w-0 flex-1 tablet:min-w-[16rem]">
                  <WorkspaceHeading>
                    <Clock3 />
                    <h2>{nomeHorarios}</h2>
                  </WorkspaceHeading>
                </div>
                {!isPhone && reservationFilters}
                {!demo && (
                  <div className="flex items-center gap-2">
                    {appointmentsUpdatedAt && (
                      <span className="text-xs text-muted-foreground" aria-live="polite">
                        {appointmentsRefreshing
                          ? t("bookings.checking")
                          : t("bookings.updatedAt", {
                              time: new Date(appointmentsUpdatedAt).toLocaleTimeString(intlLocale, {
                                hour: "2-digit",
                                minute: "2-digit",
                              }),
                            })}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={t("bookings.refresh")}
                      title={t("bookings.refresh")}
                      disabled={appointmentsRefreshing || !!appointmentBusy}
                      onClick={() => setAppointmentVersion((version) => version + 1)}
                      className="grid size-11 place-items-center rounded-xl border border-border bg-card text-foreground transition hover:border-primary/40 disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`size-5 ${appointmentsRefreshing ? "motion-safe:animate-spin" : ""}`}
                        aria-hidden
                      />
                    </button>
                  </div>
                )}
              </div>
              <ReservationsLayout aside={reservationsAside}>
                {isPhone && reservationFilters}
                {appointmentsError && !cancelTarget && (
                  <Notice
                    tone="danger"
                    title={appointmentsError}
                    action={{
                      label: t("visual.retry"),
                      icon: RotateCcw,
                      onClick: () => setAppointmentVersion((version) => version + 1),
                    }}
                  />
                )}
                {appointmentsNotice && !appointmentsError && (
                  <Notice
                    tone={rescheduleBlockedNotice ? "info" : "success"}
                    title={appointmentsNotice}
                    onDismiss={() => {
                      setAppointmentsNotice(null);
                      setNoticeShowsCancelled(false);
                    }}
                    action={
                      noticeShowsCancelled && reservationFilter !== "cancelled"
                        ? {
                            label: t("bookings.seeCancelled"),
                            icon: XCircle,
                            onClick: () => setReservationFilter("cancelled"),
                          }
                        : undefined
                    }
                  />
                )}
                {focusMissing && (
                  <Notice
                    tone="neutral"
                    icon={BellRing}
                    title={t("bookings.noticeMissing")}
                    onDismiss={() => setFocusMissing(false)}
                  />
                )}
                {appointmentsLoading ? (
                  <BookingLoading variant="cards" count={2} label={t("bookings.loading")} />
                ) : visibleReservations.length === 0 &&
                  appointmentsError ? null : visibleReservations.length === 0 ? (
                  <EmptyState
                    tone={reservationFilter === "upcoming" ? "calendar" : "search"}
                    title={
                      reservationFilter === "upcoming"
                        ? t("bookings.emptyUpcoming")
                        : t("bookings.emptyFilter")
                    }
                    description={
                      reservationFilter === "upcoming"
                        ? t("bookings.emptyUpcomingHint")
                        : t("bookings.emptyFilterHint")
                    }
                    action={
                      reservationFilter === "upcoming" || reservationFilter === "history" ? (
                        <button
                          type="button"
                          onClick={() => setTab("agenda")}
                          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                        >
                          <CalendarPlus className="size-4" aria-hidden />
                          {t("bookings.bookNow")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReservationFilter("history")}
                          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold"
                        >
                          {t("bookings.seeAll")}
                        </button>
                      )
                    }
                  />
                ) : (
                  <div className="space-y-5">
                    {groupReservations(
                      displayedReservations(visibleReservations),
                      reservationFilter === "upcoming",
                      bookingNow,
                      shopTimeZone,
                    ).map((group) => (
                      <section
                        key={group.key}
                        aria-labelledby={`reservas-${group.key}`}
                        className="customer-reservation-group space-y-3"
                      >
                        <h3
                          id={`reservas-${group.key}`}
                          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground"
                        >
                          {group.label}
                          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-muted px-1.5 text-[11px] tabular-nums text-foreground">
                            <span className="sr-only">: </span>
                            {group.rows.length}
                          </span>
                        </h3>
                        {/* Celular: um ticket por linha (gap de 0.75rem, como antes). A partir de
                          768 px: quantos tickets de 24rem couberem na largura (com 20rem a 1280
                          eram 3 colunas de 322 px e "Combo Premium / R$ 90,00" quebrava). */}
                        <CardGrid
                          min="24rem"
                          gap="0.75rem"
                          className="customer-reservation-list tablet:items-start"
                        >
                          {group.rows.map((row) => renderReservation(row))}
                        </CardGrid>
                      </section>
                    ))}
                  </div>
                )}
              </ReservationsLayout>
            </div>
          )}

          {tab === "esportes" && sportsTab && (
            <SportsBoard demo={Boolean(demo)} onBack={() => setTab("dashboard")} />
          )}

          {tab === "notifications" && (
            // Lista de leitura: até 60rem no computador (a aba usa a largura larga da casca).
            <div className="customer-notices-page space-y-5 tablet:max-w-[60rem]">
              <CustomerPageHeader
                icon={Bell}
                title={t("nav.notices")}
                onBack={() => setTab("dashboard")}
              />
              <CustomerNotices
                shopName={nomeDoCabecalho}
                session={notifications}
                waiting={waiting}
                staffName={staffNameById}
                reschedules={rescheduleRequests.map((row) => ({
                  id: row.id,
                  startsAt: row.starts_at,
                  updatedAt: row.updated_at,
                  serviceName: row.service?.name ?? t("booking.serviceFallback"),
                  staffName: row.staff?.display_name ?? t("bookings.staffFallback"),
                }))}
                shopCancelled={shopCancelled.map((row) => ({
                  id: row.id,
                  startsAt: row.starts_at,
                  updatedAt: row.updated_at,
                  serviceName: row.service?.name ?? t("booking.serviceFallback"),
                  staffName: row.staff?.display_name ?? t("bookings.staffFallback"),
                }))}
                pending={loyaltyOn ? pendingRedemptions : []}
                now={homeNow}
                timeZone={shopTimeZone}
                onOpenBookings={openBookings}
                onReschedule={(id) => {
                  const row = rescheduleRequests.find((item) => item.id === id);
                  if (row) beginReschedule(row);
                }}
                onBookAgain={(id) => {
                  const row = shopCancelled.find((item) => item.id === id);
                  markCancelledSeen();
                  if (row) bookAgain(row);
                  else setTab("agenda");
                }}
                onOpenRewards={openRewards}
                onClaimed={() => {
                  setAppointmentVersion((v) => v + 1);
                  toast.success(t("home.attention.offerDone"));
                }}
              />
            </div>
          )}
        </div>
      </main>

      {/* Bottom Navigation */}
      <nav
        ref={navRef}
        className={`app-mobile-nav app-mobile-nav-floating app-mobile-nav-fit ${
          navLabelLevel === 2 ? "app-mobile-nav-compact " : ""
        }fixed left-4 right-4 z-40 mx-auto grid max-w-[34rem] overflow-hidden`}
        style={{
          gridTemplateColumns: `repeat(${navItems.length}, ${
            navLabelLevel === 2 ? "minmax(0, 1fr)" : "minmax(min-content, 1fr)"
          })`,
        }}
        aria-label={t("nav.main")}
      >
        <span
          aria-hidden
          className="app-mobile-nav-indicator"
          style={
            navPill
              ? {
                  width: `${navPill.width}px`,
                  transform: `translateX(${navPill.x}px)`,
                  opacity: activeNavIndex >= 0 ? 1 : 0,
                  transition: navPillAnimated ? undefined : "none",
                }
              : {
                  width: `calc((100% - 2 * var(--nav-padding) - ${(navItems.length - 1) * 0.3}rem) / ${navItems.length})`,
                  transform: `translateX(calc(${Math.max(0, activeNavIndex)} * (100% + 0.3rem)))`,
                  opacity: activeNavIndex >= 0 ? 1 : 0,
                  transition: "none",
                }
          }
        />
        {navItems.map((item) => renderNavItem(item))}
      </nav>
      <ClubInfoDialog
        isOpen={showVipInfo && loyaltyOn}
        program={loyaltyProgram}
        lifetimePoints={lifetimePoints}
        shopId={demo ? null : shopId}
        onClose={() => setShowVipInfo(false)}
        onOpenRewards={openRewards}
      />
    </WorkspaceFrame>
  );
}

export { ArenaApp };
