import type { VisibleLevels } from "./access";
import { WorkspaceHeaderAction, WorkspaceHeading } from "@/components/visual/WorkspaceHeader";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Hourglass,
  Info,
  ListChecks,
  RefreshCw,
  RotateCcw,
  Search,
  Timer,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  AttentionList,
  ChoiceChips,
  CountBadge,
  Countdown,
  EmptyState,
  Hint,
  LoadingState,
  Notice,
  PersonAvatar,
  SectionHeader,
  StatusBadge,
  type AttentionItem,
} from "@/components/visual";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useDemo } from "@/features/demo/context";
import { BusinessInsights } from "@/features/insights/BusinessInsights";
import { CancellationDialog } from "@/features/insights/CancellationDialog";
import type { CancellationReason } from "@/features/insights/cancellation";
import { StaffSurveyDialog } from "@/features/insights/StaffSurveyDialog";
import { ClientProfileModal } from "@/features/shop/ClientProfileModal";
import { canHold } from "@/features/waiting/model";
import type { WaitingController } from "@/features/waiting/useWaiting";
import type { Tables } from "@/integrations/supabase/types";
import { useDevice, useViewportAtLeast } from "@/lib/device";
import { useI18n } from "@/lib/i18n";
import { shopDateTime, shopDayRange } from "@/lib/shop/appointments";
import { cn } from "@/lib/utils";
import { AgendaDayNav } from "./AgendaDayNav";
import { AgendaInsights } from "./AgendaInsights";
import { AppointmentCard, WaitPanel, type CardHandlers } from "./AppointmentCard";
import { BlockRow, ClosedRow } from "./blocks";
import { DaySummary } from "./DaySummary";
import { CompleteEarlyDialog, StopSeriesDialog, WithdrawDialog } from "./dialogs";
import {
  buildTimeline,
  countGroups,
  dayOffset,
  freeGaps,
  groupOf,
  happeningNow,
  minutesUntil,
  moneyOf,
  nextUp,
  weekdayOf,
  type AgendaGroup,
  type Interval,
} from "./model";
import { AppointmentSummary } from "./summary";
import { useShopTime } from "./summary-model";
import { useBoardWidth } from "./board";
import { TeamDayBoard } from "./TeamDayBoard";
import {
  AGENDA_STATE,
  agendaClientName,
  type AgendaBlock,
  type CancellationDetail,
  type CardFeedback,
  type DayAppointment,
} from "./types";

const MINUTE = 60_000;

/**
 * Cópia local idêntica do bloco "livre" da mini agenda comum (Timeline em components/visual):
 * borda verde contínua com ✓, a mesma cara em Ajustes, Horários e Agenda. Se a Timeline mudar,
 * mudar aqui também. O "Bloqueado" usa a faixa listrada de Horários (ver blocks.tsx).
 */
const TIMELINE_LOOK = {
  free: "tone-success border-2 border-[color:var(--tone-line)] bg-[color:var(--tone-soft)] text-[color:var(--tone-ink)]",
} as const;

export type AgendaExtra = {
  id: string;
  icon: LucideIcon;
  label: string;
  content: ReactNode;
  /**
   * Versão da seção para a janela do celular, que já tem título e X (ex.: a lista de clientes
   * sem o próprio cartão e cabeçalho). Sem valor, a janela mostra `content`.
   */
  windowContent?: ReactNode;
  /**
   * Pendências da seção: aparece como bolha no atalho do topo. Com 0 o atalho some (a seção
   * continua montada, para a contagem se atualizar); sem valor, o atalho aparece sempre.
   */
  count?: number;
  countLabel?: string;
  /**
   * Seção larga (carteira do parceiro): no computador ocupa a largura toda, abaixo das duas
   * colunas, em vez de alongar só a coluna da lista.
   */
  wide?: boolean;
};

/*
 * Atalhos (AgendaExtra): no computador as seções ficam na página, abaixo da lista, e o atalho
 * rola até elas. No celular cada uma abre numa janela própria, sem perder o lugar na agenda; as
 * que têm `count` (mesmo indefinido) ficam montadas escondidas, para a bolha se atualizar.
 */

/** Pedido para abrir "Agendar cliente" já com o dia, o horário livre e o profissional. */
export type BookRequest = { day: string; startsAt?: string; staffId?: string | null };

export type AgendaActions = {
  /** Grava a nova situação; falha lança erro (o cartão mostra o problema). */
  setStatus: (row: DayAppointment, status: Tables<"appointments">["status"]) => Promise<void>;
  cancel: (row: DayAppointment, reason: CancellationReason | null) => Promise<void>;
  stopSeries: (seriesId: string) => Promise<void>;
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR").trim();
}

/**
 * Aba Agenda do painel da barbearia. Tudo o que aparece (números do dia, pílulas de filtro,
 * valores, "Precisa da sua atenção" e a linha do tempo) sai da MESMA lista carregada, no mesmo
 * escopo ("Minha agenda"/"Equipe"), dia e fuso da loja.
 */
