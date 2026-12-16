import { FichaAgenda } from "./AgendaVisual";
import { Clock3, Repeat2, UserRound, Users } from "lucide-react";
import type { ReactNode } from "react";
import { PersonAvatar, StatusBadge, Tag, type AppointmentStatus } from "@/components/visual";
import { ServiceIcon } from "@/components/ui/service-icon";
import { formatShopDate, shopDateKey } from "@/lib/shop/appointments";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { daysFromToday, relativeDayLabel, timeUntil } from "../when";
import { useReservationStatus } from "./format";

/** Dados comuns à revisão, ao próximo horário e ao histórico do cliente. */
export type TicketData = {
  startsAt: string;
  endsAt?: string | null;
  serviceName: string;
  serviceIcon?: string | null;
  staffName: string;
  staffId?: string | null;
  staffPhoto?: string | null;
  /** O retrato já identifica o profissional no cabeçalho deste fluxo. */
  showStaffAvatar?: boolean;
  /** "Qualquer profissional": ícone de grupo no lugar das iniciais (não é uma pessoa). */
  anyStaff?: boolean;
  priceCents?: number | null;
  /** Concluído ou cancelado: o destaque do bloco de data não se estende até o término. */
  finished?: boolean;
};

export function ReservationStatusBadge({
  status,
  startsAt,
  endsAt,
  now,
  size,
  actionable,
  className,
}: {
  status: AppointmentStatus;
  startsAt: string;
  /** Término: entre o início e ele, o selo diz "Agora" (em andamento) em vez de "Já passou". */
  endsAt?: string | null;
  now: Date;
  size?: "sm" | "md" | "lg";
  /** O cartão ainda tem Remarcar/Cancelar: não mostra "Já passou". */
  actionable?: boolean;
  className?: string;
}) {
  const view = useReservationStatus()(status, startsAt, now, actionable, endsAt);
  return (
    <StatusBadge
      tone={view.tone}
      icon={view.icon}
      label={view.label}
      live={view.live}
      size={size}
      className={className}
    />
  );
}

/** Bloco de data: rótulo relativo (HOJE, AMANHÃ, QUA), dia e mês. */
export function DateBlock({
  date,
  endsAt,
  now,
  timeZone,
  size = "md",
  muted = false,
}: {
  date: string;
  endsAt?: string | null;
  now: Date;
  timeZone: string;
  size?: "sm" | "md";
  muted?: boolean;
}) {
  const { intlLocale } = useI18n();
  const days = daysFromToday(date, now, timeZone);
  // Destaque escuro só para o que ainda vai acontecer (ou está em andamento) hoje ou amanhã,
  // não para o que já terminou.
  const upcoming = new Date(endsAt || date).getTime() > now.getTime();
  const soon = !muted && upcoming && days >= 0 && days <= 1;
  return (
    <div
      aria-hidden
      className={cn(
        // Largura mínima, não fixa: "AMANHÃ", "TOMORROW" e "YESTERDAY" alargam o bloco em vez de
        // serem cortados. O raio vem da variável (o portão do link fica fora do .arena-workspace).
        "shrink-0 overflow-hidden rounded-[var(--panel-radius)] border bg-card text-center",
        size === "sm" ? "min-w-14" : "min-w-[4.5rem]",
        soon ? "border-foreground" : "border-border",
        muted && "opacity-70",
      )}
    >
      <span
        className={cn(
          "block whitespace-nowrap py-0.5 font-bold uppercase",
          size === "sm" ? "px-1.5 text-[10px] tracking-normal" : "px-2 text-[11px] tracking-wide",
          soon ? "bg-foreground text-background" : "bg-muted",
        )}
      >
        {relativeDayLabel(date, now, timeZone, intlLocale)}
      </span>
      <span
        className={cn(
          "block font-bold leading-none tabular-nums",
          size === "sm" ? "pt-1 text-xl" : "pt-1.5 text-3xl",
        )}
      >
        {formatShopDate(date, timeZone, { day: "2-digit" }, intlLocale)}
      </span>
      <span
        className={cn(
          "block pt-0.5 font-semibold uppercase text-muted-foreground",
          size === "sm" ? "pb-1 text-[10px]" : "pb-1.5 text-[11px]",
        )}
      >
        {formatShopDate(date, timeZone, { month: "short" }, intlLocale).replace(".", "")}
      </span>
    </div>
  );
}

