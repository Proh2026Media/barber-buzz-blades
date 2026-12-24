import { useOportunidades } from "@/features/inteligencia/useOportunidades";
import { Painel as PainelOportunidades } from "@/features/inteligencia/Painel";
import { ListChecks as IconeOportunidades } from "lucide-react";
import { useAcessoProdutos } from "@/features/produtos/dados";
import { Produtos } from "@/features/produtos/Produtos";
import { AreaSite } from "@/features/site/EditorSite";
import { nomeDaMarca } from "@/lib/shop/nome-de-marca";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { lerIlustracoes } from "@/lib/shop/modelos-servico";
import { WhatsAppHealthIndicator } from "@/features/platform/WhatsAppHealthIndicator";
import { PwaInstallBanner } from "@/components/pwa-install-banner";
import { SettingsPanel, SettingsPanels } from "./settings/SettingsPanels";
import { useDevice } from "@/lib/device";
import { voltarAoTopo } from "@/lib/rolagem";
import { WorkspaceFrame, WorkspaceHeading } from "@/components/visual/WorkspaceHeader";
import { useWaiting } from "@/features/waiting/useWaiting";
import { WaitingSettings } from "@/features/waiting/WaitingSettings";
import {
  BookingOverview,
  BookingRulesSettings,
  type BookingRulesDraft,
} from "@/features/shop/settings/BookingRulesSettings";
import { BOOKING_CARD_IDS } from "@/features/shop/settings/booking-cards";
import { LoyaltyAdminPage } from "@/features/loyalty/LoyaltyAdminPage";
import { LoyaltySettingsSummary } from "@/features/loyalty/LoyaltySettingsSummary";
import { ServicesTab } from "./catalog/ServicesTab";
import { TeamTab } from "./catalog/TeamTab";
import { useCatalogExtras } from "./catalog/useCatalogExtras";
import {
  HasBookingsError,
  type SaveOutcome,
  type ServiceDraft,
  type ServiceSaveResult,
  type StaffDraft,
} from "./catalog/types";
import type { CancellationReason } from "@/features/insights/cancellation";
import { agendaTeam, parseAgendaView, type VisibleLevels } from "./agenda/access";
import { AgendaTab, type BookRequest } from "./agenda/AgendaTab";
import type { DayAppointment } from "./agenda/types";
import { BookClientDialog } from "./agenda/BookClientDialog";
import { demoClientFields } from "@/features/demo/clients";
import { TeamGovernance } from "@/features/shop/settings/TeamGovernance";
import { countDecisionsForMe } from "@/features/shop/settings/decision-queue";
import { PartnerCatalogSuggestions } from "./PartnerCatalogSuggestions";
import { ShopAdminInbox } from "./ShopAdminInbox";
import { ShopTeamAccessCard } from "./ShopTeamAccessCard";
import { TeamInviteContext, type TeamInviteRequest } from "./team-invite";
import { ShopSetupChecklist } from "./ShopSetupChecklist";
import { type SetupTarget } from "./setup-model";
import { BrandIdentityEditor } from "@/features/shop/BrandIdentityEditor";
import { WhatsAppChannelCard } from "@/features/shop/settings/WhatsAppChannelCard";
import { SlugRedirectsCard } from "@/features/shop/settings/SlugRedirectsCard";
import { ShopDepartureCard } from "@/features/shop/settings/ShopDepartureCard";
import { ShopDomainCard } from "@/features/shop/settings/ShopDomainCard";
import { MercadoPagoConnectionCard } from "@/features/payments/MercadoPagoConnectionCard";
import { GoogleConnectionCard } from "@/features/shop/settings/GoogleConnectionCard";
import { SettingsHub } from "@/features/shop/settings/SettingsHub";
import { LandingEditor } from "@/features/shop/settings/LandingEditor";
import { AppearanceOverview, BrandSummaryCard } from "@/features/shop/settings/AppearanceOverview";
import { GuardedEditorDialog } from "@/features/shop/settings/GuardedEditorDialog";
import { ShopLinkCard } from "@/features/shop/settings/ShopLinkCard";
import { ThemeSettingsCard } from "@/features/shop/settings/ThemeSettingsCard";
import type { BrandStep } from "@/features/shop/BrandIdentityEditor";
import { parseLandingConfig } from "@/features/marketing/shop-landing";
import {
  ApprovalNoteContext,
  CountBadge,
  LoadingState,
  Notice,
  SectionHeader,
  StatusBadge,
} from "@/components/visual";
import { SlotModeSettings } from "@/features/shop/settings/SlotModeSettings";
import { MinLeadSettings } from "@/features/shop/settings/MinLeadSettings";
import { ShopTimezoneCard } from "@/features/shop/settings/ShopTimezoneCard";
import { useSettingsSignals } from "@/features/shop/settings/useSettingsSignals";
import { isPlatformApexHost, resolveShopFromCurrentHost, shopPublicOrigin } from "@/lib/shop/host";
import {
  readSectionFromUrl,
  useSettingsItem,
  useSettingsSection,
  type SettingsSection,
} from "@/features/shop/settings/section";
import { useScrollIndicators } from "@/lib/use-scroll-indicators";
import { HoursTab, type HoursAppointment } from "./hours/HoursTab";
import type { BlockDraft } from "./hours/BlockDialog";
import { EmptyState } from "@/components/ui/empty-state";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import { ShopAccountMenu, ShopList, ShopSwitcher } from "./ShopAccountMenu";
import { useMyAreas, useRememberArea } from "@/features/account/useAreas";
import { PLATFORM_META, isOwnerRole } from "./roles-model";
import { RoleAccessButton } from "./RoleAccessButton";
import { approversOf, governanceModeOf, loadTeamMembers, type TeamMember } from "./team-model";
import { MyAccessCard } from "./settings/MyAccessCard";
import { MyProfileCard } from "./settings/MyProfileCard";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  KeyRound,
  Hourglass,
  Lightbulb,
  Palette,
  RefreshCw,
  Save,
  Scissors,
  Settings2,
  Store,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { t as tNow, useI18n, type MessageKey } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { Json } from "@/integrations/supabase/types";
import { isMissingRpcError } from "@/lib/auth/optional-rpc";
import { shopBlockFromListed, type ShopBlock } from "@/lib/shop/blocks";
import { capabilitiesFor, type SessionProfile } from "@/lib/auth/session";
import {
  demoCapabilities,
  demoGovernanceMode,
  initialShopEntry,
  readSavedShopActor,
  resolveShopActing,
  saveShopActor,
  shopEntryForHost,
  shopPowers,
  type ShopEntry,
} from "@/lib/auth/shop-acting";
import { brandCornerClass, brandFontScopeClass, brandVariables } from "@/lib/shop/branding";
import { useShopFavicon } from "@/lib/shop/favicon";
import { Abertura } from "@/components/Abertura";
import { FontesDaPagina } from "@/features/shop/FontesDaPagina";
import { BrandRootVariables } from "@/features/shop/BrandRootVariables";
import { ChangePasswordCard } from "@/features/auth/ChangePasswordCard";
import { LanguageSettingsCard } from "@/components/LanguageSettingsCard";
import { useDemo } from "@/features/demo/context";
import {
  shopDateKey,
  shopDateTime,
  shopDayRange,
  shiftDateKey,
  validTimeZone,
  validPrepMinutes,
  type SlotMode,
} from "@/lib/shop/appointments";

import {
  serviceImageToDataUrl,
  uploadServiceImage,
  uploadStaffAvatar,
  validateServiceImage,
} from "@/lib/shop/service-image";
import { PartnerOverview } from "./PartnerOverview";
import { ClientDirectory } from "./ClientDirectory";
import { ThemeToggle } from "@/components/ThemeToggle";
import { friendlyAuthError } from "@/lib/auth/friendly-error";
import { useAvailabilitySignal } from "@/lib/shop/availability-signal";
import { TermsUpdateGate, type TermsUpdateGateState } from "@/features/legal/TermsUpdateGate";
import { PasswordChangeGate } from "@/features/auth/PasswordChangeGate";
import { ShopWelcomeDialog } from "./ShopWelcomeDialog";
import { WhatsappConfirmBanner } from "@/features/customer/WhatsappConfirmBanner";

export type ShopSection = "agenda" | "servicos" | "equipe" | "horarios" | "configuracoes";
type ShopShellProps = {
  secaoNoAdmin?: ShopSection;
  profile: SessionProfile;
  headerActions?: ReactNode;
  managedShop?: Tables<"barbershops"> | null;
};

type AvailabilityBlock = ShopBlock;

/**
 * Bloqueios que ainda não terminaram. Pela `list_shop_blocks`, que não entrega nome nem motivo
 * dos colegas a quem não tem a visão geral; sem ela no banco, a leitura direta de antes.
 */
async function fetchUpcomingShopBlocks(shopId: string) {
  const from = new Date().toISOString();
  const listed = await supabase.rpc("list_shop_blocks", { p_shop_id: shopId, p_from: from });
  if (!listed.error) {
    return { data: (listed.data ?? []).map(shopBlockFromListed), error: null };
  }
  if (!isMissingRpcError(listed.error, listed.status)) return { data: null, error: listed.error };
  const legacy = await supabase
    .from("availability_blocks")
    .select("*, staff:staff(display_name)")
    .eq("barbershop_id", shopId)
    .gte("ends_at", from)
    .order("starts_at", { ascending: true });
  return { data: legacy.data, error: legacy.error };
}

const weekdays = [
  "shop.weekday.0",
  "shop.weekday.1",
  "shop.weekday.2",
  "shop.weekday.3",
  "shop.weekday.4",
  "shop.weekday.5",
  "shop.weekday.6",
] as const satisfies readonly MessageKey[];

function defaultHours(shopId: string): Tables<"business_hours">[] {
  const stamp = new Date().toISOString();
  return weekdays.map((_, weekday) => ({
    id: `new-${weekday}`,
    barbershop_id: shopId,
    weekday,
    is_open: weekday !== 0,
    opens_at: "09:00:00",
    closes_at: "19:00:00",
    created_at: stamp,
    updated_at: stamp,
  }));
}

type OwnCatalogRow = Pick<
  Tables<"staff_services">,
  | "service_id"
  | "display_name"
  | "duration_minutes"
  | "price_cents"
  | "active"
  | "icon"
  | "midia_secoes"
>;

/** Catálogo do Parceiro: o que ele personalizou (próprio catálogo) por cima do da loja. */
function withOwnCatalog(services: Tables<"services">[], own: OwnCatalogRow[]) {
  const byService = new Map(own.map((row) => [row.service_id, row]));
  return services.map((service) => {
    const mine = byService.get(service.id);
    return mine
      ? {
          ...service,
          midia_da_loja: lerIlustracoes(service.midia_secoes),
          midia_secoes: lerIlustracoes(mine.midia_secoes),
          icon: mine.icon || service.icon,
          name: mine.display_name || service.name,
          duration_minutes: mine.duration_minutes,
          price_cents: mine.price_cents,
          active: mine.active,
        }
      : { ...service, midia_da_loja: lerIlustracoes(service.midia_secoes), midia_secoes: {} };
  });
}

/** Preço e duração da loja por serviço (o Parceiro compara o dele com este). */
function shopTermsOf(services: Tables<"services">[]) {
  return Object.fromEntries(
    services.map((service) => [
      service.id,
      { price_cents: service.price_cents, duration_minutes: service.duration_minutes },
    ]),
  );
}

/** Loja pedida em "Minhas áreas" ou mantida após a troca (`?unidade=<vínculo>`). */
function readRequestedShop(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("unidade");
}

function rememberRequestedShop(actorId: string) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  // Um Voltar pode sair do painel antes de o React desmontar o componente.
  if (url.pathname.replace(/\/+$/, "") !== "/shop") return;
  if (url.searchParams.get("unidade") === actorId) return;
  url.searchParams.set("unidade", actorId);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