export function AgendaTab({
  shopId,
  timeZone,
  actor,
  canSeeTeam,
  agendaLevels,
  canViewMoney,
  canViewScore = true,
  canViewTeamMoney = true,
  canManageOperations,
  onOpenHours,
  day,
  today,
  onDayChange,
  loading,
  error,
  refreshing,
  onRefresh,
  revision,
  appointments,
  staff,
  services,
  businessHours,
  blocks,
  settings,
  cancellationDetails,
  waiting,
  updating,
  actions,
  setup,
  extras = [],
  focusStaffId,
  onBookClient,
  publicOrigin = null,
  shopName = "",
}: {
  shopId: string;
  timeZone: string;
  actor: { role: "owner" | "partner" | "associate" | "employee"; staff_id: string | null } | null;
  /** Só recebe os profissionais e os intervalos liberados pelo servidor. */
  agendaLevels?: VisibleLevels;
  canSeeTeam: boolean;
  canViewMoney: boolean;
  canViewScore?: boolean;
  canViewTeamMoney?: boolean;
  canManageOperations: boolean;
  onOpenHours: () => void;
  day: string;
  today: string;
  onDayChange: (day: string) => void;
  loading: boolean;
  error: string | null;
  refreshing: boolean;
  /** `null` na demonstração (não há o que atualizar). */
  onRefresh: (() => void) | null;
  revision: number;
  appointments: DayAppointment[];
  staff: Tables<"staff">[];
  services: Tables<"services">[];
  businessHours: Tables<"business_hours">[];
  blocks: AgendaBlock[];
  settings: Tables<"barbershop_settings"> | null;
  cancellationDetails: Record<string, CancellationDetail>;
  waiting: WaitingController;
  /** Alguma gravação da Agenda em andamento (pausa a atualização automática). */
  updating: boolean;
  actions: AgendaActions;
  setup?: ReactNode;
  extras?: AgendaExtra[];
  /** Abre já filtrada por um profissional ("Ver agenda dele", em Equipe). */
  focusStaffId?: string | null;
  /**
   * Agendar pelo painel (barbeiro marca para o cliente). Sem valor, o botão não aparece (banco
   * ainda sem a função, ou quem vê a agenda não atende).
   */
  onBookClient?: (request: BookRequest) => void;
  /** Endereço público e nome da barbearia (convite de cadastro na ficha do cliente do balcão). */
  publicOrigin?: string | null;
  shopName?: string;
}) {
  const { t, intlLocale } = useI18n();
  const demo = useDemo();
  const time = useShopTime(timeZone);
  const [scope, setScope] = useState<"mine" | "team">(
    focusStaffId && focusStaffId !== actor?.staff_id ? "team" : "mine",
  );
  const [statusFilter, setStatusFilter] = useState<AgendaGroup | "">("");
  const [staffFilter, setStaffFilter] = useState(
    focusStaffId && focusStaffId !== actor?.staff_id ? focusStaffId : "",
  );
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [feedback, setFeedback] = useState<Record<string, CardFeedback>>({});
  const [withdrawTarget, setWithdrawTarget] = useState<DayAppointment | null>(null);
  const [seriesTarget, setSeriesTarget] = useState<DayAppointment | null>(null);
  const [earlyTarget, setEarlyTarget] = useState<DayAppointment | null>(null);
  const [surveyTarget, setSurveyTarget] = useState<DayAppointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<DayAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState<CancellationReason | "">("");
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [profileTarget, setProfileTarget] = useState<DayAppointment | null>(null);
  const [boardTarget, setBoardTarget] = useState<string | null>(null);
  const [openExtra, setOpenExtra] = useState<string | null>(null);
  const desktop = useViewportAtLeast(1024);
  // Tablet em pé e acima: a visão Equipe vira o quadro por profissional (P-79).
  const boardWide = useBoardWidth();
  // Celular: busca atrás da lupa e pílulas com rolagem lateral. Tablet e computador: busca
  // sempre aberta e pílulas quebrando em linhas (rolar de lado com o mouse é ruim).
  const phone = useDevice() === "celular";
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const now = demo?.now ? demo.now.getTime() : clock;

  // "Minha agenda" só existe para quem atende clientes; sem perfil de profissional a lista já
  // é a da barbearia inteira.
  const hasOwnAgenda = !!actor?.staff_id;
  const effectiveScope = canSeeTeam && hasOwnAgenda ? scope : hasOwnAgenda ? "mine" : "team";
  const showStaff = effectiveScope === "team";
  const showStaffFilter = showStaff && staff.length > 1;
  const activeStaffFilter =
    showStaffFilter && staff.some((p) => p.id === staffFilter) ? staffFilter : "";
  const selectedStaff = activeStaffFilter || (showStaff && staff.length === 1 ? staff[0].id : "");
  const selectedLevel = selectedStaff ? agendaLevels?.[selectedStaff] : undefined;
  const readOnly = selectedLevel === "availability" || selectedLevel === "shared";
  const showScopeHint =
    showStaff &&
    !!agendaLevels &&
    (readOnly || (!activeStaffFilter && Object.values(agendaLevels).some((l) => l !== "manage")));

  // Trocar de dia ou de escopo limpa o filtro de situação (as contagens mudam).
  useEffect(() => {
    setStatusFilter("");
  }, [day, effectiveScope]);

  const scoped = useMemo(
    () =>
      appointments.filter(
        (row) => effectiveScope === "team" || !actor?.staff_id || row.staff_id === actor.staff_id,
      ),
    [appointments, effectiveScope, actor?.staff_id],
  );
  const query = normalize(search);
  // O resumo do dia ("Seu dia", atenção, valores) segue o escopo e o profissional escolhido,
  // que mudam o título; a busca por nome só filtra a lista, para o resumo não encolher calado.
  const daySet = activeStaffFilter
    ? scoped.filter((row) => row.staff_id === activeStaffFilter)
    : scoped;
  const base = query
    ? daySet.filter((row) =>
        normalize(
          `${row.customer?.full_name ?? ""} ${row.customer_nickname ?? ""} ${row.service?.name ?? ""}`,
        ).includes(query),
      )
    : daySet;
  const actionable = daySet.filter(
    (row) => row.visibility !== "busy" && row.visibility !== "shared",
  );
  const counts = countGroups(daySet, now);
  const needsAction = countGroups(actionable, now);
  const visible = base.filter((row) => !statusFilter || groupOf(row, now) === statusFilter);
  const filtered = !!statusFilter || !!query || (!!activeStaffFilter && !agendaLevels);
  const isToday = day === today;
  const offset = dayOffset(day, today);
  const money =
    !readOnly && canViewMoney && (effectiveScope === "mine" || canViewTeamMoney)
      ? moneyOf(daySet, (row) => row.service?.price_cents ?? 0)
      : null;
  const formatMoney = (cents: number) =>
    (cents / 100).toLocaleString(intlLocale, {
      style: "currency",
      currency: "BRL",
      currencyDisplay: "narrowSymbol",
    });

  const fullRows = actionable;
  const next = isToday ? nextUp(fullRows, now) : null;
  const current = isToday ? happeningNow(fullRows, now) : [];
  const staffById = new Map(staff.map((member) => [member.id, member]));
  const serviceIconFor = (row: DayAppointment) =>
    (
      services.find((service) => service.id === row.service_id) ??
      services.find((service) => service.name === row.service?.name)
    )?.icon ?? null;

  // Linha do tempo: horários livres só fazem sentido para UM profissional por vez.
  const hours = businessHours.find((row) => row.weekday === weekdayOf(day));
  const closedWeekdays = useMemo(
    () => new Set(businessHours.filter((row) => !row.is_open).map((row) => row.weekday)),
    [businessHours],
  );
  const singleProfessional =
    activeStaffFilter ||
    (effectiveScope === "mine" && actor?.staff_id) ||
    (staff.filter((member) => member.active).length === 1
      ? (staff.find((member) => member.active)?.id ?? "")
      : "");
  const range = shopDayRange(day, timeZone);
  const dayBlocks = blocks.filter(
    (block) =>
      Date.parse(block.starts_at) < range.end.getTime() &&
      Date.parse(block.ends_at) > range.start.getTime() &&
      (!block.staff_id ||
        (singleProfessional ? block.staff_id === singleProfessional : effectiveScope === "team")),
  );
  let gaps: Interval[] = [];
  if (singleProfessional && hours?.is_open && offset >= 0) {
    const open = shopDateTime(day, hours.opens_at, timeZone).getTime();
    const close = shopDateTime(day, hours.closes_at, timeZone).getTime();
    const busy: Interval[] = [
      // Quem aguarda o cliente remarcar só ocupa o horário enquanto a espera estiver valendo.
      ...daySet
        .filter(
          (row) =>
            row.status !== "cancelled" &&
            (row.visibility === "shared" ||
              row.status !== "reschedule_requested" ||
              waiting.waits.some((wait) => wait.appointment_id === row.id)),
        )
        .map((row) => [Date.parse(row.starts_at), Date.parse(row.ends_at)] as Interval),
      ...dayBlocks.map(
        (block) => [Date.parse(block.starts_at), Date.parse(block.ends_at)] as Interval,
      ),
    ];
    // Hoje, o que já passou não é horário livre: começa na próxima marca de 5 minutos.
    const from = isToday ? Math.max(open, Math.ceil(now / (5 * MINUTE)) * 5 * MINUTE) : open;
    gaps = freeGaps(busy, from, close, 30);
  }
  const timelineRows = filtered ? visible : visible.filter((row) => row.status !== "cancelled");
  const cancelledRows = filtered ? [] : visible.filter((row) => row.status === "cancelled");
  const timeline = buildTimeline(
    timelineRows,
    filtered
      ? []
      : dayBlocks.map((block) => ({
          key: `block-${block.id}`,
          at: Date.parse(block.starts_at),
          end: Date.parse(block.ends_at),
          item: block,
        })),
    filtered ? [] : gaps,
    isToday && !filtered ? now : null,
  );
  const openSpan = hours?.is_open
    ? {
        start: shopDateTime(day, hours.opens_at, timeZone).getTime(),
        end: shopDateTime(day, hours.closes_at, timeZone).getTime(),
      }
    : null;
  const daySpan = { start: range.start.getTime(), end: range.end.getTime() };
  // Tablet e computador, visão da equipe toda: uma coluna por profissional (no celular, a lista).
  const boardStaff = staff.filter(
    (member) => member.active || daySet.some((row) => row.staff_id === member.id),
  );
  const boardMode =
    boardWide &&
    showStaff &&
    !activeStaffFilter &&
    boardStaff.length > 1 &&
    statusFilter !== "cancelled";
  const boardRow = boardTarget
    ? (appointments.find((row) => row.id === boardTarget) ?? null)
    : null;

  // Esperas do dia, no mesmo escopo da lista ("Minha agenda" mostra só as suas).
  const dayWaits = waiting.waits.filter(
    (wait) =>
      Date.parse(wait.starts_at) >= range.start.getTime() &&
      Date.parse(wait.starts_at) <= range.end.getTime() &&
      (effectiveScope === "team" || !actor?.staff_id || wait.staff_id === actor.staff_id) &&
      (!activeStaffFilter || wait.staff_id === activeStaffFilter) &&
      (!agendaLevels || agendaLevels[wait.staff_id] === "manage"),
  );
  const shownIds = new Set(timelineRows.map((row) => row.id));
  const orphanWaits = dayWaits.filter(
    (wait) => !wait.appointment_id || !shownIds.has(wait.appointment_id),
  );

  function jumpTo(id: string) {
    if (statusFilter || query || activeStaffFilter) {
      setStatusFilter("");
      setSearch("");
      setStaffFilter("");
    }
    window.setTimeout(() => {
      const element = document.getElementById(`agenda-row-${id}`);
      if (!element) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      element.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      element.focus({ preventScroll: true });
    }, 60);
  }
  function showList(group: AgendaGroup | "") {
    setStatusFilter(group);
    window.setTimeout(() => {
      const list = document.getElementById("agenda-list");
      if (!list) return;
      const rect = list.getBoundingClientRect();
      if (rect.top >= 0 && rect.top < window.innerHeight * 0.6) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      list.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    }, 60);
  }
  function clearFilters() {
    setStatusFilter("");
    setStaffFilter("");
    setSearch("");
    setSearchOpen(false);
  }

  const nameOf = (row: DayAppointment) => agendaClientName(row, t("shop.customerFallback"));

  async function runStatus(row: DayAppointment, action: CardFeedback["action"]) {
    setFeedback((value) => ({ ...value, [row.id]: { action, state: "saving" } }));
    try {
      await actions.setStatus(row, action === "confirm" ? "confirmed" : "completed");
      setFeedback((value) => {
        const nextValue = { ...value };
        delete nextValue[row.id];
        return nextValue;
      });
      toast.success(
        t(action === "confirm" ? "agenda.toast.confirmed" : "agenda.toast.completed", {
          name: nameOf(row),
          time: time(row.starts_at),
        }),
      );
    } catch {
      setFeedback((value) => ({ ...value, [row.id]: { action, state: "error" } }));
    }
  }

  const saving = Object.values(feedback).some((item) => item.state === "saving");
  const locked = updating || saving || cancelBusy;

  const handlers: CardHandlers = {
    onConfirm: (row) => void runStatus(row, "confirm"),
    onComplete: (row) => {
      if (now < Date.parse(row.starts_at)) setEarlyTarget(row);
      else void runStatus(row, "complete");
    },
    onWithdraw: setWithdrawTarget,
    onCancel: (row) => {
      setCancelError(null);
      setCancelReason("");
      setCancelTarget(row);
    },
    onStopSeries: setSeriesTarget,
    onSurvey: setSurveyTarget,
    onRetry: (row) => {
      const last = feedback[row.id];
      if (last) void runStatus(row, last.action);
    },
    onRestoreWait: (waitId) =>
      void waiting.act(waitId, "restore").then((ok) => {
        if (!ok) return;
        toast.success(t("agenda.toast.restored"));
        onRefresh?.();
      }),
    onChanged: () => onRefresh?.(),
    onOpenClient: setProfileTarget,
  };

  async function confirmCancel() {
    const row = cancelTarget;
    if (!row || cancelBusy) return;
    setCancelBusy(true);
    setCancelError(null);
    try {
      await actions.cancel(row, cancelReason || null);
      setCancelTarget(null);
      setCancelReason("");
      toast.success(t("agenda.toast.cancelled", { name: nameOf(row), time: time(row.starts_at) }));
    } catch {
      setCancelError(t("shop.error.cancelAppointment"));
    } finally {
      setCancelBusy(false);
    }
  }

  const attention: AttentionItem[] = [];
  if (needsAction.unresolved > 0) {
    attention.push({
      id: "unresolved",
      tone: AGENDA_STATE.unresolved.tone,
      icon: AGENDA_STATE.unresolved.icon ?? Clock3,
      title: t(
        needsAction.unresolved === 1
          ? "agenda.attention.unresolvedOne"
          : "agenda.attention.unresolvedMany",
        { count: needsAction.unresolved },
      ),
      action: { label: t("agenda.attention.resolve"), onClick: () => showList("unresolved") },
    });
  }
  if (needsAction.pending > 0) {
    attention.push({
      id: "pending",
      tone: AGENDA_STATE.pending.tone,
      icon: AGENDA_STATE.pending.icon ?? Hourglass,
      title: t(
        needsAction.pending === 1 ? "agenda.attention.pendingOne" : "agenda.attention.pendingMany",
        { count: needsAction.pending },
      ),
      // O toque leva até os horários (com o botão Confirmar em cada um); não confirma sozinho.
      action: {
        label: t("agenda.attention.seePending"),
        icon: ListChecks,
        onClick: () => {
          const only =
            needsAction.pending === 1
              ? actionable.find((row) => groupOf(row, now) === "pending")
              : null;
          if (only && !query && !activeStaffFilter) jumpTo(only.id);
          else showList("pending");
        },
      },
    });
  }
  for (const wait of dayWaits) {
    const holding = Date.parse(wait.hold_until) > +waiting.now;
    const deadline = holding ? wait.hold_until : wait.claim_until;
    attention.push({
      id: `wait-${wait.id}`,
      tone: "pending",
      icon: Timer,
      title: t("agenda.attention.wait", {
        time: time(wait.starts_at),
        name: staffById.get(wait.staff_id)?.display_name ?? t("wait.card.staffFallback"),
      }),
      aside: <Countdown endsAt={Date.now() + (Date.parse(deadline) - +waiting.now)} />,
      action: {
        label: t("agenda.attention.see"),
        onClick: () =>
          wait.appointment_id && shownIds.has(wait.appointment_id)
            ? jumpTo(wait.appointment_id)
            : showList(""),
      },
    });
  }

  const filteredMember = activeStaffFilter ? staffById.get(activeStaffFilter) : undefined;
  const summaryTitle = filteredMember
    ? t("agenda.summary.titleStaff", { name: filteredMember.display_name })
    : !hasOwnAgenda
      ? t("agenda.summary.titleShop")
      : effectiveScope === "team"
        ? t("agenda.summary.titleTeam")
        : t("agenda.summary.titleMine");
  // Sem conseguir ler a agenda não dá para dizer que o dia está livre: mostra só o erro.
  const loadFailed = !!error && !loading && scoped.length === 0;
  const emptyDay =
    !loading && !error && scoped.length === 0 && !(showStaff && agendaLevels && hours?.is_open);
  const closedDay = hours ? !hours.is_open : false;
  const backToday =
    offset !== 0 ? (
      <button
        type="button"
        onClick={() => onDayChange(today)}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold transition hover:border-primary/40"
      >
        <RotateCcw className="size-4" aria-hidden />
        {t("agenda.day.backTodayLong")}
      </button>
    ) : null;

  const activeFilterText = [
    statusFilter ? t(AGENDA_STATE[statusFilter].labelKey) : null,
    activeStaffFilter ? staffById.get(activeStaffFilter)?.display_name : null,
    query ? `“${search.trim()}”` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const holdFor = (row: DayAppointment) =>
    !!settings &&
    canHold(row.starts_at, waiting.now, settings.waiting_enabled, settings.waiting_cutoff_minutes);

  // Mesmos dados e permissões em todas as larguras; só muda o lugar em que aparecem.
  const dayInsights = !canViewScore ? null : actor ? (
    <AgendaInsights
      shopId={shopId}
      day={day}
      revision={revision}
      timeZone={timeZone}
      staffId={actor.staff_id}
      role={actor.role}
      listCustomers={
        // Cada cliente uma vez: a conta ou, sem conta, a ficha do balcão (a
        // mesma regra dos números do banco; conta excluída não entra).
        new Set(
          daySet
            .filter((row) => row.visibility !== "busy")
            .map((row) => row.customer_id ?? row.shop_client_id)
            .filter(Boolean),
        ).size
      }
    />
  ) : (
    <BusinessInsights shopId={shopId} day={day} revision={revision} timeZone={timeZone} embedded />
  );

  const extraShortcuts = extras.some((extra) => extra.count !== 0) && (
    <div role="group" aria-label={t("agenda.extras.aria")} className="flex flex-wrap gap-2">
      {extras
        .filter((extra) => extra.count !== 0)
        .map((extra) => {
          const Icon = extra.icon;
          return (
            <a
              key={extra.id}
              href={`#agenda-extra-${extra.id}`}
              // No celular abre a janela da seção; a âncora continua valendo (a lista de
              // clientes abre sozinha por ela).
              onClick={() => {
                if (!desktop) setOpenExtra(extra.id);
              }}
              aria-haspopup={desktop ? undefined : "dialog"}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold transition hover:border-primary/40"
            >
              <Icon className="size-4 shrink-0 text-gold" aria-hidden />
              {extra.label}
              {extra.count ? <CountBadge count={extra.count} label={extra.countLabel} /> : null}
            </a>
          );
        })}
    </div>
  );

  // Campo de busca: no celular aparece ao tocar na lupa (e recebe o foco); fora dele fica sempre
  // aberto na barra da lista.
  const searchField = (
    <label id="agenda-search" className="agenda-search relative block">
      <span className="sr-only">{t("shop.agenda.searchLabel")}</span>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        type="search"
        // A busca abre por pedido da pessoa: o foco vai direto ao campo.
        autoFocus={phone && searchOpen && !search}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t("shop.agenda.searchPlaceholder")}
        className="min-h-11 w-full rounded-xl border border-border bg-card py-2 pl-10 pr-3 text-sm"
      />
    </label>
  );

  return (
    <section className="agenda-workspace mb-stagger space-y-4">
      <div className="workspace-task-header workspace-section-title app-section-title">
        <WorkspaceHeading>
          <Calendar />
          <h2>{t("shop.nav.agenda")}</h2>
        </WorkspaceHeading>
        {onRefresh && (
          <button
            type="button"
            disabled={refreshing || locked}
            onClick={onRefresh}
            className="ml-auto flex min-h-11 items-center gap-2 px-1 text-xs font-semibold text-muted-foreground disabled:opacity-50"
          >
            <RefreshCw
              className={cn("size-3.5", refreshing && "motion-safe:animate-spin")}
              aria-hidden
            />
            <span className={onBookClient ? "max-sm:sr-only" : undefined}>
              {refreshing ? t("shop.agenda.refreshing") : t("shop.agenda.refresh")}
            </span>
          </button>
        )}
        {onBookClient && !readOnly && (
          // Mesmo botão de ação do topo de Serviços e Equipe (fundo escuro, texto azul) nos dois
          // temas: o bg-primary virava um botão claro no tema escuro.
          <WorkspaceHeaderAction>
            <button
              type="button"
              onClick={() => onBookClient({ day, staffId: singleProfessional || null })}
              className={cn("action-button action-confirm", !onRefresh && "ml-auto")}
            >
              <CalendarPlus className="size-4" aria-hidden />
              {t("agenda.book.button")}
            </button>
          </WorkspaceHeaderAction>
        )}
      </div>

      {setup}

      {/* No tablet e computador, navegação e resumo formam faixas acima da agenda inteira.
          A ordem original do celular é preservada pelo CSS da área. */}
      <div className="agenda-layout space-y-4">
        <div className="agenda-side space-y-4">
          <div className="agenda-toolbar app-action-card p-3 sm:p-4">
            {canSeeTeam && hasOwnAgenda && (
              <div className="agenda-scope" role="group" aria-label={t("shop.agenda.scopeAria")}>
                <button
                  type="button"
                  aria-pressed={effectiveScope === "mine"}
                  onClick={() => setScope("mine")}
                >
                  <Calendar className="size-4" aria-hidden />
                  {t("shop.agenda.mine")}
                </button>
                <button
                  type="button"
                  aria-pressed={effectiveScope === "team"}
                  onClick={() => setScope("team")}
                >
                  <Users className="size-4" aria-hidden />
                  {t("shop.nav.team")}
                </button>
              </div>
            )}
            {showScopeHint && (
              <p className="text-xs leading-relaxed text-muted-foreground" role="status">
                {selectedLevel === "availability"
                  ? t("agendaAccess.availabilityHint")
                  : selectedLevel === "shared"
                    ? t("agendaAccess.sharedHint")
                    : t("agendaAccess.teamHint")}
              </p>
            )}
            <AgendaDayNav
              day={day}
              today={today}
              onChange={onDayChange}
              closedWeekdays={closedWeekdays}
            />
          </div>

          {!emptyDay && !loadFailed && !loading && (
            <AttentionList items={attention} headingLevel="h3" />
          )}

          {loading && !scoped.length ? (
            <LoadingState variant="stats" count={2} hideLabel />
          ) : (
            !emptyDay &&
            !readOnly &&
            !loadFailed && (
              <DaySummary
                title={summaryTitle}
                person={
                  filteredMember
                    ? {
                        id: filteredMember.id,
                        name: filteredMember.display_name,
                        photo: filteredMember.avatar_url,
                      }
                    : null
                }
                counts={counts}
                filter={statusFilter}
                onFilter={showList}
                future={offset > 0}
                today={isToday}
                current={current.map((row) => ({
                  id: row.id,
                  time: time(row.starts_at),
                  name: nameOf(row),
                }))}
                next={
                  next
                    ? {
                        id: next.id,
                        time: time(next.starts_at),
                        name: nameOf(next),
                        minutes: minutesUntil(next.starts_at, now),
                      }
                    : null
                }
                onJump={jumpTo}
                money={money}
                formatMoney={formatMoney}
                showDetails={!desktop}
                details={desktop ? undefined : dayInsights}
              />
            )
          )}

          {(phone || emptyDay || loadFailed || (loading && !scoped.length)) && extraShortcuts}
        </div>

        {/* Área principal: lista do dia ou quadro da equipe na largura disponível. */}
        <div className="min-w-0 space-y-6">
          <div id="agenda-list" className="scroll-mt-24 space-y-3">
            {error && !loadFailed && (
              <Notice
                tone="danger"
                title={error}
                action={
                  onRefresh
                    ? { label: t("visual.retry"), onClick: onRefresh, icon: RotateCcw }
                    : undefined
                }
              />
            )}
            {waiting.error && <Notice tone="danger" title={waiting.error} />}

            {loading && !scoped.length ? (
              <LoadingState label={t("agenda.loading")} />
            ) : loadFailed ? (
              <EmptyState
                status="danger"
                title={t("agenda.loadError.title")}
                description={error}
                action={
                  onRefresh ? (
                    <button
                      type="button"
                      disabled={refreshing}
                      onClick={onRefresh}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      <RotateCcw
                        className={cn("size-4", refreshing && "motion-safe:animate-spin")}
                        aria-hidden
                      />
                      {t("visual.retry")}
                    </button>
                  ) : undefined
                }
                secondaryAction={backToday}
              />
            ) : emptyDay ? (
              <EmptyState
                tone={closedDay ? "store" : "calendar"}
                title={
                  closedDay
                    ? t("agenda.empty.closed")
                    : offset < 0
                      ? t("agenda.empty.past")
                      : t("agenda.empty.free")
                }
                description={closedDay || offset < 0 ? undefined : t("agenda.empty.freeHint")}
                action={
                  closedDay && canManageOperations ? (
                    <button
                      type="button"
                      onClick={onOpenHours}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                    >
                      <Clock3 className="size-4" aria-hidden />
                      {t("agenda.empty.seeHours")}
                    </button>
                  ) : (
                    backToday
                  )
                }
                secondaryAction={closedDay && canManageOperations ? backToday : undefined}
              />
            ) : (
              <>
                {/* Tablet e computador: título, busca aberta, profissionais e filtros ativos
                    numa barra que quebra em linhas (agenda-list-head em agenda.css). */}
                <div className="agenda-list-head flex flex-wrap items-center gap-2">
                  <h3 className="flex min-w-0 flex-1 items-center gap-2 text-base font-bold">
                    <ListChecks className="size-5 shrink-0 text-gold" aria-hidden />
                    {t("agenda.list.title")}
                    <span role="status" className="text-sm font-semibold text-muted-foreground">
                      {visible.length === base.length
                        ? `· ${base.length}`
                        : t(base.length === 1 ? "shop.agenda.countOne" : "shop.agenda.countMany", {
                            shown: visible.length,
                            total: base.length,
                          })}
                    </span>
                  </h3>
                  {phone ? (
                    <button
                      type="button"
                      aria-expanded={searchOpen || !!search}
                      aria-controls="agenda-search"
                      aria-label={t("shop.agenda.searchLabel")}
                      title={t("shop.agenda.searchLabel")}
                      onClick={() => setSearchOpen((value) => !value)}
                      className={cn(
                        "app-icon-button",
                        (searchOpen || search) && "ring-2 ring-gold",
                      )}
                    >
                      <Search className="size-5" aria-hidden />
                    </button>
                  ) : (
                    searchField
                  )}
                  {!phone && extraShortcuts}
                </div>
                {phone && (searchOpen || search) && searchField}
                {showStaffFilter && (
                  <ChoiceChips
                    label={t("shop.staffFallback")}
                    icon={Users}
                    hideLabel
                    scroll={phone}
                    className="agenda-staff-chips"
                    value={activeStaffFilter}
                    onChange={setStaffFilter}
                    options={[
                      { value: "", label: t("shop.agenda.allTeam") },
                      ...staff.map((member) => ({
                        value: member.id,
                        label: member.display_name,
                        media: (
                          <PersonAvatar
                            profissional
                            name={member.display_name}
                            src={member.avatar_url}
                            seed={member.id}
                            size="xs"
                          />
                        ),
                      })),
                    ]}
                  />
                )}
                {filtered && (
                  <div className="agenda-active-filters flex flex-wrap items-center gap-2">
                    {statusFilter && (
                      <StatusBadge
                        tone={AGENDA_STATE[statusFilter].tone}
                        icon={AGENDA_STATE[statusFilter].icon}
                        label={t(AGENDA_STATE[statusFilter].labelKey)}
                      />
                    )}
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-semibold transition hover:border-primary/40"
                    >
                      <X className="size-4" aria-hidden />
                      {t("agenda.filter.clear")}
                    </button>
                  </div>
                )}

                {orphanWaits.map((wait) => (
                  <WaitPanel
                    key={wait.id}
                    wait={wait}
                    now={waiting.now}
                    busy={waiting.busy}
                    onRestore={handlers.onRestoreWait}
                    heading={`${time(wait.starts_at)} · ${
                      staffById.get(wait.staff_id)?.display_name ?? t("wait.card.staffFallback")
                    }`}
                  />
                ))}

                {closedDay && visible.length > 0 && !boardMode && <ClosedRow />}

                {visible.length === 0 &&
                !(agendaLevels && !filtered && (boardMode || gaps.length || dayBlocks.length)) ? (
                  <EmptyState
                    tone="search"
                    title={t("agenda.empty.filtered")}
                    description={activeFilterText}
                    action={
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                      >
                        <X className="size-4" aria-hidden />
                        {t("agenda.filter.clear")}
                      </button>
                    }
                  />
                ) : boardMode ? (
                  <TeamDayBoard
                    dayStart={daySpan.start}
                    dayEnd={daySpan.end}
                    timeZone={timeZone}
                    rows={visible.filter((row) => row.status !== "cancelled")}
                    staff={boardStaff}
                    blocks={dayBlocks}
                    open={openSpan}
                    now={isToday ? now : null}
                    nextId={next?.id ?? null}
                    waitIds={
                      new Set(
                        dayWaits.flatMap((wait) =>
                          wait.appointment_id ? [wait.appointment_id] : [],
                        ),
                      )
                    }
                    serviceIconFor={serviceIconFor}
                    onOpen={(row) => setBoardTarget(row.id)}
                  />
                ) : (
                  <ol
                    className="agenda-timeline space-y-2.5"
                    aria-label={t("shop.agenda.listAria")}
                  >
                    {timeline.map((entry) => {
                      if (entry.kind === "now") {
                        return (
                          <li
                            key="now"
                            className="agenda-now flex items-center gap-2 py-0.5 text-xs font-extrabold text-gold"
                          >
                            <span className="tabular-nums">
                              {t("agenda.now", { time: time(entry.at) })}
                            </span>
                            <span aria-hidden className="h-0.5 flex-1 rounded-full bg-gold" />
                          </li>
                        );
                      }
                      if (entry.kind === "gap") {
                        const minutes = Math.round((entry.end - entry.at) / MINUTE);
                        const length =
                          minutes >= 60
                            ? t("agenda.hours", {
                                hours: Math.floor(minutes / 60),
                                minutes: String(minutes % 60).padStart(2, "0"),
                              })
                            : t("agenda.minutes", { minutes });
                        const gapBody = (
                          <>
                            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                            <span className="min-w-0 flex-1">{t("agenda.gap")}</span>
                            <span className="tabular-nums">
                              {time(entry.at)}–{time(entry.end)}
                            </span>
                            <span className="text-xs font-semibold opacity-80">{length}</span>
                          </>
                        );
                        return (
                          // Fundo do cartão por baixo: no tema escuro a faixa segue off-white.
                          <li key={entry.key} className="agenda-gap rounded-2xl bg-card">
                            {onBookClient && singleProfessional && !readOnly ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onBookClient({
                                    day,
                                    startsAt: new Date(entry.at).toISOString(),
                                    staffId: singleProfessional,
                                  })
                                }
                                aria-label={t("agenda.book.hereAria", {
                                  from: time(entry.at),
                                  to: time(entry.end),
                                })}
                                className={cn(
                                  TIMELINE_LOOK.free,
                                  "flex min-h-11 w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl px-3 py-2 text-left text-sm font-semibold transition hover:brightness-[0.97]",
                                )}
                              >
                                {gapBody}
                                <span className="inline-flex items-center gap-1 rounded-lg border border-[color:var(--tone-line)] bg-card/70 px-2 py-0.5 text-xs font-bold">
                                  <CalendarPlus className="size-3.5" aria-hidden />
                                  {t("agenda.book.here")}
                                </span>
                              </button>
                            ) : (
                              <div
                                className={cn(
                                  TIMELINE_LOOK.free,
                                  "flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold",
                                )}
                              >
                                {gapBody}
                              </div>
                            )}
                          </li>
                        );
                      }
                      if (entry.kind === "block") {
                        return (
                          <li key={entry.key}>
                            <BlockRow
                              block={entry.item}
                              timeZone={timeZone}
                              day={daySpan}
                              open={openSpan}
                              showWho={showStaff}
                              photo={
                                entry.item.staff_id
                                  ? staffById.get(entry.item.staff_id)?.avatar_url
                                  : null
                              }
                            />
                          </li>
                        );
                      }
                      const row = entry.item;
                      return (
                        <li key={entry.key}>
                          <AppointmentCard
                            row={row}
                            now={now}
                            timeZone={timeZone}
                            showStaff={showStaff}
                            staffPhoto={staffById.get(row.staff_id)?.avatar_url}
                            serviceIcon={serviceIconFor(row)}
                            nextMinutes={
                              next?.id === row.id ? minutesUntil(row.starts_at, now) : undefined
                            }
                            cancellation={cancellationDetails[row.id]}
                            waits={dayWaits.filter((wait) => wait.appointment_id === row.id)}
                            waitNow={waiting.now}
                            waitBusy={waiting.busy}
                            feedback={feedback[row.id]}
                            locked={locked}
                            loyalty={!!settings?.loyalty_enabled}
                            survey={settings?.survey_program_enabled !== false}
                            handlers={handlers}
                          />
                        </li>
                      );
                    })}
                  </ol>
                )}

                {cancelledRows.length > 0 && (
                  <details className="group space-y-2">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                      <StatusBadge
                        tone={AGENDA_STATE.cancelled.tone}
                        icon={AGENDA_STATE.cancelled.icon}
                        label={t(
                          cancelledRows.length === 1
                            ? "agenda.cancelled.groupOne"
                            : "agenda.cancelled.groupMany",
                          { count: cancelledRows.length },
                        )}
                        size="sm"
                      />
                      <span className="group-open:hidden">{t("agenda.cancelled.show")}</span>
                      <span className="hidden group-open:inline">{t("agenda.cancelled.hide")}</span>
                    </summary>
                    <ol className="space-y-2" aria-label={t("agenda.cancelled.aria")}>
                      {cancelledRows.map((row) => (
                        <li key={row.id}>
                          <AppointmentCard
                            row={row}
                            now={now}
                            timeZone={timeZone}
                            showStaff={showStaff}
                            serviceIcon={serviceIconFor(row)}
                            cancellation={cancellationDetails[row.id]}
                            waits={[]}
                            waitNow={waiting.now}
                            waitBusy={waiting.busy}
                            locked={locked}
                            loyalty={false}
                            survey={false}
                            handlers={handlers}
                          />
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* A partir de 1024 px, os números complementares saem da coluna estreita e ficam
          abertos abaixo das duas colunas. Celular/tablet em pé mantêm o recolher em Seu dia. */}
      {desktop && !emptyDay && !loadFailed && (!loading || scoped.length > 0) && (
        <section
          className="agenda-day-insights app-action-card space-y-4 p-4"
          aria-labelledby="agenda-day-insights-title"
        >
          <SectionHeader
            id="agenda-day-insights-title"
            icon={BarChart3}
            title={t("agenda.summary.more")}
            description={summaryTitle}
          />
          {dayInsights}
          {money && <Hint icon={Info}>{t("shop.money.estimate")}</Hint>}
        </section>
      )}

      {/* Computador: as seções extras (clientes em tabela, sugestões, carteira) vêm abaixo das
          duas colunas, na largura toda; as estreitas primeiro. */}
      {desktop &&
        [...extras.filter((extra) => !extra.wide), ...extras.filter((extra) => extra.wide)].map(
          (extra) => (
            <section
              key={extra.id}
              id={`agenda-extra-${extra.id}`}
              className="scroll-mt-24 lg:pt-2"
            >
              {extra.content}
            </section>
          ),
        )}

      {/* Celular: seções com contagem ficam montadas escondidas enquanto a janela está fechada. */}
      {!desktop &&
        extras
          .filter((extra) => "count" in extra && openExtra !== extra.id)
          .map((extra) => (
            <div key={extra.id} hidden>
              {extra.content}
            </div>
          ))}
      {!desktop && (
        <Dialog
          open={!!openExtra && extras.some((extra) => extra.id === openExtra)}
          onOpenChange={(value) => {
            if (value) return;
            setOpenExtra(null);
            if (window.location.hash.startsWith("#agenda-extra-")) {
              window.history.replaceState(
                window.history.state,
                "",
                window.location.pathname + window.location.search,
              );
            }
          }}
        >
          {extras
            .filter((extra) => extra.id === openExtra)
            .map((extra) => {
              const Icon = extra.icon;
              return (
                <DialogContent
                  key={extra.id}
                  aria-describedby={undefined}
                  onOpenAutoFocus={(event) => {
                    // Reforço: a janela sempre abre do topo (título e X à vista). O foco vai para
                    // a própria janela (o leitor de tela lê o título), não para o primeiro campo:
                    // na lista de clientes ele é a busca, e o teclado do celular cobria a lista.
                    event.preventDefault();
                    const content = event.currentTarget as HTMLElement | null;
                    if (!content) return;
                    content.scrollTop = 0;
                    content.focus({ preventScroll: true });
                  }}
                  className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-3xl border-border bg-card p-0 outline-none"
                >
                  <div className="flex min-h-14 items-center gap-2.5 border-b border-border px-4 py-3 pr-14">
                    <Icon className="size-5 shrink-0 text-gold" aria-hidden />
                    <DialogTitle className="min-w-0 break-words text-base font-bold">
                      {extra.label}
                    </DialogTitle>
                  </div>
                  {/* Sem id aqui: com a âncora dentro da janela (overflow-hidden), o navegador
                      rolava a janela até a seção e escondia título e X em telas baixas. O hash
                      continua mudando e a lista de clientes abre pelo hashchange. */}
                  <section className="dialog-scroll-area flex-1 overflow-y-auto p-3">
                    {extra.windowContent ?? extra.content}
                  </section>
                </DialogContent>
              );
            })}
        </Dialog>
      )}

      <Dialog open={!!boardRow} onOpenChange={(value) => !value && setBoardTarget(null)}>
        {boardRow && (
          <DialogContent
            desktopSide
            aria-describedby={undefined}
            className="w-[calc(100vw-1.5rem)] max-w-md gap-3 rounded-3xl border-border bg-background p-3 pt-2"
          >
            <DialogTitle className="flex min-h-11 items-center gap-2 pe-12 ps-1 text-base font-bold">
              <PersonAvatar
                profissional
                name={boardRow.staff?.display_name ?? t("shop.staffFallback")}
                src={staffById.get(boardRow.staff_id)?.avatar_url}
                seed={boardRow.staff_id}
                size="xs"
              />
              <span className="min-w-0 break-words">
                {`${time(boardRow.starts_at)}–${time(boardRow.ends_at)} · ${
                  boardRow.staff?.display_name ?? t("shop.staffFallback")
                }`}
              </span>
            </DialogTitle>
            <AppointmentCard
              row={boardRow}
              anchorId={false}
              now={now}
              timeZone={timeZone}
              showStaff={false}
              serviceIcon={serviceIconFor(boardRow)}
              nextMinutes={
                next?.id === boardRow.id ? minutesUntil(boardRow.starts_at, now) : undefined
              }
              cancellation={cancellationDetails[boardRow.id]}
              waits={dayWaits.filter((wait) => wait.appointment_id === boardRow.id)}
              waitNow={waiting.now}
              waitBusy={waiting.busy}
              feedback={feedback[boardRow.id]}
              locked={locked}
              loyalty={!!settings?.loyalty_enabled}
              survey={settings?.survey_program_enabled !== false}
              handlers={handlers}
            />
          </DialogContent>
        )}
      </Dialog>

      {profileTarget && (profileTarget.customer_id || profileTarget.shop_client_id) && (
        <ClientProfileModal
          desktopSide
          shopId={shopId}
          customerId={profileTarget.customer_id ?? null}
          shopClientId={profileTarget.customer_id ? null : (profileTarget.shop_client_id ?? null)}
          customerName={profileTarget.customer?.full_name ?? null}
          publicOrigin={publicOrigin}
          shopName={shopName}
          onClose={() => setProfileTarget(null)}
          onChanged={() => onRefresh?.()}
        />
      )}

      <WithdrawDialog
        row={withdrawTarget}
        onClose={() => setWithdrawTarget(null)}
        timeZone={timeZone}
        showStaff={showStaff}
        hold={withdrawTarget ? holdFor(withdrawTarget) : false}
        onConfirm={async (row) => {
          await actions.setStatus(row, "reschedule_requested");
          toast.success(t("agenda.toast.withdrawn", { name: nameOf(row) }));
        }}
      />
      <StopSeriesDialog
        row={seriesTarget}
        onClose={() => setSeriesTarget(null)}
        timeZone={timeZone}
        showStaff={showStaff}
        demo={!!demo}
        onConfirm={async (seriesId) => {
          await actions.stopSeries(seriesId);
          toast.success(t("agenda.toast.seriesStopped"));
        }}
      />
      <CompleteEarlyDialog
        row={earlyTarget}
        onClose={() => setEarlyTarget(null)}
        timeZone={timeZone}
        showStaff={showStaff}
        loyalty={!!settings?.loyalty_enabled}
        onConfirm={async (row) => {
          await actions.setStatus(row, "completed");
          toast.success(
            t("agenda.toast.completed", { name: nameOf(row), time: time(row.starts_at) }),
          );
        }}
      />
      <CancellationDialog
        desktopSide
        open={!!cancelTarget}
        busy={cancelBusy}
        reason={cancelReason}
        error={cancelError}
        details={
          cancelTarget ? (
            <AppointmentSummary row={cancelTarget} timeZone={timeZone} showStaff={showStaff} />
          ) : null
        }
        title={t("agenda.cancel.title")}
        keepLabel={t("agenda.keep")}
        confirmLabel={t("agenda.menu.cancel")}
        onReason={setCancelReason}
        onCancel={() => {
          setCancelTarget(null);
          setCancelReason("");
          setCancelError(null);
        }}
        onConfirm={() => void confirmCancel()}
      />
      <StaffSurveyDialog
        // A pesquisa é sobre a conta do cliente: cliente do balcão (sem conta) não tem.
        appointment={
          surveyTarget?.customer_id
            ? {
                id: surveyTarget.id,
                customer_id: surveyTarget.customer_id,
                starts_at: surveyTarget.starts_at,
              }
            : null
        }
        open={!!surveyTarget?.customer_id}
        subtitle={
          surveyTarget ? `${nameOf(surveyTarget)} · ${time(surveyTarget.starts_at)}` : undefined
        }
        onClose={() => setSurveyTarget(null)}
        onSaved={() => {
          toast.success(t("agenda.toast.survey"));
          onRefresh?.();
        }}
      />
    </section>
  );
}
