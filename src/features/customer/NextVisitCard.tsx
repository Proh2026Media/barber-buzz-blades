import {
  CalendarClock,
  CalendarPlus,
  ChevronRight,
  Repeat2,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import {
  APPOINTMENT_STATUS,
  EmptyState,
  IconTile,
  LoadingState,
  StatusBadge,
  type AppointmentStatus,
} from "@/components/visual";
import { FichaReserva, type TicketData } from "./booking/ticket";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { shortWhen } from "./when";

export type NextVisit = TicketData & { status: AppointmentStatus };

/** Rótulo do estado na visão do cliente ("Aguardando a barbearia" em vez de "Em revisão"). */
const CUSTOMER_STATUS_LABEL: Partial<Record<AppointmentStatus, MessageKey>> = {
  pending: "home.status.pending",
  reschedule_requested: "home.status.reschedule",
};

/**
 * "Seu próximo horário" usa a mesma ficha da reserva, com as ações no rodapé.
 * Sem horário, vira o convite para agendar; carregando, mostra o esqueleto do cartão.
 */
export function NextVisitCard({
  visit,
  moreCount,
  loading,
  error,
  now,
  timeZone,
  onRetry,
  onDetails,
  onMore,
  onReschedule,
  onBook,
  repeat,
  cancelledAt,
  className,
}: {
  visit: NextVisit | null;
  moreCount: number;
  loading: boolean;
  error: string | null;
  now: Date;
  timeZone: string;
  onRetry: () => void;
  /** "Ver detalhes": abre a reserva mostrada no cartão. */
  onDetails: () => void;
  /** "Mais N horários": abre a lista de reservas (sem ele, usa onDetails). */
  onMore?: () => void;
  onReschedule?: () => void;
  onBook: () => void;
  /** "Repetir o último": serviço e profissional do último atendimento concluído. */
  repeat?: { service: string; staff: string; onClick: () => void } | null;
  /** Sem horário porque a barbearia cancelou: o vazio diz isso em vez de "Nenhum horário". */
  cancelledAt?: string | null;
  className?: string;
}) {
  const { t, intlLocale } = useI18n();

  const header = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <IconTile icon={CalendarClock} size="sm" />
      {/* basis: em 320 px o selo desce em vez de quebrar o título em três linhas. */}
      <h2 id="next-visit-title" className="min-w-0 flex-1 basis-36 text-base font-bold">
        {t("home.nextTitle")}
      </h2>
      {visit && !loading && !error && <VisitStatus status={visit.status} />}
    </div>
  );

  let body;
  if (loading) {
    body = <LoadingState variant="cards" count={1} label={t("home.loadingSchedule")} />;
  } else if (error) {
    body = (
      <EmptyState
        variant="plain"
        status="danger"
        title={t("home.loadError")}
        description={error}
        action={
          <button type="button" onClick={onRetry} className="action-button min-h-11 w-full">
            <RotateCcw className="size-4" aria-hidden />
            {t("visual.retry")}
          </button>
        }
      />
    );
  } else if (!visit) {
    body = (
      <EmptyState
        variant="plain"
        tone="calendar"
        status={cancelledAt ? "danger" : undefined}
        title={t(cancelledAt ? "home.emptyCancelledTitle" : "home.emptyTitle")}
        description={
          cancelledAt ? (
            <>
              <span className="block font-semibold line-through decoration-muted-foreground/60">
                {shortWhen(cancelledAt, now, timeZone, intlLocale)}
              </span>
              {t("home.emptyCancelledHint")}
            </>
          ) : (
            t("home.emptyHint")
          )
        }
        className="py-4"
        action={
          <button
            type="button"
            onClick={onBook}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--button-radius)] bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            <CalendarPlus className="size-4" aria-hidden />
            {t("home.bookNow")}
          </button>
        }
        secondaryAction={
          repeat ? (
            <button
              type="button"
              onClick={repeat.onClick}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--button-radius)] border border-border px-3 py-2 text-sm font-semibold"
            >
              <Repeat2 className="size-4 shrink-0 text-gold" aria-hidden />
              <span className="min-w-0 text-left leading-snug">
                {t("home.repeatLast", { service: repeat.service, staff: repeat.staff })}
              </span>
            </button>
          ) : undefined
        }
      />
    );
  } else {
    body = (
      <div className="next-visit-body @container space-y-4">
        <FichaReserva data={visit} now={now} timeZone={timeZone} />
        {/* Lado a lado só quando o cartão comporta os dois rótulos (no computador de 1024 px ele
            é estreito e "Ver detalhes" quebrava em duas linhas). */}
        <div className="next-visit-actions grid grid-cols-1 gap-2 @min-[18rem]:grid-cols-2">
          <FooterButton icon={ChevronRight} trailing onClick={onDetails}>
            {t("home.details")}
          </FooterButton>
          {onReschedule && (
            <FooterButton icon={CalendarClock} onClick={onReschedule}>
              {t("bookings.reschedule")}
            </FooterButton>
          )}
        </div>
        {moreCount > 0 && (
          <button
            type="button"
            onClick={onMore ?? onDetails}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary underline-offset-2 hover:underline"
          >
            {t(moreCount === 1 ? "home.moreOne" : "home.moreMany", { count: moreCount })}
            <ChevronRight className="size-4" aria-hidden />
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      aria-labelledby="next-visit-title"
      className={cn("next-visit-card app-action-card space-y-4 p-4 sm:p-5", className)}
    >
      {header}
      {body}
    </section>
  );
}

function VisitStatus({ status }: { status: AppointmentStatus }) {
  const { t } = useI18n();
  const meta = APPOINTMENT_STATUS[status] ?? APPOINTMENT_STATUS.pending;
  const key = CUSTOMER_STATUS_LABEL[status] ?? meta.labelKey;
  return <StatusBadge tone={meta.tone} icon={meta.icon} label={t(key)} />;
}

function FooterButton({
  icon: Icon,
  trailing = false,
  onClick,
  children,
}: {
  icon: LucideIcon;
  trailing?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--button-radius)] border border-border px-3 text-sm font-semibold transition-colors hover:border-primary/40"
    >
      {!trailing && <Icon className="size-4 shrink-0 text-gold" aria-hidden />}
      {children}
      {trailing && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
    </button>
  );
}