/** O histórico conserva o horário e o preço salvos na reserva, mesmo se o catálogo mudar. */
export function FichaReserva({
  data,
  now,
  timeZone,
  struck = false,
  showUntil = true,
  status,
  repeatLabel,
}: {
  data: TicketData;
  now: Date;
  timeZone: string;
  struck?: boolean;
  showUntil?: boolean;
  status?: ReactNode;
  repeatLabel?: string;
}) {
  const { intlLocale } = useI18n();
  const start = new Date(data.startsAt);
  const clock = (date: Date | string) =>
    formatShopDate(date, timeZone, { hour: "2-digit", minute: "2-digit" }, intlLocale);
  const until = showUntil && !struck ? timeUntil(start, now, timeZone, intlLocale) : null;
  const minutes = data.endsAt ? Math.round((Date.parse(data.endsAt) - start.getTime()) / 60000) : 0;
  const preco =
    typeof data.priceCents === "number"
      ? (data.priceCents / 100).toLocaleString(intlLocale, {
          style: "currency",
          currency: "BRL",
          currencyDisplay: "narrowSymbol",
        })
      : null;
  const rotuloDia =
    relativeDayLabel(start, now, timeZone, intlLocale) +
    " · " +
    formatShopDate(
      start,
      timeZone,
      {
        day: "numeric",
        month: "short",
        ...(daysFromToday(start, now, timeZone) < -30 ? { year: "numeric" } : {}),
      },
      intlLocale,
    );
  return (
    <div className="appointment-ticket-body grid min-w-0 grid-cols-1 gap-3">
      <div className="va ficha-reserva" data-riscado={struck || undefined}>
        <div className="agenda-publica">
          <FichaAgenda
            servico={data.serviceName}
            profissional={data.staffName}
            icone={data.serviceIcon}
            foto={data.anyStaff || data.showStaffAvatar === false ? null : data.staffPhoto}
            preco={preco}
            dia={shopDateKey(start, timeZone)}
            rotuloDia={rotuloDia}
            hora={
              minutes > 0 && data.endsAt ? clock(start) + " – " + clock(data.endsAt) : clock(start)
            }
            duracao={minutes > 0 ? minutes : undefined}
          />
        </div>
      </div>
      {(until || status || repeatLabel) && (
        <div className="flex flex-wrap items-center gap-2">
          {status}
          {until && <Tag icon={Clock3}>{until}</Tag>}
          {repeatLabel && (
            <StatusBadge tone="highlight" icon={Repeat2} label={repeatLabel} size="sm" />
          )}
        </div>
      )}
    </div>
  );
}

export function AppointmentTicket({
  data,
  now,
  timeZone,
  status,
  variant = "card",
  struck = false,
  repeatLabel,
  showUntil = true,
  extra,
  actions,
  className,
  highlight,
  id,
}: {
  data: TicketData;
  now: Date;
  timeZone: string;
  /** Selo de situação (ex.: `<ReservationStatusBadge/>`). */
  status?: ReactNode;
  /** `card`: cartão completo. `mini`: linha compacta para janelas e resumos (sem moldura). */
  variant?: "card" | "mini";
  /** Horário antigo (remarcação) ou cancelado: riscado e apagado. */
  struck?: boolean;
  /** Etiqueta "Repete" (dourada) quando faz parte de uma repetição. */
  repeatLabel?: string;
  /** Mostra "em 2 horas" ao lado do horário. */
  showUntil?: boolean;
  /** Linha extra (motivo do cancelamento, datas da repetição). */
  extra?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** Destaque temporário (reserva aberta pelo link do aviso). */
  highlight?: ReactNode;
  id?: string;
}) {
  const { intlLocale } = useI18n();
  const start = new Date(data.startsAt);
  const time = formatShopDate(start, timeZone, { hour: "2-digit", minute: "2-digit" }, intlLocale);
  const until = showUntil && !struck ? timeUntil(start, now, timeZone, intlLocale) : null;
  const fullDate = formatShopDate(
    start,
    timeZone,
    { weekday: "long", day: "numeric", month: "long" },
    intlLocale,
  );
  // A versão compacta continua nas janelas e na comparação da remarcação.
  if (variant === "mini") {
    return (
      <div id={id} className={cn("min-w-0", className)}>
        <div className="appointment-ticket-body flex items-start gap-3">
          <DateBlock
            date={data.startsAt}
            endsAt={data.finished ? null : data.endsAt}
            now={now}
            timeZone={timeZone}
            size="sm"
            muted={struck}
          />
          <div className="appointment-ticket-details min-w-0 flex-1 space-y-1">
            <p className="sr-only">{fullDate}</p>
            <div className="appointment-ticket-time flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                className={cn(
                  "font-bold leading-none tabular-nums tracking-tight",
                  "text-lg",
                  struck && "text-muted-foreground line-through decoration-2",
                )}
              >
                {time}
              </span>
              {until && <Tag icon={Clock3}>{until}</Tag>}
            </div>
            <p className="appointment-ticket-service flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold">
              <span className="grid size-5 shrink-0 place-items-center text-gold">
                <ServiceIcon
                  icon={data.serviceIcon}
                  className="size-4"
                  imageClassName="size-5 rounded-md"
                />
              </span>
              <span className="break-normal hyphens-auto">{data.serviceName}</span>
            </p>
            <p className="appointment-ticket-staff flex items-center gap-2 text-sm text-muted-foreground">
              {data.anyStaff ? (
                <span
                  aria-hidden
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-gold"
                >
                  <Users className="size-3.5" />
                </span>
              ) : data.showStaffAvatar === false ? (
                <UserRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              ) : (
                <PersonAvatar
                  profissional
                  name={data.staffName}
                  src={data.staffPhoto}
                  seed={data.staffId ?? undefined}
                  size="xs"
                />
              )}
              <span className="min-w-0 break-words">{data.staffName}</span>
            </p>
            {(repeatLabel || status) && (
              <p className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {status}
                {repeatLabel ? (
                  <StatusBadge tone="highlight" icon={Repeat2} label={repeatLabel} size="sm" />
                ) : null}
              </p>
            )}
          </div>
        </div>
        {extra}
        {actions}
      </div>
    );
  }

  return (
    <article
      id={id}
      tabIndex={highlight ? -1 : undefined}
      className={cn(
        "appointment-ticket app-action-card relative space-y-3 p-4 transition-shadow",
        highlight && "ring-2 ring-gold ring-offset-2 ring-offset-background",
        className,
      )}
    >
      {highlight}
      <FichaReserva
        data={data}
        now={now}
        timeZone={timeZone}
        struck={struck}
        showUntil={showUntil}
        status={status}
        repeatLabel={repeatLabel}
      />
      {extra}
      {actions}
    </article>
  );
}