export function ShopShell({ profile, headerActions, managedShop, secaoNoAdmin }: ShopShellProps) {
  // A plataforma já validou o papel e mantém seus próprios cabeçalho, tema e verificações de entrada.
  const interno = Boolean(managedShop && secaoNoAdmin);
  const device = useDevice();
  useScrollIndicators();
  const { t } = useI18n();
  const demo = useDemo();
  const viewerId = profile.user.id;
  const [entryTerms, setEntryTerms] = useState<TermsUpdateGateState | null>(null);
  // Loja aberta (lib/auth/shop-acting): a pedida em "Minhas áreas" (?unidade=), a do domínio
  // em que a pessoa está, a escolha salva no aparelho (por conta) ou, com 2 ou mais lojas e
  // nenhuma escolha, a pergunta "Em qual barbearia…?". Na demonstração não lê nem grava nada.
  const [initialEntry] = useState<ShopEntry>(() =>
    managedShop
      ? { step: "ready", selected: null }
      : initialShopEntry({
          actors: profile.shopActors,
          requested: demo ? null : readRequestedShop(),
          saved: demo ? null : readSavedShopActor(profile.user.id),
          onShopHost: !demo && !isPlatformApexHost(),
          demo: Boolean(demo),
        }),
  );
  const [selectedActorId, setSelectedActorId] = useState(initialEntry.selected);
  const [entryStep, setEntryStep] = useState(initialEntry.step);
  const pendingEntry = entryStep !== "ready";
  useEffect(() => {
    if (demo || managedShop) return;
    if (isPlatformApexHost()) return;
    let active = true;
    const decide = (hostShopId: string | null) => {
      if (!active) return;
      if (initialEntry.step !== "host") return;
      const next = shopEntryForHost({
        actors: profile.shopActors,
        hostShopId,
        saved: readSavedShopActor(profile.user.id),
      });
      setSelectedActorId(next.selected);
      setEntryStep(next.step);
    };
    void resolveShopFromCurrentHost()
      .then((resolved) => {
        if (!active) return;
        decide(resolved?.shop_id ?? null);
      })
      .catch(() => decide(null));
    return () => {
      active = false;
    };
    // Só na entrada: depois a troca é pelo nome no topo ou por "Minhas áreas".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Quem age e com qual poder (regra única em lib/auth/shop-acting): vínculo de equipe,
  // shop_admin antigo (poderes de dono de hoje) ou ninguém (sem loja e sem poder). Enquanto a
  // loja de entrada não está definida, ninguém age e nada carrega.
  const resolvedActing = resolveShopActing({
    actors: profile.shopActors,
    memberships: profile.memberships,
    selectedActorId,
    demoShop: demo?.shop ?? null,
    managedShop,
  });
  const acting: typeof resolvedActing = pendingEntry
    ? { kind: "none", actor: null, shop: null, reason: "no-shop" }
    : resolvedActing;
  const actor = acting.actor;
  // O endereço conserva a loja efetivamente aberta, inclusive depois de voltar de uma
  // seção de Ajustes. Recarregar não deixa o domínio substituir a escolha explícita.
  // Só grava vínculos já resolvidos da conta atual; o parâmetro nunca concede acesso.
  useEffect(() => {
    if (!actor || demo) return;
    const remember = () => rememberRequestedShop(actor.id);
    remember();
    window.addEventListener("popstate", remember);
    return () => window.removeEventListener("popstate", remember);
  }, [actor, demo]);
  // Permissões guardadas junto da loja a que pertencem: ao trocar de loja, nada da anterior
  // vale enquanto as da nova carregam ("Abrindo Barbearia X…").
  const [access, setAccess] = useState(() => ({
    actorId: profile.activeShopActor?.id ?? null,
    governanceMode: profile.governanceMode,
    capabilities: profile.capabilities,
  }));
  const accessIsCurrent = !!actor && access.actorId === actor.id;
  // Demonstração: mesmas regras de cada papel (padrões do papel), sem consultar o banco.
  // A sociedade de cada visão vem da equipe fictícia (dono único, partes iguais, menor parte).
  const demoTeam = demo?.team ?? null;
  const governanceMode = demo
    ? actor
      ? demoTeam
        ? governanceModeOf(demoTeam)
        : demoGovernanceMode(actor.role)
      : null
    : accessIsCurrent
      ? access.governanceMode
      : null;
  const capabilities = demo
    ? actor
      ? demoCapabilities(actor, governanceMode)
      : null
    : accessIsCurrent
      ? access.capabilities
      : null;
  const isDemo = Boolean(demo);
  // Os poderes vêm das permissões efetivas da pessoa. Durante a consulta o painel fica protegido.
  // A tela usa as capacidades de trabalho (catálogo próprio, bloqueios
  // próprios, saída, Google…), nunca o nome do papel. Sem papel definido não há poder nenhum;
  // o shop_admin antigo mantém os poderes de dono. A demonstração segue as mesmas regras.
  const powers = shopPowers(acting, capabilities);
  const [accessFailed, setAccessFailed] = useState<string | null>(null);
  const [accessRetry, setAccessRetry] = useState(0);
  useEffect(() => {
    if (!actor || isDemo) return;
    saveShopActor(viewerId, actor.id);
    let active = true;
    let sequence = 0;
    const refresh = () => {
      const request = ++sequence;
      void Promise.all([
        supabase.rpc("get_shop_access_context", { p_shop_id: actor.barbershop_id }),
        supabase.rpc("get_my_shop_permissions", { p_shop_id: actor.barbershop_id }),
      ]).then(([contextResult, permissionResult]) => {
        if (!active || request !== sequence) return;
        let mode: SessionProfile["governanceMode"] = null;
        let canApply = false;
        if (
          !contextResult.error &&
          contextResult.data &&
          typeof contextResult.data === "object" &&
          !Array.isArray(contextResult.data)
        ) {
          const context = contextResult.data as {
            governance_mode?: unknown;
            can_apply_protected_change?: unknown;
          };
          if (["single", "equal", "majority"].includes(String(context.governance_mode))) {
            mode = context.governance_mode as SessionProfile["governanceMode"];
          }
          canApply = context.can_apply_protected_change === true;
        }
        let permissions: Record<string, boolean> | null = null;
        if (
          !permissionResult.error &&
          permissionResult.data &&
          typeof permissionResult.data === "object" &&
          !Array.isArray(permissionResult.data)
        ) {
          const payload = permissionResult.data as { permissions?: unknown };
          if (
            payload.permissions &&
            typeof payload.permissions === "object" &&
            !Array.isArray(payload.permissions)
          ) {
            permissions = payload.permissions as Record<string, boolean>;
          }
        }
        const record = permissionResult.data as {
          member_id?: string;
          role?: string;
          staff_id?: string;
        } | null;
        const valid =
          permissions &&
          !contextResult.error &&
          (!record?.member_id ||
            (record.member_id === actor.id &&
              record.staff_id === actor.staff_id &&
              record.role === actor.role));
        setAccessFailed(valid ? null : actor.id);
        const next = {
          actorId: actor.id,
          governanceMode: mode,
          capabilities: valid ? capabilitiesFor(actor, mode, canApply, permissions) : null,
        };
        setAccess((previous) =>
          JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
        );
      });
    };
    refresh();
    const visible = () => {
      if (!document.hidden) refresh();
    };
    window.addEventListener("focus", visible);
    const timer = window.setInterval(visible, 30000);
    return () => {
      active = false;
      window.removeEventListener("focus", visible);
      window.clearInterval(timer);
    };
  }, [actor, isDemo, viewerId, accessRetry]);
  const effectiveProfile: SessionProfile = {
    ...profile,
    activeShopActor: actor,
    capabilities,
    governanceMode,
  };
  const shop = acting.shop ?? undefined;
  /** Fuso da barbearia: a agenda é do dia da loja, não do aparelho de quem abre o painel. */
  const shopTimeZone = validTimeZone(shop?.timezone);

  const [tab, setTab] = useState<ShopSection>(
    () => (interno && secaoNoAdmin) || (readSectionFromUrl() ? "configuracoes" : "agenda"),
  );
  const [clientsQuery, setClientsQuery] = useState("");
  const [agendaRefresh, setAgendaRefresh] = useState(0);
  const [refreshingAgenda, setRefreshingAgenda] = useState(false);
  const [agendaDay, setAgendaDay] = useState(() =>
    shopDateKey(demo?.now ?? new Date(), validTimeZone(shop?.timezone)),
  );
  const [services, setServices] = useState<Tables<"services">[]>([]);
  const [staff, setStaff] = useState<Tables<"staff">[]>([]);
  const [appointments, setAppointments] = useState<DayAppointment[]>([]);
  const [agendaLevels, setAgendaLevels] = useState<VisibleLevels>({});
  const scopedAgendas = !!(actor && capabilities?.agendaScopes && !demo);
  const scheduleTeam = useMemo(
    () => (scopedAgendas ? agendaTeam(staff, agendaLevels, actor?.staff_id ?? null) : null),
    [staff, agendaLevels, actor?.staff_id, scopedAgendas],
  );
  useEffect(() => {
    setAgendaLevels({});
  }, [actor?.id, shop?.id, scopedAgendas]);
  const agendaKey = JSON.stringify([actor?.id, shop?.id, scopedAgendas ? agendaLevels : null]);
  const [businessHours, setBusinessHours] = useState<Tables<"business_hours">[]>([]);
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>([]);
  const [settings, setSettings] = useState<Tables<"barbershop_settings"> | null>(null);
  const [lojaConsultada, setLojaConsultada] = useState<string | null>(null);
  const [erroDaMarca, setErroDaMarca] = useState<string | null>(null);
  useShopFavicon(interno ? null : settings?.logo_url);
  const [settingsSection, setSettingsSection] = useSettingsSection(
    tab === "configuracoes",
    interno,
  );
  const [bookingItem, setBookingItem] = useSettingsItem(settingsSection, "agendamento", interno);
  const [brandOpen, setBrandOpen] = useState(false);
  const [landingOpen, setLandingOpen] = useState(false);
  const [brandStep, setBrandStep] = useState<BrandStep>("logo");
  const [governanceRevision, setGovernanceRevision] = useState(0);
  const [governanceMessage, setGovernanceMessage] = useState<string | null>(null);
  // Mudanças esperando a decisão de quem está vendo: viram bolha em Ajustes, aviso no topo da
  // Agenda e contador no menu de Ajustes. Conta como o painel de decisões (sem os próprios
  // pedidos nem os que a pessoa já aprovou), para o mesmo dado ter um número só.
  const [pendingDecisions, setPendingDecisions] = useState(0);
  const reviewsDecisions = !demo && powers.society && !capabilities?.minorityReadOnly;
  useEffect(() => {
    if (!reviewsDecisions || !actor) {
      setPendingDecisions(0);
      return;
    }
    let alive = true;
    void countDecisionsForMe(actor.barbershop_id, viewerId).then((count) => {
      if (alive && count != null) setPendingDecisions(count);
    });
    return () => {
      alive = false;
    };
  }, [reviewsDecisions, actor, viewerId, governanceRevision]);
  // Donos da loja aberta (quem aprova as mudanças de quem está vendo): usado no selo do topo
  // ("Suas mudanças esperam o OK de Ana") e no aviso antes de salvar.
  const [teamMembers, setTeamMembers] = useState<TeamMember[] | null>(null);
  const societyShopId = !demo && powers.society ? (acting.shop?.id ?? null) : null;
  useEffect(() => {
    setTeamMembers(null);
    if (!societyShopId) return;
    let alive = true;
    loadTeamMembers(societyShopId)
      .then((rows) => {
        if (alive) setTeamMembers(rows);
      })
      .catch(() => {
        // Sem a lista, o texto fala dos "outros donos" sem nomes.
      });
    return () => {
      alive = false;
    };
  }, [societyShopId, governanceRevision]);
  const team = demoTeam ?? teamMembers;
  const approvers = team ? approversOf(team, governanceMode, viewerId) : null;
  // Mudança que vai para aprovação (sociedade em conjunto ou sócio minoritário): os botões
  // Salvar das abas protegidas avisam antes. Na demonstração a mudança vale na hora, então o
  // aviso diz o que aconteceria no real ("No real, vai para aprovação de Ana").
  const governed =
    powers.writeMode === "governed" &&
    capabilities &&
    !capabilities.routineDirect &&
    !capabilities.canApplyOperations;
  const approvalNote = governed
    ? demo
      ? t("approval.demo", { names: approvers?.join(", ") || t("eq.gov.otherOwners") })
      : approvers?.length
        ? t("approval.before", { names: approvers.join(", ") })
        : t("approval.beforeOwners")
    : null;
  // "Seu acesso" mostra a regra do papel (nas visões de sociedade da demonstração, as mudanças
  // "esperam o OK de Ana", como no real).
  const accessCapabilities = capabilities;
  // Barbearias de quem está logado, com o papel em cada uma (troca pelo nome no cabeçalho).
  const shopChoices =
    demo || managedShop
      ? []
      : profile.shopActors.map((candidate) => ({
          id: candidate.id,
          name: candidate.barbershop?.name ?? t("shop.header.shopName"),
          role: candidate.role,
          percent: candidate.ownership_percent,
        }));
  // "Minhas áreas" no menu da conta e a última área usada neste aparelho (fora da demonstração).
  const myAreas = useMyAreas(demo || !isPlatformApexHost() ? null : profile);
  useRememberArea(!managedShop && !demo && acting.kind !== "none" ? viewerId : null, "shop");
  const waiting = useWaiting(shop?.id, true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [updatingAppointment, setUpdatingAppointment] = useState<string | null>(null);
  const [cancellationDetails, setCancellationDetails] = useState<
    Record<string, { reason: CancellationReason | null; source: "customer" | "shop" }>
  >({});

  useEffect(() => {
    if (demo) {
      setCancellationDetails(demo.cancellationReasons as typeof cancellationDetails);
      return;
    }
    if (!shop?.id || (actor && !capabilities?.viewFullShop)) return;
    let cancelled = false;
    void supabase.rpc("get_appointment_cancellations", { p_shop_id: shop.id }).then(({ data }) => {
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
  }, [demo, shop?.id, agendaRefresh, actor, capabilities?.viewFullShop]);
  const [error, setError] = useState<string | null>(null);
  // Falha ao carregar serviços/equipe: fica até uma carga dar certo (não some ao trocar de aba),
  // para Serviços/Equipe não confundirem "não carregou" com "catálogo vazio".
  const [catalogLoadError, setCatalogLoadError] = useState<string | null>(null);
  // Falha ao carregar o funcionamento ou os bloqueios: só ela aparece na aba Horários.
  const [hoursLoadError, setHoursLoadError] = useState<string | null>(null);

  // Preço/duração da loja por serviço (o parceiro vê o próprio catálogo e compara com este).
  const [shopServiceTerms, setShopServiceTerms] = useState<
    Record<string, { price_cents: number; duration_minutes: number }>
  >({});
  // "Ver agenda dele" (Equipe) abre a Agenda já filtrada pelo profissional.
  const [agendaFocusStaff, setAgendaFocusStaff] = useState<string | null>(null);
  // "Agendar cliente" (barbeiro marca pelo painel): pedido aberto e se o banco já tem a função.
  const [bookRequest, setBookRequest] = useState<BookRequest | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [bookingReady, setBookingReady] = useState(false);
  // Cada aba abre do topo: quem rola é o <main>, que guardava a rolagem da aba anterior (a
  // plataforma já fazia assim). Atalhos que rolam até uma âncora rodam depois e continuam valendo.
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!interno) voltarAoTopo(mainRef.current);
    else mainRef.current?.closest(".dialog-scroll-area")?.scrollTo({ top: 0 });
  }, [tab, interno]);
  // Sugestões de preço esperando o parceiro decidir (0 esconde o atalho; null = não carregou).
  const [suggestionCount, setSuggestionCount] = useState<number | null>(0);
  // Equipe → "Bloquear horário": a aba Horários abre a janela de bloqueio com o profissional.
  const [hoursBlockRequest, setHoursBlockRequest] = useState<{ staffId: string | null } | null>(
    null,
  );
  const catalogRequestRef = useRef(0);
  const dayRequestRef = useRef(0);

  async function loadCatalog() {
    if (demo) {
      catalogRequestRef.current += 1;
      // Mesmo catálogo que o Parceiro vê no real: o próprio por cima do da loja.
      const ownStaffId = powers.ownCatalog ? (actor?.staff_id ?? null) : null;
      if (ownStaffId) {
        setShopServiceTerms(shopTermsOf(demo.services));
        setServices(
          withOwnCatalog(
            demo.services,
            demo.staffServices.filter((row) => row.staff_id === ownStaffId),
          ),
        );
      } else setServices(demo.services);
      setStaff(demo.staff);
      setBusinessHours(demo.businessHours);
      setBlocks(
        demo.availabilityBlocks
          .map((row) => ({
            ...row,
            staff: demo.staff.find((member) => member.id === row.staff_id) ?? null,
          }))
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
      );
      setSettings(demo.settings);
      setLojaConsultada(demo.shop.id);
      setErroDaMarca(null);
      setCatalogLoadError(null);
      setAppointments(
        demo.appointments
          .filter((row) => shopDateKey(new Date(row.starts_at), shopTimeZone) === agendaDay)
          .map((row) => ({
            ...row,
            service: demo.services.find((service) => service.id === row.service_id) ?? null,
            staff: demo.staff.find((staff) => staff.id === row.staff_id) ?? null,
            ...demoClientFields(demo, row),
          }))
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
      );
      setLoading(false);
      return;
    }
    if (!shop?.id) {
      setLoading(false);
      return;
    }
    // Só a carga mais recente aplica o resultado: em rede lenta, trocar de dia várias vezes
    // não deixa uma resposta antiga sobrescrever a agenda do dia escolhido.
    const requestId = ++catalogRequestRef.current;
    const dayRequest = ++dayRequestRef.current;
    setLoading(true);
    setError(null);
    const [
      servicesResult,
      staffResult,
      appointmentsResult,
      hoursResult,
      blocksResult,
      settingsResult,
    ] = await Promise.all([
      supabase
        .from("services")
        .select("*")
        .eq("barbershop_id", shop.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("staff")
        .select("*")
        .eq("barbershop_id", shop.id)
        .order("created_at", { ascending: true }),
      fetchDayAppointments(agendaDay),
      supabase
        .from("business_hours")
        .select("*")
        .eq("barbershop_id", shop.id)
        .order("weekday", { ascending: true }),
      fetchUpcomingShopBlocks(shop.id),
      supabase.from("barbershop_settings").select("*").eq("barbershop_id", shop.id).maybeSingle(),
    ]);
    if (requestId !== catalogRequestRef.current) return;
    let catalogFailure: string | null = null;
    if (servicesResult.error) {
      catalogFailure = friendlyAuthError(servicesResult.error);
      setError(catalogFailure);
    } else {
      let visibleServices = servicesResult.data ?? [];
      if (powers.ownCatalog && actor?.staff_id) {
        const overrides = await supabase
          .from("staff_services")
          .select("*")
          .eq("barbershop_id", shop.id)
          .eq("staff_id", actor.staff_id);
        if (requestId !== catalogRequestRef.current) return;
        if (overrides.error) {
          catalogFailure = friendlyAuthError(overrides.error);
          setError(catalogFailure);
        } else {
          setShopServiceTerms(shopTermsOf(visibleServices));
          visibleServices = withOwnCatalog(visibleServices, overrides.data ?? []);
        }
      }
      setServices(visibleServices);
    }
    if (staffResult.error) {
      catalogFailure = friendlyAuthError(staffResult.error);
      setError(catalogFailure);
    } else setStaff(staffResult.data ?? []);
    setCatalogLoadError(catalogFailure);
    if (dayRequest === dayRequestRef.current) {
      if (appointmentsResult.error) {
        setError(friendlyAuthError(appointmentsResult.error, t("shop.error.refreshAgenda")));
        if (scopedAgendas) {
          setAgendaLevels({});
          setAppointments([]);
        }
      } else {
        setAppointments(appointmentsResult.data ?? []);
        setAgendaLevels(appointmentsResult.levels ?? {});
      }
    }
    if (hoursResult.error) setError(friendlyAuthError(hoursResult.error));
    else setBusinessHours(hoursResult.data?.length ? hoursResult.data : defaultHours(shop.id));
    if (blocksResult.error) setError(friendlyAuthError(blocksResult.error));
    else setBlocks(blocksResult.data ?? []);
    setHoursLoadError(
      hoursResult.error
        ? friendlyAuthError(hoursResult.error)
        : blocksResult.error
          ? friendlyAuthError(blocksResult.error)
          : null,
    );
    setLojaConsultada(shop.id);
    setErroDaMarca(settingsResult.error ? friendlyAuthError(settingsResult.error) : null);
    setSettings(settingsResult.data);
    setLoading(false);
  }

  /**
   * A consulta da equipe devolve os agendamentos e os cancelamentos filtrados pelo banco.
   * A consulta direta fica restrita à gestão da plataforma, ao legado e à transição da versão.
   */
  async function fetchDayAppointments(
    day: string,
  ): Promise<{ data: DayAppointment[] | null; error: unknown; levels?: VisibleLevels }> {
    if (!shop?.id) return { data: [], error: null };
    const shopId = shop.id;
    const range = shopDayRange(day, shopTimeZone);
    const dayStart = range.start.toISOString();
    const dayEnd = range.end.toISOString();
    const directQuery = (onlyCancelled: boolean) => {
      let query = supabase
        .from("appointments")
        .select(
          "*, service:services(name, price_cents), staff:staff(display_name), customer:profiles(full_name)",
        )
        .eq("barbershop_id", shopId)
        .gte("starts_at", dayStart)
        .lte("starts_at", dayEnd);
      if (onlyCancelled) query = query.eq("status", "cancelled");
      return query.order("starts_at", { ascending: true });
    };
    if (!actor) {
      const result = await directQuery(false);
      if (result.error) return { data: null, error: result.error };
      return { data: (result.data ?? []) as DayAppointment[], error: null };
    }
    // A versão nova inclui os cancelados no mesmo escopo. Só usamos a leitura antiga antes da migração.
    const rangeArgs = { p_shop_id: shopId, p_from: dayStart, p_to: dayEnd };
    const [scheduleResult, cancelledResult] = capabilities?.individualAccess
      ? ([
          scopedAgendas
            ? await supabase.rpc("get_shop_agenda_view", rangeArgs)
            : await supabase.rpc("get_shop_day_schedule", rangeArgs),
          { error: null, data: [] },
        ] as const)
      : await Promise.all([supabase.rpc("get_team_schedule", rangeArgs), directQuery(true)]);
    if (scheduleResult.error) return { data: null, error: scheduleResult.error };
    const view = scopedAgendas ? parseAgendaView(scheduleResult.data) : null;
    if (scopedAgendas && !view)
      return { data: null, error: new Error(t("shop.error.refreshAgenda")) };
    const rows =
      view?.appointments ?? (Array.isArray(scheduleResult.data) ? scheduleResult.data : []);
    const scheduled: DayAppointment[] = rows.map((value, index) => {
      const row = value as Record<string, unknown>;
      return {
        id:
          typeof row.id === "string"
            ? row.id
            : "time-" + String(row.staff_id) + "-" + String(row.starts_at) + "-" + index,
        barbershop_id: shopId,
        // Só vem para quem pode ver o cliente (dono ou o próprio atendimento): abre a ficha.
        customer_id: typeof row.customer_id === "string" ? row.customer_id : null,
        service_id: "",
        staff_id: String(row.staff_id),
        starts_at: String(row.starts_at),
        ends_at: String(row.ends_at),
        status: row.status as Tables<"appointments">["status"],
        booked_price_cents: typeof row.price_cents === "number" ? row.price_cents : null,
        public_token: "",
        series_id: row.series_id ? String(row.series_id) : null,
        created_at: String(row.starts_at),
        updated_at: String(row.starts_at),
        service: row.service_name
          ? { name: String(row.service_name), price_cents: Number(row.price_cents ?? 0) }
          : null,
        staff: { display_name: String(row.staff_name ?? t("shop.staffFallback")) },
        customer: row.customer_name ? { full_name: String(row.customer_name) } : null,
        visibility:
          row.visibility === "full" ? "full" : row.visibility === "shared" ? "shared" : "busy",
        // Migration 20261016130000 (sem ela as chaves não vêm e tudo fica como antes).
        shop_client_id: typeof row.shop_client_id === "string" ? row.shop_client_id : null,
        customer_nickname: typeof row.customer_nickname === "string" ? row.customer_nickname : null,
        has_account: typeof row.has_account === "boolean" ? row.has_account : undefined,
        booked_by_team: typeof row.booked_by_team === "boolean" ? row.booked_by_team : undefined,
        series_kind:
          row.series_kind === "weekday" || row.series_kind === "interval_days"
            ? row.series_kind
            : null,
        series_interval_days:
          typeof row.series_interval_days === "number" ? row.series_interval_days : null,
        customer_recurring:
          typeof row.customer_recurring === "boolean" ? row.customer_recurring : undefined,
      };
    });
    // Falha ao ler os cancelados não derruba a agenda: só ficam de fora da lista.
    const known = new Set(scheduled.map((row) => row.id));
    const cancelled = cancelledResult.error
      ? []
      : ((cancelledResult.data ?? []) as DayAppointment[])
          .filter((row) => !known.has(row.id))
          .map((row) => ({ ...row, visibility: "full" as const }));
    const walkInIds = [
      ...new Set(
        cancelled.flatMap((row) =>
          !row.customer && row.shop_client_id ? [row.shop_client_id] : [],
        ),
      ),
    ];
    if (walkInIds.length) {
      const { data: clients } = await supabase
        .from("shop_clients")
        .select("id, full_name, nickname")
        .in("id", walkInIds);
      const byId = new Map((clients ?? []).map((client) => [client.id, client]));
      for (const row of cancelled) {
        const client = row.shop_client_id ? byId.get(row.shop_client_id) : undefined;
        if (!client) continue;
        row.customer = { full_name: client.full_name };
        row.customer_nickname = client.nickname;
        row.has_account = false;
      }
    }
    return {
      levels: view?.levels,
      data: [...scheduled, ...cancelled].sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
      error: null,
    };
  }

  useEffect(() => {
    dayRequestRef.current++;
    if (actor && !powers.ready) {
      catalogRequestRef.current++;
      setAppointments([]);
      return;
    }
    setAppointments([]);
    void loadCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Recarrega quando muda o acesso efetivo.
  }, [shop?.id, demo, agendaDay, access, powers.ready]);

  // Vale também para quem tem papel na equipe: a lista vem da mesma RPC usada na carga.
  useAvailabilitySignal(!demo && tab === "agenda" ? shop?.id : null, () =>
    setAgendaRefresh((value) => value + 1),
  );

  useEffect(() => {
    if (demo || !shop?.id || !powers.ready || tab !== "agenda" || busy || updatingAppointment)
      return;
    let cancelled = false;
    let running = false;
    const refresh = async () => {
      if (running || document.visibilityState !== "visible") return;
      running = true;
      const dayRequest = ++dayRequestRef.current;
      setRefreshingAgenda(true);
      try {
        const [result, scopedBlocks] = await Promise.all([
          fetchDayAppointments(agendaDay),
          scopedAgendas ? fetchUpcomingShopBlocks(shop.id) : null,
        ]);
        if (cancelled || dayRequest !== dayRequestRef.current) return;
        if (result.error || scopedBlocks?.error) {
          if (scopedAgendas) {
            setAgendaLevels({});
            setAppointments([]);
            setBlocks([]);
          }
          setError(tNow("shop.error.refreshAgenda"));
        } else {
          if (scopedBlocks) setBlocks(scopedBlocks.data ?? []);
          if (result.levels) setAgendaLevels(result.levels);
          setAppointments(result.data ?? []);
          // Só apaga o aviso da própria atualização: o efeito roda de novo quando uma ação
          // termina (busy/updatingAppointment) e não pode sumir com o erro dessa ação.
          const refreshError = tNow("shop.error.refreshAgenda");
          setError((current) => (current === refreshError ? null : current));
        }
      } catch {
        if (!cancelled && dayRequest === dayRequestRef.current) {
          if (scopedAgendas) {
            setAgendaLevels({});
            setAppointments([]);
            setBlocks([]);
          }
          setError(tNow("shop.error.refreshAgenda"));
        }
      } finally {
        running = false;
        if (!cancelled) setRefreshingAgenda(false);
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), scopedAgendas ? 30_000 : 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchDayAppointments lê actor e o fuso da loja
  }, [
    demo,
    actor,
    shop?.id,
    tab,
    agendaDay,
    agendaRefresh,
    access,
    scopedAgendas,
    powers.ready,
    busy,
    updatingAppointment,
    shopTimeZone,
  ]);

  async function signOut() {
    if (demo) {
      demo.exit();
      return;
    }
    await supabase.auth.signOut({ scope: isPlatformApexHost() ? "global" : "local" });
    window.location.href = "/auth";
  }

  async function submitProtectedChange(kind: string, payload: Json) {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    const { data, error: requestError } = await supabase.rpc("request_shop_change", {
      p_shop_id: shop.id,
      p_kind: kind,
      p_payload: payload,
    });
    if (requestError) throw requestError;
    const result = data as { status?: "applied" | "pending" } | null;
    if (result?.status === "pending") {
      setError(null);
      setGovernanceMessage(t("shop.governance.pending"));
      setGovernanceRevision((value) => value + 1);
      return false;
    }
    setGovernanceMessage(t("shop.governance.applied"));
    return true;
  }

  async function setAppointmentStatus(
    row: DayAppointment,
    status: Tables<"appointments">["status"],
  ) {
    if (demo) {
      demo.dispatch({ type: "status", id: row.id, status });
      return;
    }
    // A Agenda mostra o resultado no próprio cartão: aqui só grava e, se falhar, avisa quem chamou.
    setUpdatingAppointment(row.id);
    try {
      const { error: updateError } =
        status === "reschedule_requested"
          ? await supabase.rpc("withdraw_appointment_confirmation", { p_id: row.id })
          : capabilities?.individualAccess
            ? await supabase.rpc("set_shop_appointment_status", {
                p_shop_id: row.barbershop_id,
                p_id: row.id,
                p_expected: row.status,
                p_status: status,
              })
            : await supabase
                .from("appointments")
                .update({ status })
                .eq("id", row.id)
                .eq("status", row.status)
                .select("id")
                .single();
      if (updateError) throw updateError;
      await loadCatalog();
      await waiting.refresh();
    } finally {
      setUpdatingAppointment(null);
    }
  }

  async function cancelAgendaAppointment(row: DayAppointment, reason: CancellationReason | null) {
    setUpdatingAppointment(row.id);
    try {
      if (demo) demo.dispatch({ type: "cancel", id: row.id, reason, source: "shop" });
      else {
        const result = await supabase.rpc("cancel_appointment", { p_id: row.id, p_reason: reason });
        if (result.error) throw result.error;
        await loadCatalog();
      }
      setAgendaRefresh((value) => value + 1);
    } finally {
      setUpdatingAppointment(null);
    }
  }

  async function stopSeriesFromShop(seriesId: string) {
    // Na demonstração a janela já avisa que não há repetição de verdade (botão desativado).
    if (demo) return;
    setUpdatingAppointment(seriesId);
    try {
      const result = await supabase.rpc("stop_booking_series", { p_series_id: seriesId });
      if (result.error) throw result.error;
      await loadCatalog();
      setAgendaRefresh((value) => value + 1);
    } finally {
      setUpdatingAppointment(null);
    }
  }

  /**
   * Pedido aos sócios para serviço/profissional: as abas mostram o próprio resultado (aviso com
   * ícone e selo no cartão), então a faixa geral do painel não repete a mensagem.
   */
  async function submitCatalogChange(kind: string, payload: Json): Promise<SaveOutcome> {
    const applied = await submitProtectedChange(kind, payload);
    setGovernanceMessage(null);
    return applied ? "applied" : "pending";
  }

  /** Demonstração: o próprio catálogo do Parceiro fica na memória, como o staff_services real. */
  function saveDemoOwnCatalog(
    own: Omit<Tables<"staff_services">, "id" | "created_at" | "updated_at">,
  ) {
    if (!demo) return;
    const current = demo.staffServices.find(
      (row) => row.staff_id === own.staff_id && row.service_id === own.service_id,
    );
    const stamp = demo.now.toISOString();
    demo.dispatch({
      type: "staffService.save",
      row: {
        ...own,
        id: current?.id ?? `demo-own-${own.staff_id}-${own.service_id}`,
        created_at: current?.created_at ?? stamp,
        updated_at: stamp,
      },
    });
  }

  /** Grava o serviço do formulário. Erros sobem com frase amigável para a janela mostrar. */
  async function saveService(
    draft: ServiceDraft,
    editingService: Tables<"services"> | null,
  ): Promise<ServiceSaveResult> {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    // Duplo envio criaria dois serviços iguais no catálogo.
    if (busy) throw new Error(t("catalog.service.saveError"));
    setBusy(true);
    try {
      const service = {
        barbershop_id: shop.id,
        name: draft.name,
        description: draft.description,
        duration_minutes: draft.duration_minutes,
        price_cents: draft.price_cents,
        active: editingService?.active ?? true,
        icon: draft.icon,
        midia_secoes: draft.midia_secoes,
        ...(prepSupported ? { prep_minutes: draft.prep_minutes } : {}),
      };
      let suggestion: ServiceSaveResult["suggestion"];
      if (powers.ownCatalog) {
        // Catálogo próprio: muda só as próprias linhas (na demonstração também).
        if (!editingService || !actor?.staff_id) {
          throw new Error(t("shop.error.associateNoCreate"));
        }
        const own = {
          barbershop_id: shop.id,
          staff_id: actor.staff_id,
          service_id: editingService.id,
          display_name: service.name,
          duration_minutes: service.duration_minutes,
          price_cents: service.price_cents,
          active: service.active,
          midia_secoes: draft.midia_secoes,
        };
        if (demo) {
          saveDemoOwnCatalog({
            ...own,
            icon:
              demo.staffServices.find(
                (row) => row.staff_id === own.staff_id && row.service_id === own.service_id,
              )?.icon ?? null,
          });
          // Na demonstração a sugestão aos colegas é só simulada.
          if (draft.suggestToPartners) suggestion = "sent";
          return { outcome: "applied", suggestion };
        }
        const { error: ownCatalogError } = await supabase
          .from("staff_services")
          .upsert(own, { onConflict: "staff_id,service_id" });
        if (ownCatalogError) throw ownCatalogError;
        // A sugestão aos outros parceiros vem marcada no próprio formulário.
        if (draft.suggestToPartners) {
          const { error: suggestError } = await supabase.rpc("suggest_partner_catalog", {
            p_shop_id: shop.id,
            p_service_id: editingService.id,
            p_price_cents: service.price_cents,
            p_duration_minutes: service.duration_minutes,
            p_display_name: service.name,
          });
          suggestion = suggestError ? "failed" : "sent";
        }
      } else if (demo) {
        if (!(editingService ? canChangeGlobalCatalog : canCreateServices)) {
          throw new Error(t("shop.error.roleServices"));
        }
        demo.dispatch({
          type: editingService ? "service.edit" : "service.add",
          service: {
            ...service,
            prep_minutes: service.prep_minutes ?? null,
            id: editingService?.id ?? crypto.randomUUID(),
            created_at: editingService?.created_at ?? demo.now.toISOString(),
            updated_at: demo.now.toISOString(),
          },
        });
      } else if (powers.writeMode === "governed") {
        const outcome = await submitCatalogChange(
          editingService ? "service.update" : "service.create",
          {
            ...service,
            id: editingService?.id,
          },
        );
        if (outcome === "pending") return { outcome };
      } else if (powers.writeMode !== "direct") {
        throw new Error(t("shop.error.roleServices"));
      } else {
        const { error: insertError } = editingService
          ? await supabase
              .from("services")
              .update(service)
              .eq("id", editingService.id)
              .eq("barbershop_id", shop.id)
              .select("id")
              .single()
          : await supabase.from("services").insert(service);
        if (insertError) throw insertError;
      }
      if (!demo) await loadCatalog();
      return { outcome: "applied", suggestion };
    } catch (err) {
      throw new Error(friendlyAuthError(err, t("catalog.service.saveError")));
    } finally {
      setBusy(false);
    }
  }

  /** Foto recortada do serviço ou do profissional → endereço da imagem gravada. */
  async function uploadCatalogPicture(file: File, kind: "service" | "staff") {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    const validationError = validateServiceImage(file);
    if (validationError) throw new Error(validationError);
    try {
      if (demo) return await serviceImageToDataUrl(file);
      return kind === "service"
        ? await uploadServiceImage(shop.id, file)
        : await uploadStaffAvatar(
            shop.id,
            file,
            powers.society ? undefined : (ownStaffRow?.id ?? undefined),
          );
    } catch (cause) {
      throw new Error(
        cause instanceof Error && cause.message
          ? cause.message
          : t(kind === "service" ? "shop.error.uploadImage" : "shop.error.uploadStaffPhoto"),
      );
    }
  }

  async function removeService(deleteService: Tables<"services">): Promise<SaveOutcome> {
    if (!shop) throw new Error(t("shop.error.shopNotFound"));
    setBusy(true);
    try {
      if (demo) {
        if (!canChangeGlobalCatalog) throw new Error(t("shop.error.roleDeleteServices"));
        if (demo.appointments.some((row) => row.service_id === deleteService.id))
          throw new HasBookingsError(t("shop.error.serviceHasBookings"));
        demo.dispatch({ type: "service.delete", id: deleteService.id });
      } else if (powers.writeMode === "governed") {
        const outcome = await submitCatalogChange("service.delete", { id: deleteService.id });
        if (outcome === "pending") return outcome;
      } else if (powers.writeMode !== "direct") {
        throw new Error(t("shop.error.roleDeleteServices"));
      } else {
        const result = await supabase
          .from("services")
          .delete()
          .eq("id", deleteService.id)
          .eq("barbershop_id", shop.id)
          .select("id")
          .single();
        if (result.error) {
          if (result.error.code === "23503")
            throw new HasBookingsError(t("shop.error.serviceHasBookings"));
          throw new Error(t("shop.error.deleteService"));
        }
      }
      if (!demo) await loadCatalog();
      return "applied";
    } catch (err) {
      if (err instanceof HasBookingsError) throw err;
      throw new Error(friendlyAuthError(err, t("shop.error.deleteFailed")));
    } finally {
      setBusy(false);
    }
  }

  async function removeStaff(deleteStaff: Tables<"staff">): Promise<SaveOutcome> {
    if (!shop) throw new Error(t("shop.error.shopNotFound"));
    setBusy(true);
    try {
      if (demo) {
        if (!canManageTeam) throw new Error(t("shop.error.roleDeleteStaff"));
        if (demo.appointments.some((row) => row.staff_id === deleteStaff.id))
          throw new HasBookingsError(t("shop.error.staffHasBookings"));
        demo.dispatch({ type: "staff.delete", id: deleteStaff.id });
      } else if (powers.writeMode === "governed") {
        const outcome = await submitCatalogChange("staff.delete", { id: deleteStaff.id });
        if (outcome === "pending") return outcome;
      } else if (powers.writeMode !== "direct") {
        throw new Error(t("shop.error.roleDeleteStaff"));
      } else {
        const result = await supabase
          .from("staff")
          .delete()
          .eq("id", deleteStaff.id)
          .eq("barbershop_id", shop.id)
          .select("id")
          .single();
        if (result.error) {
          if (result.error.code === "23503")
            throw new HasBookingsError(t("shop.error.staffHasBookings"));
          throw new Error(t("shop.error.deleteStaff"));
        }
      }
      if (!demo) await loadCatalog();
      return "applied";
    } catch (err) {
      if (err instanceof HasBookingsError) throw err;
      throw new Error(friendlyAuthError(err, t("shop.error.deleteFailed")));
    } finally {
      setBusy(false);
    }
  }

  /** Liga/desliga "aparece para clientes". Erro sobe com frase amigável (nunca a do banco). */
  async function toggleService(row: Tables<"services">): Promise<SaveOutcome> {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    if (demo && powers.ownCatalog && actor?.staff_id && shop) {
      // Parceiro: liga/desliga só no próprio catálogo.
      saveDemoOwnCatalog({
        barbershop_id: shop.id,
        staff_id: actor.staff_id,
        service_id: row.id,
        display_name: row.name,
        duration_minutes: row.duration_minutes,
        price_cents: row.price_cents,
        active: !row.active,
        icon:
          demo.staffServices.find((s) => s.staff_id === actor.staff_id && s.service_id === row.id)
            ?.icon ?? null,
        midia_secoes: row.midia_secoes,
      });
      return "applied";
    }
    if (demo) {
      if (!canChangeGlobalCatalog) throw new Error(t("shop.error.roleServices"));
      demo.dispatch({ type: "service.toggle", id: row.id });
      return "applied";
    }
    if (powers.ownCatalog && actor?.staff_id) {
      const { error: ownCatalogError } = await supabase.from("staff_services").upsert(
        {
          barbershop_id: shop!.id,
          staff_id: actor.staff_id,
          service_id: row.id,
          display_name: row.name,
          duration_minutes: row.duration_minutes,
          price_cents: row.price_cents,
          active: !row.active,
        },
        { onConflict: "staff_id,service_id" },
      );
      if (ownCatalogError)
        throw new Error(friendlyAuthError(ownCatalogError, t("shop.error.toggleService")));
      await loadCatalog();
      return "applied";
    }
    if (powers.writeMode === "governed") {
      try {
        const outcome = await submitCatalogChange("service.toggle", {
          id: row.id,
          active: !row.active,
        });
        await loadCatalog();
        return outcome;
      } catch (changeError) {
        throw new Error(friendlyAuthError(changeError, t("shop.error.toggleService")));
      }
    }
    // Gravação direta só para o shop_admin antigo; quem tem papel sem poder não muda a loja.
    if (powers.writeMode !== "direct") throw new Error(t("shop.error.roleServices"));
    const { error: updateError } = await supabase
      .from("services")
      .update({ active: !row.active })
      .eq("barbershop_id", shop.id)
      .eq("id", row.id)
      .select("id")
      .single();
    if (updateError) throw new Error(friendlyAuthError(updateError, t("shop.error.toggleService")));
    await loadCatalog();
    return "applied";
  }

  async function saveStaff(
    draft: StaffDraft,
    editingStaff: Tables<"staff"> | null,
  ): Promise<SaveOutcome> {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    // Duplo envio criaria dois profissionais iguais.
    if (busy) throw new Error(t("catalog.staff.saveError"));
    setBusy(true);
    try {
      const desiredSlug = draft.booking_slug;
      const staff = {
        barbershop_id: shop.id,
        display_name: draft.display_name,
        booking_slug: desiredSlug,
        active: editingStaff?.active ?? true,
        bio: draft.bio,
        avatar_url: draft.avatar_url,
        cover_url: draft.cover_url,
        public_whatsapp: draft.public_whatsapp,
        public_instagram: draft.public_instagram,
      };
      if (demo) {
        if (!canManageTeam) throw new Error(t("shop.error.roleTeam"));
        demo.dispatch({
          type: editingStaff ? "staff.edit" : "staff.add",
          staff: {
            ...staff,
            user_id: editingStaff?.user_id ?? null,
            booking_slug: desiredSlug,
            id: editingStaff?.id ?? crypto.randomUUID(),
            created_at: editingStaff?.created_at ?? demo.now.toISOString(),
            updated_at: demo.now.toISOString(),
          },
        });
      } else if (powers.writeMode === "governed") {
        const outcome = await submitCatalogChange(editingStaff ? "staff.update" : "staff.create", {
          ...staff,
          id: editingStaff?.id,
        });
        if (outcome === "pending") return outcome;
      } else if (powers.writeMode !== "direct") {
        throw new Error(t("shop.error.roleTeam"));
      } else {
        const { error: insertError } = editingStaff
          ? await supabase
              .from("staff")
              .update(staff)
              .eq("id", editingStaff.id)
              .eq("barbershop_id", shop.id)
              .select("id")
              .single()
          : await supabase.from("staff").insert(staff);
        if (insertError) throw insertError;
      }
      if (!demo) await loadCatalog();
      return "applied";
    } catch (err) {
      throw new Error(friendlyAuthError(err, t("catalog.staff.saveError")));
    } finally {
      setBusy(false);
    }
  }

  async function toggleStaff(row: Tables<"staff">): Promise<SaveOutcome> {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    if (demo) {
      if (!canManageTeam) throw new Error(t("shop.error.roleTeam"));
      demo.dispatch({ type: "staff.toggle", id: row.id });
      return "applied";
    }
    if (powers.writeMode === "governed") {
      try {
        const outcome = await submitCatalogChange("staff.toggle", {
          id: row.id,
          active: !row.active,
        });
        await loadCatalog();
        return outcome;
      } catch (changeError) {
        throw new Error(friendlyAuthError(changeError, t("shop.error.toggleStaff")));
      }
    }
    if (powers.writeMode !== "direct") throw new Error(t("shop.error.roleTeam"));
    const { error: updateError } = await supabase
      .from("staff")
      .update({ active: !row.active })
      .eq("barbershop_id", shop.id)
      .eq("id", row.id)
      .select("id")
      .single();
    if (updateError) throw new Error(friendlyAuthError(updateError, t("shop.error.toggleStaff")));
    await loadCatalog();
    return "applied";
  }

  /**
   * "Meu perfil e link": dono e sócio gravam como qualquer mudança da equipe (pode ir para
   * aprovação); os outros profissionais gravam só a própria linha (perfil e contatos públicos).
   */
  async function saveOwnProfile(draft: StaffDraft): Promise<SaveOutcome> {
    const own = ownStaffRow;
    if (!shop?.id || !own) throw new Error(t("shop.error.shopNotFound"));
    if (powers.society && powers.manageTeam) return saveStaff(draft, own);
    const change = {
      display_name: draft.display_name,
      bio: draft.bio,
      avatar_url: powers.ownPhoto ? draft.avatar_url : own.avatar_url,
      cover_url: powers.ownPhoto ? draft.cover_url : own.cover_url,
      public_whatsapp: draft.public_whatsapp,
      public_instagram: draft.public_instagram,
    };
    if (demo) {
      demo.dispatch({
        type: "staff.edit",
        staff: { ...own, ...change, updated_at: demo.now.toISOString() },
      });
      return "applied";
    }
    setBusy(true);
    try {
      const { error: updateError } = await supabase
        .from("staff")
        .update(change)
        .eq("id", own.id)
        .eq("barbershop_id", shop.id)
        .select("id")
        .single();
      if (updateError) throw updateError;
      await loadCatalog();
      return "applied";
    } catch (err) {
      throw new Error(friendlyAuthError(err, t("catalog.staff.saveError")));
    } finally {
      setBusy(false);
    }
  }

  /**
   * Só a lista de bloqueios (mesma consulta da carga): não regrava o funcionamento, para não
   * apagar o que está sendo editado na semana. Na demonstração, a carga já roda após cada ação.
   */
  async function loadBlocks() {
    if (demo || !shop?.id) return;
    const { data, error: blocksError } = await fetchUpcomingShopBlocks(shop.id);
    if (!blocksError) setBlocks(data ?? []);
  }

  /** Atendimentos de um dia, para o bloqueio avisar quem já está marcado no horário. */
  async function loadHoursDay(day: string): Promise<HoursAppointment[]> {
    if (demo) {
      return demo.appointments
        .filter((row) => shopDateKey(new Date(row.starts_at), shopTimeZone) === day)
        .map((row) => ({
          ...row,
          staff: demo.staff.find((member) => member.id === row.staff_id) ?? null,
          customer: {
            full_name:
              row.customer_id === demo.customerId
                ? demo.customerName
                : (demo.customers.find((customer) => customer.id === row.customer_id)?.name ??
                  null),
          },
        }));
    }
    const result = await fetchDayAppointments(day);
    if (result.error) throw result.error;
    return result.data ?? [];
  }

  /**
   * Grava o funcionamento da semana (o rascunho fica na aba). Devolve "pending" quando vira pedido
   * aos sócios; erros sobem com a frase pronta para aparecer junto do botão.
   */
  async function saveBusinessHours(rows: Tables<"business_hours">[]): Promise<SaveOutcome> {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    try {
      for (const row of rows) {
        // O banco devolve "HH:MM:SS" e o seletor grava "HH:MM": compara só horas e minutos.
        if (row.is_open && row.closes_at.slice(0, 5) <= row.opens_at.slice(0, 5)) {
          throw new Error(t("shop.error.closeAfterOpen", { day: t(weekdays[row.weekday]) }));
        }
      }
      if (demo) {
        if (!canEditBusinessHours) throw new Error(t("shop.error.roleHours"));
        demo.dispatch({ type: "hours.save", hours: rows });
        return "applied";
      } else if (powers.writeMode === "governed") {
        const applied = await submitProtectedChange("hours.replace", {
          hours: rows.map(({ weekday, is_open, opens_at, closes_at }) => ({
            weekday,
            is_open,
            opens_at,
            closes_at,
          })),
        });
        // O resultado aparece junto do botão Salvar, não no topo da página.
        setGovernanceMessage(null);
        if (!applied) return "pending";
      } else if (powers.writeMode !== "direct") {
        throw new Error(t("shop.error.roleHours"));
      } else {
        const payload = rows.map(({ weekday, is_open, opens_at, closes_at }) => ({
          barbershop_id: shop.id,
          weekday,
          is_open,
          opens_at,
          closes_at,
        }));
        const { error: saveError } = await supabase
          .from("business_hours")
          .upsert(payload, { onConflict: "barbershop_id,weekday" });
        if (saveError) throw saveError;
      }
      // Gravou: o salvo passa a ser o rascunho (sem recarregar a aba inteira).
      setBusinessHours(rows);
      return "applied";
    } catch (err) {
      throw new Error(friendlyAuthError(err, t("shop.error.saveHours")));
    }
  }

  async function createBlock(draft: BlockDraft): Promise<SaveOutcome> {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    try {
      // O horário escolhido é a hora da parede da loja; converte para o instante correto.
      const startsAt = shopDateTime(draft.date, `${draft.start}:00`, shopTimeZone);
      const endsAt = shopDateTime(draft.date, `${draft.end}:00`, shopTimeZone);
      if (endsAt <= startsAt) throw new Error(t("shop.error.blockEndAfterStart"));
      const block = {
        barbershop_id: shop.id,
        staff_id: ownBlocksOnly ? (actor?.staff_id ?? null) : draft.staffId,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        reason: draft.reason?.trim() || null,
      };
      if (demo) {
        if (!canManageOperations) throw new Error(t("shop.error.ownBlockOnly"));
        demo.dispatch({
          type: "block.add",
          block: { ...block, id: crypto.randomUUID(), created_at: demo.now.toISOString() },
        });
        return "applied";
      } else if (powers.writeMode === "governed" && !ownBlocksOnly) {
        const applied = await submitProtectedChange("availability.create", block);
        setGovernanceMessage(null);
        if (!applied) return "pending";
      } else if (powers.ownBlocks && actor?.staff_id && block.staff_id === actor.staff_id) {
        const { error: insertError } = await supabase.from("availability_blocks").insert(block);
        if (insertError) throw insertError;
      } else if (powers.writeMode !== "direct") {
        throw new Error(t("shop.error.ownBlockOnly"));
      } else {
        const { error: insertError } = await supabase.from("availability_blocks").insert(block);
        if (insertError) throw insertError;
      }
      await loadBlocks();
      return "applied";
    } catch (err) {
      throw new Error(friendlyAuthError(err, t("shop.error.createBlock")));
    }
  }

  async function deleteBlock(id: string): Promise<SaveOutcome> {
    if (!shop?.id) throw new Error(t("shop.error.shopNotFound"));
    try {
      if (demo) {
        // Como no real: quem só cuida da própria agenda remove só os próprios bloqueios.
        const target = demo.availabilityBlocks.find((row) => row.id === id);
        if (!canManageOperations || (ownBlocksOnly && target?.staff_id !== actor?.staff_id)) {
          throw new Error(t("shop.error.roleDeleteBlock"));
        }
        demo.dispatch({ type: "block.delete", id });
        return "applied";
      } else if (powers.writeMode === "governed" && !ownBlocksOnly) {
        const applied = await submitProtectedChange("availability.delete", { id });
        setGovernanceMessage(null);
        if (!applied) return "pending";
      } else if (powers.ownBlocks && actor?.staff_id) {
        const { error: deleteError } = await supabase
          .from("availability_blocks")
          .delete()
          .eq("barbershop_id", shop.id)
          .eq("id", id)
          .eq("staff_id", actor.staff_id);
        if (deleteError) throw deleteError;
      } else if (powers.writeMode !== "direct") {
        throw new Error(t("shop.error.roleDeleteBlock"));
      } else {
        const { error: deleteError } = await supabase
          .from("availability_blocks")
          .delete()
          .eq("barbershop_id", shop.id)
          .eq("id", id);
        if (deleteError) throw deleteError;
      }
      await loadBlocks();
      return "applied";
    } catch (err) {
      throw new Error(friendlyAuthError(err, t("shop.error.deleteBlock")));
    }
  }

  /**
   * Regras do agendamento (prazo, profissional, orientação e pesquisas). O rascunho fica no
   * cartão; aqui só grava e junta ao `settings` os campos salvos, sem apagar rascunhos de outros
   * cartões. Erros sobem para o cartão mostrar junto do botão.
   */
  async function saveBookingRules(draft: BookingRulesDraft): Promise<"applied" | "pending"> {
    if (!settings) throw new Error(t("shop.error.saveSettings"));
    const merge = (patch: Partial<Tables<"barbershop_settings">>) =>
      setSettings((current) => (current ? ({ ...current, ...patch } as typeof current) : current));
    if (demo) {
      if (!canManageShopSettings) throw new Error(t("shop.error.roleSettings"));
      const next = { ...settings, ...draft, updated_at: new Date().toISOString() };
      demo.dispatch({ type: "settings.save", settings: next });
      merge(draft);
      return "applied";
    }
    if (powers.writeMode === "governed") {
      const applied = await submitProtectedChange("settings.operational", {
        booking_instructions: draft.booking_instructions,
        booking_horizon_days: draft.booking_horizon_days,
        survey_program_enabled: draft.survey_program_enabled,
        waiting_enabled: settings.waiting_enabled,
        waiting_cutoff_minutes: settings.waiting_cutoff_minutes,
        staff_assignment_mode: draft.staff_assignment_mode,
      });
      if (applied) merge(draft);
      return applied ? "applied" : "pending";
    }
    if (powers.writeMode !== "direct") throw new Error(t("shop.error.roleSettings"));
    const { data, error: updateError } = await supabase
      .from("barbershop_settings")
      .update(draft)
      .eq("barbershop_id", settings.barbershop_id)
      .select(
        "booking_instructions, booking_horizon_days, survey_program_enabled, staff_assignment_mode",
      )
      .single();
    if (updateError) throw updateError;
    merge(data as Partial<Tables<"barbershop_settings">>);
    return "applied";
  }

  async function saveSlotMode(
    mode: SlotMode,
    stepMinutes: number,
    prepMinutes: number,
  ): Promise<"applied" | "pending"> {
    if (!settings) throw new Error(t("shop.error.saveSettings"));
    const change = {
      slot_mode: mode,
      slot_step_minutes: stepMinutes,
      ...(prepSupported ? { prep_minutes: prepMinutes } : {}),
    };
    if (demo) {
      if (!canManageShopSettings) throw new Error(t("shop.error.roleSettings"));
      const next = { ...settings, ...change };
      demo.dispatch({ type: "settings.save", settings: next });
      setSettings(next);
      return "applied";
    }
    if (powers.writeMode === "governed") {
      const applied = await submitProtectedChange("settings.operational", change);
      if (applied) await loadCatalog();
      return applied ? "applied" : "pending";
    }
    if (powers.writeMode !== "direct") throw new Error(t("shop.error.roleSettings"));
    const { data, error: updateError } = await supabase
      .from("barbershop_settings")
      .update(change)
      .eq("barbershop_id", settings.barbershop_id)
      .select("*")
      .single();
    if (updateError) throw updateError;
    setSettings(data);
    return "applied";
  }

  async function saveMinLead(minutes: number): Promise<"applied" | "pending"> {
    if (!settings) throw new Error(t("shop.error.saveSettings"));
    const change = { min_lead_minutes: minutes };
    if (demo) {
      if (!canManageShopSettings) throw new Error(t("shop.error.roleSettings"));
      const next = { ...settings, ...change };
      demo.dispatch({ type: "settings.save", settings: next });
      setSettings(next);
      return "applied";
    }
    if (powers.writeMode === "governed") {
      const applied = await submitProtectedChange("settings.operational", change);
      if (applied) await loadCatalog();
      return applied ? "applied" : "pending";
    }
    if (powers.writeMode !== "direct") throw new Error(t("shop.error.roleSettings"));
    const { data, error: updateError } = await supabase
      .from("barbershop_settings")
      .update(change)
      .eq("barbershop_id", settings.barbershop_id)
      .select("*")
      .single();
    if (updateError) throw updateError;
    setSettings(data);
    return "applied";
  }

  function openSlotModeSettings() {
    setTab("configuracoes");
    setSettingsSection("agendamento");
    // "Mudar" em "Assim seus clientes veem os horários" abre direto o ajuste da forma dos horários.
    window.setTimeout(() => setBookingItem(BOOKING_CARD_IDS.slots), 0);
  }

  // Quem faz cada serviço, quem entra no painel e o que espera os sócios (Serviços/Equipe).
  const catalogExtras = useCatalogExtras({
    shopId: shop?.id,
    demo: Boolean(demo),
    active: tab === "servicos" || tab === "equipe",
    withAccess: powers.society,
    withApprovals: !!actor && powers.society && !capabilities?.minorityReadOnly,
    revision: governanceRevision + services.length * 1000 + staff.length,
  });
  const catalogLinkOrigin = shop?.slug
    ? shopPublicOrigin({
        slug: shop.slug,
        customDomain: shop.custom_domain,
        customDomainStatus: shop.custom_domain_status,
      })
    : null;
  const canBookClients = scheduleTeam
    ? scheduleTeam.manageable.length > 0
    : !!(actor?.staff_id || powers.seeTeam);
  // Não reaproveita um formulário de reserva se a gestão foi retirada enquanto estava aberto.
  useEffect(() => {
    setBookOpen(false);
  }, [agendaKey]);
  useEffect(() => {
    if (demo) {
      setBookingReady(true);
      return;
    }
    if (!shop?.id || !canBookClients) {
      setBookingReady(false);
      return;
    }
    let cancelled = false;
    let retry: number | undefined;
    let tries = 0;
    const shopId = shop.id;
    const probe = () => {
      void supabase
        .rpc("find_shop_client", { p_shop_id: shopId, p_whatsapp: "0" })
        .then(({ error: probeError, status }) => {
          if (cancelled) return;
          // Com a função, "0" é recusado como WhatsApp inválido (22023); sem ela, PGRST202.
          if (probeError?.code === "22023") {
            setBookingReady(true);
            return;
          }
          setBookingReady(false);
          if (isMissingRpcError(probeError, status)) return;
          // Falha de rede ou do servidor: tenta de novo, sem esconder o botão até recarregar.
          tries += 1;
          if (tries < 6)
            retry = window.setTimeout(probe, Math.min(60_000, 5_000 * 2 ** (tries - 1)));
        });
    };
    probe();
    return () => {
      cancelled = true;
      if (retry) window.clearTimeout(retry);
    };
  }, [demo, shop?.id, canBookClients]);

  // Escopo, filtros, números do dia e linha do tempo da Agenda ficam em AgendaTab.
  const agendaToday = shopDateKey(demo?.now ?? new Date(), shopTimeZone);
  // Equipe sempre mostra o dia de HOJE de cada profissional. Quando a Agenda está aberta em
  // outro dia, os atendimentos de hoje são buscados à parte (só leitura, mesma consulta da Agenda).
  const [teamTodayAppointments, setTeamTodayAppointments] = useState<Array<{
    starts_at: string;
    ends_at: string;
    staff_id: string;
    status: string;
  }> | null>(null);
  useEffect(() => {
    if (tab !== "equipe" || agendaDay === agendaToday) return;
    if (demo) {
      setTeamTodayAppointments(
        demo.appointments.filter(
          (row) => shopDateKey(new Date(row.starts_at), shopTimeZone) === agendaToday,
        ),
      );
      return;
    }
    let cancelled = false;
    setTeamTodayAppointments(null);
    void fetchDayAppointments(agendaToday)
      .then((result) => {
        if (!cancelled) setTeamTodayAppointments(result.error ? null : result.data);
      })
      .catch(() => {
        if (!cancelled) setTeamTodayAppointments(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchDayAppointments usa shop/actor atuais
  }, [tab, agendaDay, agendaToday, demo, shopTimeZone, shop?.id, agendaRefresh]);
  const teamToday = agendaDay === agendaToday ? appointments : (teamTodayAppointments ?? null);
  const canEditServices = powers.editServices;
  const canChangeGlobalCatalog = powers.changeGlobalCatalog;
  // Tempo de preparo só depois da migration 20261005120000 (antes a coluna não vem do banco).
  const prepSupported = !!settings && "prep_minutes" in settings;
  const canCreateServices = powers.createServices;
  const canManageTeam = powers.manageTeam;
  // Horários inclui os próprios bloqueios, então o parceiro também entra.
  const canManageOperations = powers.manageOperations;
  const canEditBusinessHours = powers.editBusinessHours;
  // Parceiro sem poder de operação cria e remove apenas os próprios bloqueios.
  const ownBlocksOnly = powers.ownBlocksOnly;
  // Ajustes da loja continuam restritos a quem gerencia a operação inteira.
  const canManageShopSettings = powers.manageShopSettings;
  const generalSettings = canManageShopSettings && powers.ownerLike;
  const canViewMoney = powers.viewMoney;
  // Identidade visual só da marca da loja: dono/co-dono com poder de aplicar.
  const canManageBranding = powers.manageBranding;
  const canManageShopChannels = powers.manageShopChannels;
  // Ao trocar de loja, as permissões da nova ainda estão chegando: nada fica liberado.
  const opening = acting.kind === "member" && !powers.ready;
  // Seções operacionais (agendamento, pontos, endereços) exigem gerir a operação; avisos do
  // Google, pedido de saída e idioma ficam abertos ao parceiro e ao funcionário.
  // Cartão de profissional de quem está vendo (o mais novo da lista da loja, senão o da sessão).
  const ownStaffRow = actor?.staff_id
    ? (staff.find((member) => member.id === actor.staff_id) ?? actor.staff ?? null)
    : null;
  const oportunidades = useOportunidades(!demo ? shop?.id : undefined, viewerId);
  const mostraProdutos = useAcessoProdutos(!demo ? shop?.id : undefined, viewerId);
  const settingsSections: SettingsSection[] = [
    ...(mostraProdutos ? (["produtos"] as const) : []),
    ...(canManageBranding ? (["aparencia"] as const) : []),
    ...(canManageShopSettings ? (["agendamento"] as const) : []),
    ...(!demo && generalSettings ? (["pontos"] as const) : []),
    ...(canManageShopChannels || powers.googleOwn ? (["avisos"] as const) : []),
    ...(powers.society || (powers.ownPayments && ownStaffRow) ? (["pagamentos"] as const) : []),
    ...(!demo && generalSettings ? (["enderecos"] as const) : []),
    // Meu perfil e link: todo profissional (foto, nome, "sobre" e o link para divulgar).
    ...(powers.ownProfile && ownStaffRow ? (["perfil"] as const) : []),
    // Equipe e sociedade: todo papel vê "Seu acesso nesta barbearia" (e, quando pode, a saída).
    // Na demonstração também (sociedade fictícia e saída simulada).
    ...(actor || managedShop ? (["equipe"] as const) : []),
    "idioma",
    // Troca de senha: fica em Ajustes, no grupo "Sua conta" (fora da demonstração).
    ...(!demo && !managedShop ? (["conta"] as const) : []),
  ];
  // A aba Ajustes aparece sempre que houver alguma seção permitida ao papel (idioma, no mínimo).
  const canOpenSettings = !!shop && powers.ready && settingsSections.length > 0;
  // Estado do WhatsApp e prêmios esperando entrega, para o menu de Ajustes mostrar sem abrir.
  const settingsSignals = useSettingsSignals({
    shopId: shop?.id,
    active: tab === "configuracoes" && settingsSection === null,
    demo: Boolean(demo),
    channels: false,
    loyalty: generalSettings && settings?.loyalty_enabled === true,
  });
  // Passo do guia "Deixe sua barbearia pronta" (Agenda e "Precisa da sua atenção" em Ajustes).
  const activeStaffCount = staff.filter((member) => member.active).length;
  const openSetupTarget = (target: SetupTarget) => {
    if (target === "horarios" || target === "servicos") return setTab(target);
    setTab("configuracoes");
    if (target === "equipe") return setSettingsSection("equipe");
    setSettingsSection("aparencia");
    if (target === "landing") setLandingOpen(true);
    else {
      setBrandStep("logo");
      setBrandOpen(true);
    }
  };
  // Sociedade num lugar só (Ajustes → Equipe e sociedade): decisões, pessoas e %, convites,
  // permissões, o próprio acesso e a saída. As outras telas só levam até lá.
  const [teamInvite, setTeamInvite] = useState<TeamInviteRequest | null>(null);
  const teamInviteContext = useMemo(
    () => ({ request: teamInvite, clear: () => setTeamInvite(null) }),
    [teamInvite],
  );
  const [teamPanel, setTeamPanel] = useState("decisions");
  const [addressPanel, setAddressPanel] = useState("link");
  function openTeamSection(anchor: string) {
    setTeamPanel(
      anchor === "team-access" ? "people" : anchor === "team-mine" ? "access" : "decisions",
    );
    setTab("configuracoes");
    setSettingsSection("equipe");
    window.setTimeout(
      () => document.getElementById(anchor)?.scrollIntoView({ block: "start", behavior: "smooth" }),
      160,
    );
  }
  const teamSectionOpen = settingsSections.includes("equipe");
  // "Ver pedido" (Serviços/Equipe/Horários): leva direto às decisões entre donos.
  const openApprovals =
    teamSectionOpen && !managedShop ? () => openTeamSection("team-decisions") : undefined;
  // Pessoas e papéis, convites e permissões (dono/sócio). Com nome: abre o convite já preenchido.
  const openTeamAccess =
    teamSectionOpen && powers.society && powers.manageTeam
      ? (invite?: { name?: string; staffId?: string }) => {
          if (invite)
            setTeamInvite({ nonce: Date.now(), name: invite.name, staffId: invite.staffId });
          openTeamSection("team-access");
        }
      : undefined;
  // "Abrir Pessoas e papéis" (saída da barbearia): fica na mesma tela, logo acima.
  const openPeople = openTeamAccess ? () => openTeamAccess() : undefined;

  /**
   * Troca de loja explícita: volta à Agenda da nova loja, fecha a seção de Ajustes e o filtro
   * de profissional. As permissões da nova loja chegam antes de liberar qualquer controle.
   */
  function switchShop(id: string) {
    // Na pergunta de entrada, escolher a loja atual também conta (e fica lembrada).
    setEntryStep("ready");
    if (id === actor?.id) return;
    setSelectedActorId(id);
    setTab("agenda");
    setSettingsSection(null);
    setAgendaFocusStaff(null);
    setHoursBlockRequest(null);
  }

  useEffect(() => {
    // Só redireciona com capacidades já resolvidas — evita bounce enquanto a matriz carrega.
    if (pendingEntry || !powers.ready) return;
    if (tab === "servicos" && !canEditServices) setTab("agenda");
    if (tab === "equipe" && !canManageTeam) setTab("agenda");
    if (tab === "horarios" && !canManageOperations) setTab("agenda");
    if (tab === "configuracoes" && !canOpenSettings) setTab("agenda");
    // "Equipe" na Agenda some sozinho para quem não vê a loja toda (ver AgendaTab).
  }, [
    tab,
    canEditServices,
    canManageTeam,
    canManageOperations,
    canOpenSettings,
    powers.ready,
    pendingEntry,
  ]);

  // Erro de uma aba não fica à mostra na outra.
  useEffect(() => {
    setError(null);
    // O filtro "agenda dele" (vindo de Equipe) vale só para aquela visita à Agenda.
    if (tab !== "agenda") setAgendaFocusStaff(null);
    // O aviso de mudança protegida é da tela que salvou: não acompanha a troca de aba.
    setGovernanceMessage(null);
  }, [tab]);

  // "Mudança aplicada" é confirmação, não pendência: some em 4 s (a pendência fica até fechar).
  useEffect(() => {
    if (!governanceMessage || governanceMessage !== tNow("shop.governance.applied")) return;
    const timer = window.setTimeout(() => setGovernanceMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [governanceMessage]);

  const shopNavItems = (
    [
      { id: "agenda" as const, icon: Calendar, label: t("shop.nav.agenda") },
      {
        id: "servicos" as const,
        icon: Scissors,
        // Na barra de baixo fica "Serviços" (uma linha, igual às outras abas); "Meus serviços"
        // aparece no título da aba e na faixa da página.
        label: t("shop.nav.services"),
      },
      { id: "equipe" as const, icon: Users, label: t("shop.nav.team") },
      { id: "horarios" as const, icon: Clock3, label: t("shop.nav.hours") },
      { id: "configuracoes" as const, icon: Settings2, label: t("shop.nav.settings") },
    ] as const
  ).filter(({ id }) => {
    if (id === "servicos") return canEditServices;
    if (id === "equipe") return canManageTeam;
    if (id === "horarios") return canManageOperations;
    if (id === "configuracoes") return canOpenSettings;
    return true;
  });
  const activeNavIndex = shopNavItems.findIndex((item) => item.id === tab);

  const brandStyle =
    !interno && settings
      ? brandVariables(
          settings.primary_color,
          settings.accent_color,
          settings.font_family,
          settings.custom_font_url,
          settings.header_font_weight,
          settings.header_font_style,
          settings.corner_style,
        )
      : null;

  if (entryStep === "host" || (shop && lojaConsultada !== shop.id)) return <Abertura />;
  if (shop && erroDaMarca) return <Abertura erro={erroDaMarca} tentar={() => void loadCatalog()} />;

  const Frame = interno ? "div" : WorkspaceFrame;
  const Conteudo = interno ? "section" : "main";
  return (
    <Frame
      className={
        interno
          ? "plat-edicao-conteudo"
          : `arena-workspace shop-workspace min-h-screen bg-background text-foreground ${brandFontScopeClass(settings?.font_scope)} ${brandCornerClass(settings?.corner_style)} ${settings?.floating_chrome ? "brand-chrome-floating" : ""}`
      }
      data-tema-loja={brandStyle?.["--brand-esquema"]}
      style={brandStyle ? (brandStyle as CSSProperties) : undefined}
    >
      {!interno && (
        <>
          <BrandRootVariables vars={brandStyle} />
          <FontesDaPagina
            familia={settings?.font_family}
            peso={settings?.header_font_weight}
            estilo={settings?.header_font_style}
            url={settings?.custom_font_url}
            faces={settings?.custom_font_faces}
          />
          <PasswordChangeGate userId={viewerId} disabled={Boolean(demo)} />
          {!demo && actor && shop && (
            <ShopWelcomeDialog
              pending={
                (actor as { welcome_seen_at?: string | null }).welcome_seen_at === null &&
                entryTerms?.userId === viewerId &&
                entryTerms.withDpa === powers.ownerLike &&
                !entryTerms.pending
              }
              userId={viewerId}
              memberId={actor.id}
              memberUpdatedAt={actor.updated_at}
              shopId={shop.id}
              shopName={shop.name}
              role={actor.role}
              percent={actor.ownership_percent}
              capabilities={accessCapabilities}
            />
          )}
          <TermsUpdateGate
            userId={viewerId}
            disabled={Boolean(demo)}
            withDpa={!managedShop && powers.ownerLike}
            onPendingChange={setEntryTerms}
          />
          <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-xl px-4 py-3">
            {/* No celular o cabeçalho fica numa faixa fixa de 70rem; a partir de 768 px (coluna
            estreita no tablet, completa no computador) o styles.css tira o limite e o nome fica
            sobre a coluna, com as ações à direita. Nos dois casos ele não muda de posição ao
            trocar de aba nem aperta o nome da loja e o selo do papel. */}
            <div className="workspace-header-grid mx-auto flex w-full max-w-[70rem] items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                {/* Onde estou e com que papel: nome da loja (troca de loja) + selo do papel. */}
                {pendingEntry ? (
                  <h1 className="sr-only">
                    {t(entryStep === "choose" ? "shop.choose.title" : "shop.entry.opening")}
                  </h1>
                ) : acting.kind === "none" ? (
                  // Sem loja: o topo não fala de loja nenhuma. O admin vê o selo da plataforma.
                  <>
                    <h1 className="sr-only">
                      {t(
                        acting.reason === "platform-admin"
                          ? "shop.noShop.adminTitle"
                          : "shop.noShop.title",
                      )}
                    </h1>
                    {acting.reason === "platform-admin" && (
                      <StatusBadge
                        tone={PLATFORM_META.tone}
                        icon={PLATFORM_META.icon}
                        label={t(PLATFORM_META.label)}
                        className="max-w-full"
                      />
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex min-w-0 items-center gap-2">
                      {shop &&
                        (settings?.logo_url ? (
                          <span className="quadro-logo-loja size-8">
                            <img src={enderecoPublicoDaLogo(settings.logo_url)} alt="" />
                          </span>
                        ) : (
                          <SeloBarbearia
                            lojaId={shop.id}
                            tema={settings}
                            nome={settings?.display_name || shop.name}
                            className="shrink-0"
                            tamanho={32}
                          />
                        ))}
                      <ShopSwitcher
                        name={nomeDaMarca(
                          settings?.display_name || shop?.name || t("shop.header.shopFallback"),
                          settings?.brand_name_case,
                        )}
                        shops={shopChoices}
                        currentId={actor?.id ?? ""}
                        onSwitch={switchShop}
                      />
                    </div>
                    {/* Selo do papel tocável ("Dono · 50%" + modo da sociedade): abre "Seu acesso".
                    shop_admin antigo: dono legítimo da loja que abriu (antes da equipe existir). */}
                    {managedShop ? (
                      isPlatformApexHost() && (
                        <a
                          className="inline-flex min-h-11 items-center gap-1 rounded-[var(--button-radius)] px-2 text-sm"
                          href={
                            "/platform?aba=barbearias&loja=" + encodeURIComponent(managedShop.id)
                          }
                        >
                          <ArrowLeft className="size-4" aria-hidden /> {t(PLATFORM_META.label)}
                        </a>
                      )
                    ) : (
                      <RoleAccessButton
                        role={actor?.role ?? "owner"}
                        percent={actor?.ownership_percent}
                        mode={governanceMode}
                        capabilities={actor ? accessCapabilities : null}
                        approvers={approvers}
                        onOpenTeam={
                          settingsSections.includes("equipe")
                            ? // Dono/sócio: decisões da sociedade; demais papéis: "Seu acesso" e a saída.
                              () =>
                                openTeamSection(
                                  isOwnerRole(actor?.role) ? "team-decisions" : "team-mine",
                                )
                            : undefined
                        }
                        className="mt-0.5"
                      />
                    )}
                  </>
                )}
              </div>

              <div className="workspace-header-actions flex shrink-0 items-center gap-1.5 sm:gap-2">
                <ThemeToggle />

                {headerActions}
                {/* Na demonstração a visão Plataforma e a saída ficam no frasco e no menu da conta. */}
                {!demo && (
                  <ShopAccountMenu
                    name={profile.profile?.full_name || profile.user.email || t("eq.account.open")}
                    email={profile.user.email}
                    // Mesmo papel do selo do topo (o shop_admin antigo aparece como Dono).
                    role={actor?.role ?? (acting.kind === "legacy-admin" ? "owner" : undefined)}
                    percent={actor?.ownership_percent}
                    shopName={shop?.name}
                    shops={shopChoices}
                    currentShopId={actor?.id ?? ""}
                    onSwitchShop={switchShop}
                    areas={myAreas}
                    currentBarbershopId={shop?.id ?? null}
                    onSignOut={() => void signOut()}
                  />
                )}
              </div>
            </div>
          </header>
        </>
      )}
      {interno && (
        <nav className="plat-edicao-secoes" aria-label={t("shop.nav.aria")}>
          {shopNavItems.map(({ id, icon: Icon, label }) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </nav>
      )}

      {/* Largura de leitura por aba no computador (styles.css, --app-read-width): a Agenda tem a
          própria classe (duas colunas); Serviços, Equipe, Horários e Ajustes usam a larga. */}
      <Conteudo
        ref={mainRef}
        className={
          interno
            ? "min-w-0 space-y-6 pb-4"
            : `mx-auto max-w-3xl space-y-6 p-4 pb-8 ${
                tab === "agenda"
                  ? "shop-agenda-wide"
                  : tab === "servicos" ||
                      tab === "equipe" ||
                      tab === "horarios" ||
                      tab === "configuracoes"
                    ? "shop-wide"
                    : ""
              }`
        }
      >
        <PwaInstallBanner />
        {!demo && actor && shop && capabilities?.individualAccess && (
          <ShopAdminInbox
            key={actor.id}
            shopId={shop.id}
            timeZone={shopTimeZone}
            showHistory={tab === "configuracoes" && settingsSection === "equipe"}
            ownActions={{
              services:
                powers.ownCatalog && ownStaffRow
                  ? { label: "eq.mine.ownServices", open: () => setTab("servicos") }
                  : undefined,
              hours:
                ownBlocksOnly && ownStaffRow
                  ? { label: "eq.mine.ownBlocks", open: () => setTab("horarios") }
                  : undefined,
              team:
                powers.ownProfile && ownStaffRow
                  ? {
                      label: "settingsHub.section.perfil",
                      open: () => {
                        setTab("configuracoes");
                        setSettingsSection("perfil");
                      },
                    }
                  : undefined,
            }}
            actions={{
              produtos: mostraProdutos
                ? () => {
                    setTab("configuracoes");
                    setSettingsSection("produtos");
                  }
                : undefined,
              services: canChangeGlobalCatalog ? () => setTab("servicos") : undefined,
              hours: canEditBusinessHours ? () => setTab("horarios") : undefined,
              team: canManageTeam ? () => setTab("equipe") : undefined,
              settings: canManageShopSettings
                ? () => {
                    setTab("configuracoes");
                    setSettingsSection("agendamento");
                  }
                : undefined,
              brand: canManageBranding
                ? () => {
                    setTab("configuracoes");
                    setSettingsSection("aparencia");
                  }
                : undefined,
              members: openPeople,
              calendar:
                powers.googleOwn && powers.ownerLike && !capabilities.minorityReadOnly
                  ? () => {
                      setTab("configuracoes");
                      setSettingsSection("avisos");
                    }
                  : undefined,
              permissions: capabilities.manageSociety
                ? () => openTeamSection("team-access")
                : undefined,
              shop: generalSettings
                ? () => {
                    setTab("configuracoes");
                    setSettingsSection("enderecos");
                  }
                : undefined,
              loyalty: generalSettings
                ? () => {
                    setTab("configuracoes");
                    setSettingsSection("pontos");
                  }
                : undefined,
            }}
          />
        )}
        <ApprovalNoteContext.Provider value={approvalNote}>
          <div key={JSON.stringify([tab, actor?.id, capabilities])} className="mb-panel space-y-6">
            {/* 2 ou mais lojas e nenhuma escolha salva: a pessoa escolhe (e fica lembrado). */}
            {entryStep === "choose" && (
              <section className="app-action-card space-y-3 p-4 sm:p-5">
                <SectionHeader
                  icon={Store}
                  title={t("shop.choose.title")}
                  description={t("shop.choose.hint")}
                />
                <ShopList shops={shopChoices} currentId="" onPick={switchShop} />
              </section>
            )}
            {!shop &&
              !pendingEntry &&
              (acting.kind === "none" && acting.reason === "platform-admin" ? (
                // Admin da plataforma sem vínculo de equipe: entra numa loja só pela demonstração.
                <EmptyState
                  tone="store"
                  title={t("shop.noShop.adminTitle")}
                  description={t("shop.noShop.adminDescription")}
                  action={
                    <Link to="/platform" className="action-button action-confirm min-h-11">
                      <ArrowLeft className="size-4" aria-hidden />
                      {t("shop.noShop.backPlatform")}
                    </Link>
                  }
                />
              ) : (
                <EmptyState
                  tone="scissors"
                  title={t("shop.noShop.title")}
                  description={t("shop.noShop.description")}
                />
              ))}
            {/* Troca de loja: nada da loja anterior fica valendo enquanto as permissões chegam. */}
            {opening && actor && accessFailed === actor.id && (
              <Notice
                tone="danger"
                title={t("team.perm.loadError")}
                action={{
                  label: t("eq.common.retry"),
                  onClick: () => setAccessRetry((n) => n + 1),
                }}
              />
            )}
            {opening && shop && accessFailed !== actor?.id && (
              <LoadingState
                variant="cards"
                count={2}
                label={t("shop.switch.opening", { name: shop.name })}
              />
            )}
            {/* Na Agenda o erro aparece junto da lista, com "Tentar de novo". */}
            {/* Serviços e Equipe mostram o erro de carga dentro da aba, com "Tentar de novo". */}
            {/* Horários também: o erro de carga fica dentro de "Sua semana". */}
            {error &&
              tab !== "agenda" &&
              tab !== "servicos" &&
              tab !== "equipe" &&
              tab !== "horarios" && <p className="text-sm text-destructive">{error}</p>}
            {/* Mudança aplicada: verde, some sozinha. Aguardando sócios: âmbar, até fechar. */}
            {governanceMessage && (
              <Notice
                tone={governanceMessage === t("shop.governance.applied") ? "success" : "pending"}
                title={governanceMessage}
                action={
                  governanceMessage !== t("shop.governance.applied") && openApprovals
                    ? {
                        label: t("eq.common.seeRequest"),
                        icon: Hourglass,
                        onClick: openApprovals,
                      }
                    : undefined
                }
                onDismiss={() => setGovernanceMessage(null)}
              />
            )}
            {loading &&
              tab !== "agenda" &&
              tab !== "servicos" &&
              tab !== "equipe" &&
              tab !== "horarios" && (
                <p className="text-sm text-muted-foreground">{t("shop.loading")}</p>
              )}

            {tab === "agenda" && shop && !opening && (
              <AgendaTab
                key={agendaKey}
                agendaLevels={scopedAgendas ? agendaLevels : undefined}
                shopId={shop.id}
                timeZone={shopTimeZone}
                actor={actor ? { role: actor.role, staff_id: actor.staff_id } : null}
                canSeeTeam={scheduleTeam?.seeTeam ?? powers.seeTeam}
                canViewMoney={canViewMoney}
                canViewScore={
                  !actor || !!capabilities?.viewOwnScore || !!capabilities?.viewGlobalReports
                }
                canViewTeamMoney={!actor || !!capabilities?.viewShopFinancials}
                canManageOperations={canManageOperations}
                onOpenHours={() => setTab("horarios")}
                day={agendaDay}
                today={agendaToday}
                onDayChange={setAgendaDay}
                focusStaffId={agendaFocusStaff}
                publicOrigin={catalogLinkOrigin}
                shopName={settings?.display_name || shop.name}
                onBookClient={
                  bookingReady && canBookClients
                    ? (request) => {
                        setBookRequest(request);
                        setBookOpen(true);
                      }
                    : undefined
                }
                loading={loading}
                error={error}
                refreshing={refreshingAgenda}
                onRefresh={demo ? null : () => setAgendaRefresh((value) => value + 1)}
                revision={agendaRefresh}
                appointments={appointments}
                staff={scheduleTeam?.visible ?? staff}
                services={services}
                businessHours={businessHours}
                blocks={
                  scopedAgendas
                    ? blocks.filter((b) => !b.staff_id || Object.hasOwn(agendaLevels, b.staff_id))
                    : blocks
                }
                settings={settings}
                cancellationDetails={cancellationDetails}
                waiting={waiting}
                updating={busy || !!updatingAppointment}
                actions={{
                  setStatus: setAppointmentStatus,
                  cancel: cancelAgendaAppointment,
                  stopSeries: stopSeriesFromShop,
                }}
                setup={
                  !demo &&
                  !loading &&
                  settings &&
                  powers.ownerLike &&
                  !capabilities?.minorityReadOnly && (
                    <>
                      {/* Mudanças esperando a decisão dos donos: no topo, com um botão que leva lá. */}
                      {pendingDecisions > 0 && openApprovals && (
                        <Notice
                          tone="pending"
                          icon={Hourglass}
                          role="none"
                          title={
                            pendingDecisions === 1
                              ? t("eq.attention.decisionsOne")
                              : t("eq.attention.decisionsMany", { count: pendingDecisions })
                          }
                          action={{ label: t("eq.attention.review"), onClick: openApprovals }}
                        >
                          {t("eq.attention.decisionsHint")}
                        </Notice>
                      )}
                      <ShopSetupChecklist
                        shopId={shop.id}
                        publicUrl={shopPublicOrigin({
                          slug: shop.slug,
                          customDomain: shop.custom_domain,
                          customDomainStatus: shop.custom_domain_status,
                        })}
                        services={services}
                        businessHours={businessHours}
                        settings={settings}
                        staffCount={activeStaffCount}
                        onOpen={openSetupTarget}
                      />
                    </>
                  )
                }
                extras={[
                  ...(oportunidades
                    ? [
                        {
                          id: "oportunidades",
                          icon: IconeOportunidades,
                          label: t("intel.titulo"),
                          wide: true,
                          content: (
                            <PainelOportunidades
                              key={shop.id + viewerId + (actor?.id ?? "")}
                              loja={shop.id}
                              usuario={viewerId}
                              config={oportunidades}
                            />
                          ),
                        },
                      ]
                    : []),
                  ...(powers.ownWallet && actor?.staff_id
                    ? [
                        {
                          id: "partner",
                          icon: Wallet,
                          label: t("agenda.extra.partner"),
                          wide: true,
                          content: (
                            <PartnerOverview
                              shopId={shop.id}
                              staffId={actor.staff_id}
                              shopSlug={shop.slug}
                              bookingSlug={actor.staff?.booking_slug}
                              customDomain={shop.custom_domain}
                              customDomainStatus={shop.custom_domain_status}
                              shopName={settings?.display_name || shop.name}
                            />
                          ),
                        },
                      ]
                    : []),
                  ...(powers.suggestions && actor?.staff_id
                    ? [
                        {
                          id: "suggestions",
                          icon: Lightbulb,
                          label: t("agenda.extra.suggestions"),
                          count: suggestionCount ?? undefined,
                          countLabel:
                            suggestionCount != null
                              ? t("team.suggest.countAria", { count: suggestionCount })
                              : undefined,
                          content: (
                            <PartnerCatalogSuggestions
                              shopId={shop.id}
                              staffId={actor.staff_id}
                              onCount={setSuggestionCount}
                            />
                          ),
                        },
                      ]
                    : []),
                  ...(actor && powers.society
                    ? [
                        {
                          id: "clients",
                          icon: Users,
                          label: t("shop.clients.title"),
                          content: (
                            <div className="rounded-2xl border border-border bg-card p-4">
                              <ClientDirectory
                                query={clientsQuery}
                                onQuery={setClientsQuery}
                                shopId={shop.id}
                                staffId={actor.staff_id}
                                scope="shop"
                                title={t("shop.clients.title")}
                                openOnHash="agenda-extra-clients"
                                publicOrigin={catalogLinkOrigin}
                                shopName={settings?.display_name || shop.name}
                              />
                            </div>
                          ),
                          // Na janela do celular (já com título e X): só a lista, sem cartão
                          // dentro de cartão nem título repetido.
                          windowContent: (
                            <ClientDirectory
                              query={clientsQuery}
                              onQuery={setClientsQuery}
                              shopId={shop.id}
                              staffId={actor.staff_id}
                              scope="shop"
                              title={t("shop.clients.title")}
                              embedded
                              publicOrigin={catalogLinkOrigin}
                              shopName={settings?.display_name || shop.name}
                            />
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            )}

            {tab === "agenda" && shop && !opening && bookingReady && canBookClients && (
              <BookClientDialog
                open={bookOpen}
                onOpenChange={setBookOpen}
                shopId={shop.id}
                shopName={settings?.display_name || shop.name}
                publicOrigin={catalogLinkOrigin}
                timeZone={shopTimeZone}
                today={agendaToday}
                staff={scheduleTeam?.manageable ?? staff}
                services={services}
                businessHours={businessHours}
                ownStaffId={actor?.staff_id ?? null}
                canBookForOthers={scheduleTeam?.bookForOthers ?? powers.seeTeam}
                horizonDays={settings?.booking_horizon_days ?? 14}
                request={bookRequest}
                onBooked={({ day }) => {
                  if (day !== agendaDay) setAgendaDay(day);
                  else if (!demo) setAgendaRefresh((value) => value + 1);
                }}
              />
            )}

            {tab === "servicos" && shop && !opening && (
              <ServicesTab
                shopId={shop.id}
                services={services}
                staff={staff}
                terms={catalogExtras.terms}
                loading={loading}
                loadError={error ?? catalogLoadError}
                catalogLoadFailed={Boolean(catalogLoadError)}
                onRetry={() => void loadCatalog()}
                canCreate={canCreateServices}
                canEdit={canEditServices}
                canChangeGlobal={canChangeGlobalCatalog}
                ownCatalog={powers.ownCatalog}
                canSuggest={powers.suggestions}
                shopTerms={shopServiceTerms}
                prepSupported={prepSupported}
                shopPrep={validPrepMinutes(settings?.prep_minutes)}
                awaiting={catalogExtras.awaiting}
                // "Assim seus clientes veem os horários" fica em Horários e em Ajustes → Agendamento:
                // repetido em Serviços, só alongava a lista (simplificação de 16/10/2026).
                slotNotice={null}
                actions={{
                  save: saveService,
                  toggle: toggleService,
                  remove: removeService,
                  uploadImage: (file) => uploadCatalogPicture(file, "service"),
                }}
                onOpenApprovals={openApprovals}
              />
            )}
            {tab === "equipe" && shop && !opening && (
              <TeamTab
                shopId={shop.id}
                staff={staff}
                services={services}
                terms={catalogExtras.terms}
                loading={loading}
                loadError={error ?? catalogLoadError}
                catalogLoadFailed={Boolean(catalogLoadError)}
                onRetry={() => void loadCatalog()}
                awaiting={catalogExtras.awaiting}
                linkOrigin={catalogLinkOrigin}
                timeZone={shopTimeZone}
                today={
                  teamToday
                    ? {
                        appointments: teamToday,
                        blocks,
                        dayStart: shopDayRange(agendaToday, shopTimeZone).start.getTime(),
                        dayEnd: shopDayRange(agendaToday, shopTimeZone).end.getTime(),
                        now: (demo?.now ?? new Date()).getTime(),
                      }
                    : null
                }
                access={catalogExtras.access}
                onInvite={
                  openTeamAccess ? (name, staffId) => openTeamAccess({ name, staffId }) : undefined
                }
                onOpenAccess={openTeamAccess ? () => openTeamAccess() : undefined}
                actions={{
                  save: saveStaff,
                  toggle: toggleStaff,
                  remove: removeStaff,
                  uploadPhoto: (file) => uploadCatalogPicture(file, "staff"),
                }}
                onOpenAgenda={(staffId) => {
                  setAgendaFocusStaff(staffId);
                  setAgendaDay(agendaToday);
                  setTab("agenda");
                }}
                onBlockTime={
                  canManageOperations
                    ? (staffId) => {
                        setHoursBlockRequest({ staffId });
                        setTab("horarios");
                      }
                    : undefined
                }
                onOpenApprovals={openApprovals}
              />
            )}

            {tab === "horarios" && shop && !opening && (
              <HoursTab
                shopId={shop.id}
                timeZone={shopTimeZone}
                demoNow={demo?.now}
                hours={businessHours}
                blocks={blocks}
                staff={staff}
                loading={loading}
                loadError={hoursLoadError}
                onRetry={() => void loadCatalog()}
                canEditHours={canEditBusinessHours}
                ownStaffId={ownBlocksOnly ? (actor?.staff_id ?? null) : null}
                slotNotice={{
                  settings,
                  services,
                  onOpenSettings: canManageShopSettings ? openSlotModeSettings : undefined,
                }}
                onSaveHours={saveBusinessHours}
                onCreateBlock={createBlock}
                onDeleteBlock={deleteBlock}
                loadDayAppointments={loadHoursDay}
                blockRequest={hoursBlockRequest}
                onBlockRequestHandled={() => setHoursBlockRequest(null)}
                onOpenApprovals={openApprovals}
                weeklyBreaks={{
                  canManageShop:
                    !ownBlocksOnly &&
                    (powers.writeMode === "direct" ||
                      (!!capabilities?.canProposeOperations && !!capabilities.manageOperations)),
                  canManageStaff:
                    !ownBlocksOnly &&
                    (!!demo ||
                      powers.writeMode === "direct" ||
                      ((!!capabilities?.canApplyOperations || !!capabilities?.routineDirect) &&
                        !!capabilities?.manageOperations)),
                  onChanged: () => {
                    if (!demo) {
                      setGovernanceRevision((value) => value + 1);
                      void loadBlocks();
                    }
                  },
                }}
              />
            )}

            {tab === "configuracoes" && shop && !opening && settings && (
              <section className="space-y-6">
                <div>
                  <div className="workspace-section-title app-section-title">
                    <WorkspaceHeading>
                      <Settings2 />
                      <h2>{t("shop.nav.settings")}</h2>
                    </WorkspaceHeading>
                  </div>
                </div>

                <SettingsHub
                  manterClubeNoPainel={Boolean(managedShop)}
                  itemLocal={interno ? { valor: bookingItem, mudar: setBookingItem } : undefined}
                  sections={settingsSections}
                  section={settingsSection}
                  onSectionChange={setSettingsSection}
                  onBack={
                    settingsSection === "agendamento" && bookingItem
                      ? () => setBookingItem(null)
                      : undefined
                  }
                  setupGuideShopId={!demo && powers.ownerLike ? shop.id : undefined}
                  onSetupGuideShown={() => {
                    setSettingsSection(null);
                    setTab("agenda");
                  }}
                  setupGuide={
                    // Mesmas condições do guia na Agenda (fora da demonstração e só com o
                    // catálogo carregado, para não mostrar um passo errado por um instante).
                    !demo && !loading && powers.ownerLike
                      ? {
                          shopId: shop.id,
                          services,
                          businessHours,
                          staffCount: activeStaffCount,
                          onOpenStep: openSetupTarget,
                        }
                      : undefined
                  }
                  overview={{
                    shopName: shop.name,
                    settings,
                    publicUrl: shopPublicOrigin({
                      slug: shop.slug,
                      customDomain: shop.custom_domain,
                      customDomainStatus: shop.custom_domain_status,
                    }),
                    customDomain: shop.custom_domain,
                    customDomainStatus: shop.custom_domain_status,
                    timeZone: shopTimeZone,
                    ...settingsSignals,
                    pendingDecisions,
                    ownProfile: ownStaffRow
                      ? {
                          id: ownStaffRow.id,
                          name: ownStaffRow.display_name,
                          avatarUrl: ownStaffRow.avatar_url ?? null,
                          link:
                            ownStaffRow.booking_slug && catalogLinkOrigin
                              ? `${catalogLinkOrigin}/${ownStaffRow.booking_slug}`
                              : null,
                        }
                      : undefined,
                    // Quem não é da sociedade vê ali o próprio acesso e, quando pode, a saída.
                    teamHint: powers.society
                      ? undefined
                      : powers.leaveShop
                        ? t("eq.settings.teamHintAssociate")
                        : t("eq.settings.teamHintEmployee"),
                    // Sem os canais da loja, "Avisos" só tem a própria agenda do Google.
                    avisosHint: canManageShopChannels ? undefined : t("settingsHub.hint.avisosOwn"),
                  }}
                  renderSection={(section) => {
                    const shopLink = (withDomainShortcut: boolean) => {
                      const landing = parseLandingConfig(settings.landing);
                      return (
                        <ShopLinkCard
                          accent={settings.accent_color}
                          lojaId={shop.id}
                          nome={settings.display_name || shop.name}
                          publicUrl={shopPublicOrigin({
                            slug: shop.slug,
                            customDomain: shop.custom_domain,
                            customDomainStatus: shop.custom_domain_status,
                          })}
                          openHref={`/b/${shop.slug}`}
                          autoUrl={shopPublicOrigin({ slug: shop.slug })}
                          landingEnabled={landing.enabled}
                          blocks={{
                            staff: landing.show_staff,
                            today: landing.show_staff && landing.show_today,
                            services: landing.show_services,
                            hours: landing.show_hours,
                          }}
                          photo={settings.login_image_url}
                          logoUrl={settings.logo_url}
                          logoBackground={settings.logo_background_color}
                          primary={settings.primary_color ?? undefined}
                          hideLink={Boolean(demo)}
                          onEditPage={canManageBranding ? () => setLandingOpen(true) : undefined}
                          onOpenDomain={
                            withDomainShortcut && settingsSections.includes("enderecos")
                              ? () => setSettingsSection("enderecos")
                              : undefined
                          }
                        />
                      );
                    };
                    if (section === "aparencia") {
                      return (
                        <AppearanceOverview
                          brand={
                            <BrandSummaryCard
                              settings={settings}
                              shopName={shop.name}
                              onEdit={() => {
                                setBrandStep("logo");
                                setBrandOpen(true);
                              }}
                            />
                          }
                          page={shopLink(true)}
                        />
                      );
                    }
                    if (section === "agendamento") {
                      // Lista enxuta: cada ajuste abre sozinho (antes, os oito cartões abertos
                      // passavam de 5 mil px no celular). Simplificação de 16/10/2026.
                      if (!bookingItem) {
                        return (
                          <BookingOverview
                            settings={settings}
                            timeZone={shopTimeZone}
                            onOpen={setBookingItem}
                          />
                        );
                      }
                      const show = (id: string) => bookingItem === id;
                      const rulesItem = [
                        BOOKING_CARD_IDS.horizon,
                        BOOKING_CARD_IDS.staff,
                        BOOKING_CARD_IDS.instructions,
                        BOOKING_CARD_IDS.surveys,
                      ].find(show);
                      return (
                        <>
                          {show(BOOKING_CARD_IDS.slots) && (
                            <SlotModeSettings
                              settings={settings}
                              services={services}
                              hours={businessHours}
                              onSave={saveSlotMode}
                            />
                          )}
                          {/* Antes da migration 20261013150000 a coluna não vem do banco. */}
                          {show(BOOKING_CARD_IDS.lead) && "min_lead_minutes" in settings && (
                            <MinLeadSettings
                              settings={settings}
                              timeZone={shopTimeZone}
                              hours={businessHours}
                              onSave={saveMinLead}
                            />
                          )}
                          {rulesItem && (
                            <BookingRulesSettings
                              settings={settings}
                              timeZone={shopTimeZone}
                              staffNames={staff
                                .filter((member) => member.active)
                                .map((member) => member.display_name)
                                .slice(0, 2)}
                              onSave={saveBookingRules}
                              only={rulesItem}
                            />
                          )}
                          {show(BOOKING_CARD_IDS.waiting) && (
                            <WaitingSettings
                              id={BOOKING_CARD_IDS.waiting}
                              settings={settings}
                              onSaved={(patch) =>
                                setSettings((current) =>
                                  current ? { ...current, ...patch } : current,
                                )
                              }
                              onSaveRequest={
                                !demo && actor
                                  ? async (enabled, cutoff) => {
                                      const applied = await submitProtectedChange(
                                        "settings.operational",
                                        {
                                          waiting_enabled: enabled,
                                          waiting_cutoff_minutes: cutoff,
                                        },
                                      );
                                      if (applied) await loadCatalog();
                                      return applied ? "applied" : "pending";
                                    }
                                  : undefined
                              }
                            />
                          )}
                          {show(BOOKING_CARD_IDS.timezone) && (
                            <ShopTimezoneCard
                              id={BOOKING_CARD_IDS.timezone}
                              shopId={shop?.id}
                              timeZone={shop?.timezone}
                              canEdit={!demo && canManageShopChannels}
                            />
                          )}
                        </>
                      );
                    }
                    if (section === "pontos") {
                      return managedShop || device !== "celular" ? (
                        <LoyaltyAdminPage
                          key={shop.id}
                          profile={effectiveProfile}
                          managedShop={managedShop}
                          selectedActorId={actor?.id ?? null}
                          embedded
                        />
                      ) : (
                        <LoyaltySettingsSummary enabled={settings.loyalty_enabled} />
                      );
                    }
                    if (section === "produtos" && mostraProdutos)
                      return (
                        <Produtos
                          equipe={staff}
                          catalogo={services}
                          key={shop.id + viewerId}
                          loja={shop.id}
                          usuario={viewerId}
                          fuso={shopTimeZone}
                        />
                      );
                    if (section === "pagamentos")
                      return (
                        <MercadoPagoConnectionCard
                          shopId={shop.id}
                          userId={viewerId}
                          receiverScope={powers.ownPayments ? "professional" : "shop"}
                          staffId={powers.ownPayments ? (ownStaffRow?.id ?? null) : null}
                        />
                      );
                    if (section === "avisos") {
                      return (
                        <>
                          {(canManageShopChannels || powers.googleOwn) && (
                            <GoogleConnectionCard
                              key={shop.id + ":" + viewerId}
                              viewerId={viewerId}
                              shopId={shop.id}
                              management={
                                managedShop && !demo
                                  ? {
                                      shopId: shop.id,
                                      shopName: settings.display_name || shop.name,
                                      staff: staff.filter(
                                        (item) => item.active && item.barbershop_id === shop.id,
                                      ),
                                    }
                                  : undefined
                              }
                              returnPath={
                                managedShop
                                  ? `/shop?gestao=${managedShop.id}&secao=avisos`
                                  : "/shop?secao=avisos"
                              }
                              canCopyWholeShop={powers.googleWholeShop}
                            />
                          )}
                        </>
                      );
                    }
                    if (section === "enderecos") {
                      return (
                        <SettingsPanels
                          label={t("settingsHub.section.enderecos")}
                          value={addressPanel}
                          onChange={setAddressPanel}
                        >
                          <SettingsPanel id="link" label={t("shopLink.title")}>
                            {shopLink(false)}
                          </SettingsPanel>
                          {canManageShopChannels && (
                            <SettingsPanel id="domain" label={t("domainCard.title")}>
                              <ShopDomainCard shopId={shop.id} />
                            </SettingsPanel>
                          )}
                          <SettingsPanel id="redirects" label={t("redirects.title")}>
                            <SlugRedirectsCard
                              shopId={shop.id}
                              currentShopSlug={shop.slug}
                              canManageShopRedirects={canManageShopChannels}
                            />
                          </SettingsPanel>
                        </SettingsPanels>
                      );
                    }
                    if (section === "perfil" && ownStaffRow) {
                      return (
                        <AreaSite
                          key={ownStaffRow.id}
                          loja={shop.id}
                          pessoa={ownStaffRow.id}
                          linkOrigin={catalogLinkOrigin}
                          fotoBloqueada={!powers.ownPhoto}
                          aoSalvar={() => void loadCatalog()}
                          antigo={
                            <MyProfileCard
                              staff={ownStaffRow}
                              linkOrigin={catalogLinkOrigin}
                              // O endereço do link e a foto seguem o que o banco aceita de cada papel.
                              slugLocked={!powers.society || !powers.manageTeam}
                              photoLocked={!powers.ownPhoto}
                              onSave={saveOwnProfile}
                              onUploadPhoto={(file) => uploadCatalogPicture(file, "staff")}
                            />
                          }
                        />
                      );
                    }
                    if (section === "equipe" && managedShop) {
                      return (
                        <div className="space-y-4">
                          <TeamGovernance
                            key={shop.id}
                            somenteMarca
                            revision={governanceRevision}
                            shopId={shop.id}
                            profile={effectiveProfile}
                            settings={settings}
                            timeZone={shopTimeZone}
                            onChanged={() => {
                              setGovernanceRevision((v) => v + 1);
                              void loadCatalog();
                            }}
                          />
                          <TeamInviteContext.Provider value={teamInviteContext}>
                            <ShopTeamAccessCard
                              shopId={shop.id}
                              canApplyProtected
                              canEditSociety
                              staff={staff}
                              currentUserId={viewerId}
                              timeZone={shopTimeZone}
                              onChanged={() => {
                                setGovernanceRevision((v) => v + 1);
                                void loadCatalog();
                              }}
                            />
                          </TeamInviteContext.Provider>
                        </div>
                      );
                    }
                    if (section === "equipe" && actor) {
                      return (
                        <SettingsPanels
                          label={t("settingsHub.section.equipe")}
                          value={teamPanel}
                          onChange={setTeamPanel}
                        >
                          {/* Sociedade num lugar só: decisões pendentes (com modo e %), pessoas e
                            papéis com convites e permissões, o próprio acesso e a saída. */}
                          <SettingsPanel id="decisions" label={t("eq.gov.title")}>
                            <TeamGovernance
                              revision={governanceRevision}
                              shopId={shop.id}
                              profile={effectiveProfile}
                              services={services}
                              staff={staff}
                              businessHours={businessHours}
                              blocks={blocks}
                              settings={settings}
                              timeZone={shopTimeZone}
                              onChanged={() => {
                                setGovernanceRevision((value) => value + 1);
                                void loadCatalog();
                              }}
                            />
                          </SettingsPanel>
                          {powers.society && (
                            <SettingsPanel id="people" label={t("eq.people.title")}>
                              <div id="team-access" className="scroll-mt-28">
                                <TeamInviteContext.Provider value={teamInviteContext}>
                                  <ShopTeamAccessCard
                                    demoMembers={demo ? (team ?? []) : undefined}
                                    shopId={shop.id}
                                    canApplyProtected={!!capabilities?.canApplyOperations}
                                    canEditSociety={powers.society && powers.manageTeam && !demo}
                                    staff={staff}
                                    currentUserId={profile.user.id}
                                    onOpenDecisions={openApprovals}
                                    timeZone={shopTimeZone}
                                    onChanged={() => {
                                      setGovernanceRevision((value) => value + 1);
                                      void loadCatalog();
                                    }}
                                  />
                                </TeamInviteContext.Provider>
                              </div>
                            </SettingsPanel>
                          )}
                          <SettingsPanel id="access" label={t("eq.mine.title")}>
                            <MyAccessCard
                              role={actor.role}
                              percent={actor.ownership_percent}
                              capabilities={accessCapabilities}
                            />
                          </SettingsPanel>
                          <SettingsPanel id="leave" label={t("eq.leave.cardTitle")}>
                            <ShopDepartureCard
                              shopId={shop.id}
                              viewerId={viewerId}
                              role={actor.role}
                              onOpenPeople={openPeople}
                              canApproveRelease={powers.society && powers.manageTeam}
                              canRequestDeparture={powers.leaveShop}
                              canTakeClients={powers.takeClients}
                              timeZone={shopTimeZone}
                            />
                          </SettingsPanel>
                        </SettingsPanels>
                      );
                    }
                    if (section === "idioma") {
                      return (
                        <div className="grid items-start gap-4 lg:grid-cols-2">
                          <LanguageSettingsCard />
                          <ThemeSettingsCard />
                        </div>
                      );
                    }
                    if (section === "conta") return <ChangePasswordCard />;
                    return null;
                  }}
                />
              </section>
            )}
          </div>
        </ApprovalNoteContext.Provider>
      </Conteudo>

      {!interno && shop && !opening && (
        <nav
          className="app-mobile-nav app-mobile-nav-floating fixed left-4 right-4 z-40 mx-auto grid max-w-3xl overflow-hidden"
          style={{ gridTemplateColumns: `repeat(${shopNavItems.length}, minmax(0, 1fr))` }}
          aria-label={t("shop.nav.aria")}
        >
          <span
            aria-hidden
            className="app-mobile-nav-indicator"
            style={{
              width: `calc((100% - 2 * var(--nav-padding) - ${(shopNavItems.length - 1) * 0.3}rem) / ${shopNavItems.length})`,
              transform: `translateX(calc(${Math.max(0, activeNavIndex)} * (100% + 0.3rem)))`,
              opacity: activeNavIndex >= 0 ? 1 : 0,
            }}
          />
          {shopNavItems.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              aria-current={tab === id ? "page" : undefined}
              className={`relative z-10 flex min-w-0 flex-col items-center justify-center p-2.5 ${
                tab === id ? "app-nav-current" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="relative mb-1.5">
                <Icon
                  className={`h-5 w-5 transition-transform duration-300 ease-out ${tab === id ? "scale-110" : ""}`}
                />
                {/* Decisões dos donos esperando: bolha no item Ajustes. */}
                {id === "configuracoes" && (
                  <CountBadge
                    count={pendingDecisions}
                    tone="pending"
                    label={t("eq.nav.pending", { count: pendingDecisions })}
                    className="absolute -right-3 -top-2"
                  />
                )}
              </span>
              {/* Abaixo de 340 px o rótulo diminui um pouco para não encostar na pílula da aba. */}
              <span className="text-center text-xs leading-tight font-semibold max-[339px]:text-[11px] max-[339px]:tracking-tight">
                {label}
              </span>
            </button>
          ))}
        </nav>
      )}

      {/* Página da barbearia: fechar com mudanças pergunta antes ("Sair sem salvar?"). */}
      <GuardedEditorDialog
        open={landingOpen}
        onOpenChange={setLandingOpen}
        className="max-w-5xl"
        title={t("landingEditor.title")}
        description={t("landingEditor.description")}
        descriptionHidden
      >
        {(guard) =>
          !shop || !settings ? (
            <LoadingState variant="cards" count={2} label={t("shop.brand.loading")} />
          ) : (
            <LandingEditor
              key={shop.id}
              shopId={shop.id}
              shopSlug={shop.slug}
              publicUrl={shopPublicOrigin({
                slug: shop.slug,
                customDomain: shop.custom_domain,
                customDomainStatus: shop.custom_domain_status,
              })}
              settings={settings}
              timeZone={shop.timezone}
              onSaved={setSettings}
              guard={guard}
              onChangePhoto={
                canManageBranding
                  ? () =>
                      guard.requestClose(() => {
                        setBrandStep("entrada");
                        setBrandOpen(true);
                      })
                  : undefined
              }
              onOpenDomain={
                settingsSections.includes("enderecos")
                  ? () =>
                      guard.requestClose(() => {
                        setTab("configuracoes");
                        setSettingsSection("enderecos");
                      })
                  : undefined
              }
            />
          )
        }
      </GuardedEditorDialog>

      {/* Identidade visual: dono, sócio e parceiro personalizam a barbearia. */}
      <GuardedEditorDialog
        open={brandOpen}
        onOpenChange={setBrandOpen}
        title={t("shop.settings.brand")}
        description={t("shop.brand.description")}
        descriptionHidden
      >
        {(guard) =>
          !shop || !settings ? (
            <LoadingState variant="cards" count={2} label={t("shop.brand.loading")} />
          ) : (
            <BrandIdentityEditor
              key={`${shop.id}:${brandStep}`}
              audience="shop"
              shopName={shop.name}
              settings={settings}
              mode={demo ? "demo" : "supabase"}
              guard={guard}
              initialStep={brandStep}
              onSaved={(next) => {
                setSettings(next);
                if (demo) demo.dispatch({ type: "settings.save", settings: next });
              }}
            />
          )
        }
      </GuardedEditorDialog>
    </Frame>
  );
}
