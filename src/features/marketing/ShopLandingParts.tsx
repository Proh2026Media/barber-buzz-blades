import { PrecoServico } from "@/components/ui/PrecoServico";
import { DescricaoServico } from "@/components/ui/DescricaoServico";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { brandCornerClass } from "@/lib/shop/branding";
import { emDominioDeLoja } from "@/lib/auth/agendamento-rapido";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  CalendarCheck,
  CalendarOff,
  CalendarPlus,
  CalendarSearch,
  CalendarX,
  ChevronDown,
  ChevronRight,
  Clock3,
  UserRound,
  MapPin,
  MessageCircle,
  Moon,
  Pointer,
  Scissors,
  SquareCheckBig,
  type LucideIcon,
} from "lucide-react";
import { Instagram } from "@/components/ui/Instagram";
import { StatusBadge, Steps, Tag, type Tone } from "@/components/visual";
import { FotoServico } from "@/components/ui/FotoServico";
import { StaffPhoto } from "@/components/ui/staff-photo";
import { useDevice } from "@/lib/device";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  formatClock,
  weekDayRanges,
  type HoursGroup,
  type LandingService,
  type LandingStaff,
} from "./shop-landing";

import { TituloHojeVitrine, type ControleHojeVitrine } from "./CabecalhoVitrine";

/** Quantos horários aparecem antes do "+N". */
const SLOTS_SHOWN = 6;
/** `get_public_shop_landing` devolve no máximo 12 horários livres por profissional. */
const SERVER_SLOTS_LIMIT = 12;

/** Horário tocado que segue escolhido para o app (sem a data de hoje, só abre a agenda). */
function pickedSlot(day: string | undefined, time: string, member: LandingStaff) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return null;
  return { day, time, who: member.name.split(" ")[0] };
}

export type EscolhaNaVitrine = { barber?: string; service?: string; day?: string; time?: string };
type AbrirAgenda = (escolha: EscolhaNaVitrine, acionador: HTMLButtonElement) => void;

