import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Clock3, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import {
  formatClock,
  groupHours,
  weekDayRanges,
  nextOpeningAfterToday,
  openStateAt,
  type LandingData,
} from "./shop-landing";
export function Expediente({
  data,
  hora,
  janela = false,
}: {
  data: LandingData;
  hora: string;
  janela?: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const [aberto, abrir] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const painel = useId();
  const titulo = useId();
  const controle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!aberto || janela) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        abrir(false);
        controle.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberto, janela]);
  const lista = new Intl.ListFormat(intlLocale);
  const fuso = data.shop.timezone.split("/").at(-1)?.replaceAll("_", " ");
  const { today, hours } = data;
  const estado = openStateAt(today, hora);
  const depois = nextOpeningAfterToday(hours, today.weekday);
  const dia = (n: number) =>
    new Intl.DateTimeFormat(intlLocale, { weekday: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2024, 0, 7 + n)),
    );
  const rotulo =
    estado.kind === "open"
      ? t("shopLanding.openUntil", { time: formatClock(estado.until, intlLocale) })
      : estado.kind === "later"
        ? t("shopLanding.opensAt", { time: formatClock(estado.opens, intlLocale) })
        : depois
          ? depois.inDays === 1
            ? t("shopLanding.closedOpensTomorrow", { time: formatClock(depois.opens, intlLocale) })
            : t("shopLanding.closedOpensDay", {
                day: dia(depois.weekday),
                time: formatClock(depois.opens, intlLocale),
              })
          : t("shopLanding.closedToday");
  const semana = (
    <section className="va-expediente">
      <div className="va-titulo-semana">
        <h2 id={titulo}>
          {janela && <Clock3 aria-hidden size={20} />}
          {t("shopLanding.hoursTitle")}
        </h2>
        {janela && (
          <button
            className="va-fechar-semana"
            type="button"
            aria-label={t("common.close")}
            onClick={() => dialogo.current?.close()}
          >
            <X size={20} aria-hidden />
          </button>
        )}
      </div>
      {groupHours(hours).map((g) => {
        const curto = (n: number) => dia(n).replace(/-feira$/, "");
        const nomes = lista.format(
          weekDayRanges(g.days).map(([de, ate]) =>
            de === ate ? curto(de) : t("shopLanding.dayRange", { from: curto(de), to: curto(ate) }),
          ),
        );
        const hoje = g.days.includes(today.weekday);
        return (
          <div key={g.days.join("-")} aria-current={hoje ? "date" : undefined}>
            <span>
              {nomes.charAt(0).toLocaleUpperCase(intlLocale) + nomes.slice(1)}
              {hoje && " · " + t("booking.today")}
            </span>
            <b>
              {g.is_open
                ? formatClock(g.opens_at, intlLocale) + " – " + formatClock(g.closes_at, intlLocale)
                : t("shopLanding.closed")}
            </b>
          </div>
        );
      })}
      <small>
        {data.shop.timezone === "America/Sao_Paulo"
          ? t("dec.tz.zone.brasilia")
          : t("bookingRules.overview.timezone") + " · " + fuso}
      </small>
    </section>
  );
  return (
    <div className="va-horas">
      <button
        type="button"
        ref={controle}
        aria-expanded={aberto}
        aria-controls={painel}
        aria-haspopup={janela ? "dialog" : undefined}
        onClick={() => {
          if (janela) {
            dialogo.current?.showModal();
            abrir(true);
          } else abrir(!aberto);
        }}
      >
        <span>
          {rotulo}
          <ChevronDown size={15} aria-hidden />
        </span>
      </button>
      {janela ? (
        <dialog
          ref={dialogo}
          id={painel}
          className="va-janela-semana"
          aria-labelledby={titulo}
          onClose={() => {
            abrir(false);
            controle.current?.focus({ preventScroll: true });
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
        >
          {semana}
        </dialog>
      ) : (
        <div
          id={painel}
          inert={!aberto}
          onTransitionEnd={(e) => {
            if (
              aberto &&
              e.target === e.currentTarget &&
              e.propertyName === "grid-template-rows" &&
              e.currentTarget.getBoundingClientRect().bottom > window.innerHeight - 8
            )
              controle.current?.scrollIntoView({ block: "start", behavior: "smooth" });
          }}
        >
          <div>{semana}</div>
        </div>
      )}
    </div>
  );
}
