import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import {
  formatClock,
  groupHours,
  weekDayRanges,
  nextOpeningAfterToday,
  openStateAt,
  type LandingData,
} from "./shop-landing";
export function Expediente({ data, hora }: { data: LandingData; hora: string }) {
  const { t, intlLocale } = useI18n();
  const [aberto, abrir] = useState(false);
  const controle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        abrir(false);
        controle.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberto]);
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
  return (
    <div className="va-horas">
      <button
        type="button"
        ref={controle}
        aria-expanded={aberto}
        aria-controls="va-semana"
        onClick={() => abrir(!aberto)}
      >
        <span>
          {rotulo}
          <ChevronDown size={15} aria-hidden />
        </span>
      </button>
      <div
        id="va-semana"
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
        <div>
          <section className="va-expediente">
            <h2>{t("shopLanding.hoursTitle")}</h2>
            {groupHours(hours).map((g) => {
              const curto = (n: number) => dia(n).replace(/-feira$/, "");
              const nomes = lista.format(
                weekDayRanges(g.days).map(([de, ate]) =>
                  de === ate
                    ? curto(de)
                    : t("shopLanding.dayRange", { from: curto(de), to: curto(ate) }),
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
                      ? formatClock(g.opens_at, intlLocale) +
                        " – " +
                        formatClock(g.closes_at, intlLocale)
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
        </div>
      </div>
    </div>
  );
}