/** Na vitrine do domínio da loja, abre a agenda na página. Os demais links passam pelo acesso. */
export function BookLink({
  slug,
  preview,
  signedIn,
  barber,
  slot,
  className,
  ariaLabel,
  onStart,
  children,
}: {
  slug: string;
  preview: boolean;
  signedIn: boolean;
  barber?: string | null;
  /**
   * Horário tocado: segue para o Agendar já escolhido (dia AAAA-MM-DD e HH:MM no fuso da loja),
   * passando pela entrada com o resumo à vista. `who` é o nome mostrado no resumo da entrada.
   */
  slot?: { day: string; time: string; who: string } | null;
  className: string;
  ariaLabel?: string;
  onStart?: AbrirAgenda;
  children: ReactNode;
}) {
  if (preview)
    return (
      <span className={className} aria-disabled="true" aria-label={ariaLabel}>
        {children}
      </span>
    );
  if (onStart)
    return (
      <button
        type="button"
        className={className}
        aria-label={ariaLabel}
        onClick={(event) =>
          onStart(
            { barber: barber ?? undefined, day: slot?.day, time: slot?.time },
            event.currentTarget,
          )
        }
      >
        {children}
      </button>
    );
  const search = {
    shop: slug,
    barber: barber ?? undefined,
    ...(barber ? { equipe: true as const } : {}),
    join: undefined,
    tab: emDominioDeLoja() ? "agendar" : undefined,
    reserva: undefined,
    ...(slot ? { day: slot.day, time: slot.time } : {}),
  };
  if (signedIn || emDominioDeLoja())
    return (
      <Link to="/app" search={search} className={className} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  const params = new URLSearchParams({ shop: slug });
  if (barber) {
    params.set("barber", barber);
    params.set("equipe", "1");
  }
  if (slot) {
    params.set("day", slot.day);
    params.set("time", slot.time);
  }
  return (
    <Link
      to="/auth"
      search={{ next: `/app?${params.toString()}`, shop: slug, ...(slot ? { who: slot.who } : {}) }}
      className={className}
      aria-label={ariaLabel}
    >
      {children}
    </Link>
  );
}

/** Situação do profissional hoje, com a mesma cor e ícone em toda a página. */
export type MemberDay = "free" | "full" | "off" | "ended" | "noOnline";

const MEMBER_DAY: Record<MemberDay, { tone: Tone; icon: LucideIcon; key: string }> = {
  free: { tone: "success", icon: CalendarCheck, key: "shopLanding.freeToday" },
  full: { tone: "warning", icon: CalendarX, key: "shopLanding.fullToday" },
  off: { tone: "neutral", icon: Moon, key: "shopLanding.offToday" },
  ended: { tone: "neutral", icon: Moon, key: "shopLanding.endedToday" },
  noOnline: { tone: "neutral", icon: CalendarOff, key: "shopLanding.noOnline" },
};

export function MemberDayBadge({
  state,
  size = "sm",
  className,
}: {
  state: MemberDay;
  size?: "sm" | "md";
  className?: string;
}) {
  const { t } = useI18n();
  const meta = MEMBER_DAY[state];
  return (
    <StatusBadge
      tone={meta.tone}
      icon={meta.icon}
      label={t(meta.key as Parameters<typeof t>[0])}
      size={size}
      className={cn("shop-badge", state !== "free" && "border-dashed", className)}
    />
  );
}

/** Na ficha compacta, só oferece a leitura completa quando o texto realmente ultrapassa o resumo. */
export function DescricaoDaFicha({
  texto,
  nome,
  compacta,
  cores,
  cantos,
}: {
  texto: string;
  nome: string;
  compacta: boolean;
  cores: Record<string, string>;
  cantos?: string | null;
}) {
  const { t } = useI18n();
  const paragrafo = useRef<HTMLParagraphElement>(null);
  const [excede, setExcede] = useState(false);
  useLayoutEffect(() => {
    const elemento = paragrafo.current;
    if (!compacta || !elemento) return;
    const medir = () => setExcede(elemento.scrollHeight > elemento.clientHeight + 1);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(elemento);
    elemento.ownerDocument.fonts.addEventListener("loadingdone", medir);
    return () => {
      observador.disconnect();
      elemento.ownerDocument.fonts.removeEventListener("loadingdone", medir);
    };
  }, [compacta, texto]);

  return (
    <>
      <p ref={paragrafo} className="descricao-ficha-profissional">
        {texto}
      </p>
      {compacta && excede && (
        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              className="detalhes-ficha-profissional"
              title={t("home.details")}
              aria-label={`${t("home.details")} · ${nome}`}
            >
              <BookOpen className="size-4 shrink-0" aria-hidden />
              <span>{t("home.details")}</span>
            </button>
          </DialogTrigger>
          <DialogContent
            size="sm"
            className={cn(
              "shop-landing public-page rounded-[var(--panel-radius)]",
              brandCornerClass(cantos),
            )}
            style={cores as CSSProperties}
            data-tema-loja={cores["--brand-esquema"]}
          >
            <DialogHeader>
              <DialogTitle className="pr-8 [overflow-wrap:anywhere]">{nome}</DialogTitle>
              <DialogDescription className="whitespace-pre-line text-start [overflow-wrap:anywhere]">
                {texto}
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/** Resumo dos passos para agendar na vitrine. */
export function BookingSteps({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <Steps
      variant="static"
      label={t("shopLanding.stepsLabel")}
      className={className}
      steps={[
        { label: t("shopLanding.stepBarber"), icon: UserRound },
        { label: t("booking.service"), icon: Scissors },
        { label: t("booking.step.when"), icon: CalendarCheck },
        { label: t("shopLanding.step3"), icon: SquareCheckBig },
      ]}
    />
  );
}

/**
 * Cartão "Hoje": o que o cliente mais quer saber (dá para cortar hoje? que horas? com quem?) e
 * o botão de agendar, logo na primeira tela, sobre a capa.
 */
export function TodayCard({
  hoje,
  slug,
  preview,
  signedIn,
  showToday,
  escolhaLivre,
  next,
  day,
  freeCount,
  dayState,
  nextDayLabel,
  ctaRef,
  agendaAberta,
  onStart,
}: {
  slug: string;
  preview: boolean;
  signedIn: boolean;
  hoje: ControleHojeVitrine;
  showToday: boolean;
  escolhaLivre: boolean;
  /** Horário livre mais cedo de hoje e com quem. */
  next: { time: string; member: LandingStaff } | null;
  /** Data de hoje no fuso da loja (AAAA-MM-DD): o horário tocado segue escolhido para o app. */
  day?: string;
  freeCount: number;
  /** Situação da loja hoje quando não sobra horário (lotado, sem atendimento, encerrado). */
  dayState: MemberDay | null;
  /** "Próximo dia: segunda-feira" quando hoje acabou. */
  nextDayLabel: string | null;
  ctaRef?: Ref<HTMLDivElement>;
  agendaAberta?: boolean;
  onStart?: AbrirAgenda;
}) {
  const { t, intlLocale } = useI18n();
  // "Toque para escolher" só onde se toca; no tablet e no computador, "Escolha um horário".
  const pickHint = t(useDevice() === "celular" ? "shopLanding.tapToPick" : "booking.chooseTime");
  const noneToday = showToday && !next;
  return (
    <section
      aria-labelledby="landing-today"
      className="public-card shop-today-card rounded-[var(--panel-radius)] border border-border p-4"
    >
      <div className="shop-hero-hoje-corpo">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TituloHojeVitrine id="landing-today" titulo={t("shopLanding.todayCard")} hoje={hoje} />
          <div
            className="shop-hero-hoje-detalhe shop-hero-hoje-status empty:hidden"
            inert={!hoje.aberto}
          >
            {showToday && next ? (
              <StatusBadge
                className="shop-badge"
                tone="success"
                icon={CalendarCheck}
                size="sm"
                label={
                  freeCount === 1
                    ? t("shopLanding.staffFreeOne")
                    : t("shopLanding.staffFreeMany", { n: freeCount })
                }
              />
            ) : noneToday && dayState ? (
              <MemberDayBadge state={dayState} />
            ) : null}
          </div>
        </div>

        <div
          id="landing-today-detalhes"
          className="shop-hero-hoje-detalhe space-y-3 empty:hidden"
          inert={!hoje.aberto}
        >
          {showToday && next && escolhaLivre && (
            <p className="flex items-center gap-2">
              <CalendarCheck className="size-4" aria-hidden />
              {t("shopLanding.nextFree")} <strong>{formatClock(next.time, intlLocale)}</strong>
            </p>
          )}
          {showToday && next && !escolhaLivre && !agendaAberta && (
            <BookLink
              slug={slug}
              preview={preview}
              signedIn={signedIn}
              onStart={onStart}
              barber={next.member.booking_slug}
              slot={pickedSlot(day, next.time, next.member)}
              ariaLabel={`${t("shopLanding.nextFree")}: ${t("shopLanding.slotPickAria", {
                time: formatClock(next.time, intlLocale),
                name: next.member.name,
              })}`}
              className="flex min-h-16 items-center gap-3 shop-inner-card border-2 border-foreground/80 bg-background p-3 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <StaffPhoto
                src={next.member.avatar_url}
                className="size-11 retrato-profissional"
                fallback={
                  <span
                    className="flex size-11 shrink-0 items-center justify-center retrato-profissional bg-muted text-base font-bold"
                    aria-hidden
                  >
                    {next.member.name.slice(0, 1).toUpperCase()}
                  </span>
                }
              />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-muted-foreground">
                  {t("shopLanding.nextFree")}
                </span>
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-2xl font-extrabold leading-tight tabular-nums">
                    {formatClock(next.time, intlLocale)}
                  </span>
                  <span className="min-w-0 truncate text-sm font-semibold">
                    {t("shopLanding.nextWith", { name: next.member.name.split(" ")[0] })}
                  </span>
                </span>
                {/* O toque leva o horário escolhido ao app; a reserva só vale depois de confirmar. */}
                {!preview && (
                  <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-muted-foreground">
                    <Pointer className="size-3.5 shrink-0" aria-hidden />
                    {day
                      ? pickHint
                      : t("shopLanding.seeAgendaOf", { name: next.member.name.split(" ")[0] })}
                  </span>
                )}
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </BookLink>
          )}

          {noneToday && nextDayLabel && (
            <p className="text-sm font-semibold text-muted-foreground">{nextDayLabel}</p>
          )}
          {!agendaAberta && !signedIn && <BookingSteps className="pt-1" />}
        </div>
      </div>

      <div ref={ctaRef} className="shop-hero-cta" hidden={agendaAberta}>
        <BookLink
          slug={slug}
          preview={preview}
          signedIn={signedIn}
          onStart={onStart}
          className="shop-cta w-full"
        >
          {noneToday ? <CalendarSearch aria-hidden /> : <CalendarPlus aria-hidden />}
          {noneToday ? t("shopLanding.otherDays") : t("shopLanding.bookCta")}
        </BookLink>
      </div>
    </section>
  );
}

/** Pílulas de horário livre de um profissional, com o mais cedo destacado e "+N" que abre o resto. */
export function SlotPills({
  member,
  slug,
  preview,
  signedIn,
  day,
  onStart,
}: {
  member: LandingStaff;
  slug: string;
  preview: boolean;
  signedIn: boolean;
  /** Data de hoje no fuso da loja (AAAA-MM-DD): o horário tocado segue escolhido para o app. */
  day?: string;
  onStart?: AbrirAgenda;
}) {
  const { t, intlLocale } = useI18n();
  // "Toque para escolher" só onde se toca; no tablet e no computador, "Escolha um horário".
  const pickHint = t(useDevice() === "celular" ? "shopLanding.tapToPick" : "booking.chooseTime");
  const [expanded, setExpanded] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const focusAfterExpand = useRef(false);
  // O "+N" some ao abrir a lista: o foco vai para o primeiro horário novo, e não para o body.
  useEffect(() => {
    if (!expanded || !focusAfterExpand.current) return;
    focusAfterExpand.current = false;
    listRef.current
      ?.querySelector<HTMLElement>(`li:nth-child(${SLOTS_SHOWN + 1}) :is(a, button)`)
      ?.focus();
  }, [expanded]);
  const free = member.free_today;
  const shown = expanded ? free : free.slice(0, SLOTS_SHOWN);
  const hidden = free.length - shown.length;
  const atLimit = free.length >= SERVER_SLOTS_LIMIT;
  const pill =
    "relative z-10 inline-flex min-h-11 min-w-11 flex-col items-center justify-center rounded-[var(--control-radius)] border border-border bg-background px-3 text-sm font-semibold tabular-nums hover:border-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
        <span>{t("shopLanding.todayTitle")}</span>
        {member.min_duration_minutes && (
          <Tag className="shop-badge" icon={Clock3}>
            {t("shopLanding.forMinutes", { n: member.min_duration_minutes })}
          </Tag>
        )}
        {/* O toque abre a agenda do profissional; ainda não reserva o horário escolhido. */}
        {!preview && (
          <span className="ml-auto inline-flex items-center gap-1 font-medium">
            <Pointer className="size-3.5" aria-hidden />
            {day ? pickHint : t("shopLanding.tapToOpen")}
          </span>
        )}
      </p>
      <ul
        ref={listRef}
        className="flex flex-wrap gap-2"
        aria-label={t("shopLanding.slotsOf", { name: member.name })}
      >
        {shown.map((time, index) => (
          <li key={time}>
            <BookLink
              slug={slug}
              preview={preview}
              signedIn={signedIn}
              onStart={onStart}
              barber={member.booking_slug}
              slot={pickedSlot(day, time, member)}
              ariaLabel={t(day ? "shopLanding.slotPickAria" : "shopLanding.slotAria", {
                time: formatClock(time, intlLocale),
                name: member.name,
              })}
              className={cn(pill, index === 0 && "public-slot-next font-extrabold leading-none")}
            >
              {index === 0 && (
                <span className="text-xs font-bold leading-none text-muted-foreground">
                  {t("shopLanding.nextMark")}
                </span>
              )}
              {formatClock(time, intlLocale)}
            </BookLink>
          </li>
        ))}
        {hidden > 0 && !atLimit && (
          <li>
            <button
              type="button"
              onClick={() => {
                focusAfterExpand.current = true;
                setExpanded(true);
              }}
              aria-label={`+${hidden} · ${t("shopLanding.showMore", { n: hidden })}`}
              className={pill}
            >
              +{hidden}
            </button>
          </li>
        )}
        {atLimit && (
          <li>
            <BookLink
              slug={slug}
              preview={preview}
              signedIn={signedIn}
              onStart={onStart}
              barber={member.booking_slug}
              className={cn(pill, "flex-row gap-1")}
            >
              {t("shopLanding.allSlots")}
              <ChevronRight className="size-4" aria-hidden />
            </BookLink>
          </li>
        )}
      </ul>
    </div>
  );
}

/** O catálogo e o perfil usam a mesma apresentação; no perfil, o cartão abre a agenda do titular. */
export function ServiceRow({
  service,
  price,
  reserva,
  onStart,
}: {
  service: LandingService;
  price: string;
  onStart?: (acionador: HTMLButtonElement) => void;
  reserva?: { shop: string; barber: string; service: string };
}) {
  const { t } = useI18n();
  const conteudo = (
    <>
      <FotoServico nome={service.name} icone={service.icon} className="foto-servico-catalogo" />
      <span className="flex min-w-0 flex-1 flex-col items-start justify-center gap-1.5 self-stretch">
        <strong className="leading-snug [overflow-wrap:anywhere]">{service.name}</strong>
        <DescricaoServico nome={service.name} descricao={service.description} />
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Tag className="shop-badge" icon={Clock3}>
            {t("shopLanding.minutes", { n: service.duration_minutes })}
          </Tag>
          <PrecoServico valor={price} className="shop-badge" />
        </span>
      </span>
      {(reserva || onStart) && <ChevronRight className="size-4 shrink-0 self-center" aria-hidden />}
    </>
  );
  const classe = "conteudo-servico linha-servico min-w-0 items-center";
  const classeAcao = cn(
    classe,
    "rounded-[inherit] text-start hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring",
  );
  return (
    <li className="public-card cartao-catalogo grid min-w-0 rounded-[var(--panel-radius)] border border-border">
      {onStart ? (
        <button
          type="button"
          className={classeAcao}
          aria-label={t("shopLanding.selectService", { name: service.name })}
          onClick={(event) => onStart(event.currentTarget)}
        >
          {conteudo}
        </button>
      ) : reserva ? (
        <Link
          to="/app"
          search={{ ...reserva, tab: "agendar", join: undefined, reserva: undefined }}
          className={classeAcao}
        >
          {conteudo}
        </Link>
      ) : (
        <div className={classe}>{conteudo}</div>
      )}
    </li>
  );
}

/** Cada pílula contém os dias e o expediente em comum. */
export function WeekHours({
  groups,
  todayWeekday,
  dayName,
}: {
  groups: HoursGroup[];
  todayWeekday: number;
  dayName: (weekday: number) => string;
}) {
  const { t, intlLocale } = useI18n();
  const list = new Intl.ListFormat(intlLocale);
  const nomeCompacto = (dia: number) => dayName(dia).replace(/-feira$/, "");
  return (
    <ul
      role="list"
      className="public-week flex flex-wrap items-start gap-2 px-3 pb-3 sm:px-4 sm:pb-4"
    >
      {groups.map((group) => {
        const isToday = group.days.includes(todayWeekday);
        const names = weekDayRanges(group.days).map(([from, to]) =>
          from === to
            ? nomeCompacto(from)
            : t("shopLanding.dayRange", { from: nomeCompacto(from), to: nomeCompacto(to) }),
        );
        const label = list.format(names);
        return (
          <li
            key={group.days.join("-")}
            aria-current={isToday ? "date" : undefined}
            className={cn(
              "shop-badge inline-flex min-h-11 max-w-full flex-wrap items-center gap-x-1.5 gap-y-1 border px-2.5 py-2 text-[13px] leading-snug sm:gap-x-2 sm:px-3 sm:text-sm",
              isToday
                ? "tone-highlight border-[color:var(--tone-border)] bg-[color:var(--tone-soft)]"
                : "border-border",
              !isToday && group.is_open && "bg-muted/60",
              !group.is_open && "border-dashed text-muted-foreground",
            )}
          >
            {!group.is_open && <Moon className="size-4 shrink-0" aria-hidden />}
            {isToday && (
              <span className="shop-badge bg-card px-2 py-0.5 text-xs font-semibold capitalize text-[color:var(--tone-ink)]">
                {t("shopLanding.today")}
              </span>
            )}
            <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">
              {label.charAt(0).toLocaleUpperCase(intlLocale) + label.slice(1)}
            </span>
            <span className="whitespace-nowrap font-bold tabular-nums">
              {group.is_open
                ? t("shopLanding.hoursRange", {
                    from: formatClock(group.opens_at, intlLocale),
                    to: formatClock(group.closes_at, intlLocale),
                  })
                : t("shopLanding.closed")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Como chegar, WhatsApp e Instagram em botões do mesmo tamanho logo abaixo do nome, só com os
 * canais que existem, em pílulas sobre a capa da loja.
 */
export function QuickActions({
  preview,
  endereco,
  whatsapp,
  instagram,
  instagramHandle,
  inicio,
}: {
  preview: boolean;
  endereco?: { painelId: string; aberto: boolean; alternar: () => void };
  whatsapp: string | null;
  instagram: string | null;
  instagramHandle: string;
  inicio: ReactNode;
}) {
  const { t } = useI18n();
  const items = [
    whatsapp && {
      href: whatsapp,
      icon: MessageCircle,
      label: t("shopLanding.whatsapp"),
      title: undefined,
    },
    instagram && {
      href: instagram,
      icon: Instagram,
      label: t("shopLanding.instagram"),
      title: instagramHandle.startsWith("@") ? instagramHandle : `@${instagramHandle}`,
    },
  ].filter(Boolean) as { href: string; icon: LucideIcon; label: string; title?: string }[];
  const itemClass =
    "hero-quick-action shop-hero-focus inline-flex min-h-11 items-center gap-2 rounded-[var(--button-radius)] px-3 py-2 text-sm font-semibold leading-tight";
  return (
    <ul
      aria-label={t("shopLanding.contactLabel")}
      className="shop-contact-actions flex flex-wrap items-center gap-2"
    >
      <li className="min-w-0 max-w-full">{inicio}</li>
      {endereco && (
        <li className="hero-directions">
          <button
            type="button"
            className={itemClass}
            aria-label={t("shopLanding.directions")}
            data-abre-contato="endereco"
            aria-controls={endereco.painelId}
            aria-expanded={endereco.aberto}
            onClick={endereco.alternar}
          >
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="hero-quick-action-label">{t("shopLanding.directions")}</span>
            <ChevronDown
              className={cn(
                "shop-hero-seta hero-quick-action-label hero-direction-chevron size-3.5 shrink-0",
                endereco.aberto && "rotate-180",
              )}
              aria-hidden
            />
          </button>
        </li>
      )}
      {items.map(({ href, icon: Icon, label, title }) => {
        const nome = title ? `${label}: ${title}` : label;
        const conteudo = (
          <>
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="hero-quick-action-label min-w-0 max-w-[14rem] truncate">
              {title ?? label}
            </span>
          </>
        );
        return (
          <li key={label} className="hero-social">
            {preview ? (
              <span className={itemClass} title={nome}>
                {conteudo}
              </span>
            ) : (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={itemClass}
                aria-label={`${nome} (${t("shopLanding.externalHint")})`}
                title={nome}
              >
                {conteudo}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
