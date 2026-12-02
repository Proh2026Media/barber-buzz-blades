import { useId, useState } from "react";
import { ChevronDown, Clock3, Copy, MapPin, Moon } from "lucide-react";
import { StatusBadge } from "@/components/visual";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { QuickActions, WeekHours } from "./ShopLandingParts";
import {
  formatClock,
  groupHours,
  instagramUrl,
  mapsUrl,
  nextOpeningAfterToday,
  openStateAt,
  splitClosedToday,
  whatsappUrl,
  type LandingData,
} from "./shop-landing";

export function VitrineContatos({
  data: { landing, hours, today },
  hora,
  preview = false,
}: {
  data: Pick<LandingData, "landing" | "hours" | "today">;
  hora: string;
  preview?: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const id = useId();
  const [expandido, setExpandido] = useState<"horarios" | "endereco" | null>(null);
  const [copia, setCopia] = useState<"copiado" | "erro" | null>(null);
  const situacao = openStateAt(today, hora);
  const abreEm = situacao.kind === "closed" ? nextOpeningAfterToday(hours, today.weekday) : null;
  const mostrarHorarios = landing.enabled && landing.show_hours && hours.length > 0;
  const endereco = landing.enabled ? landing.address.trim() : "";

  function nomeDia(dia: number) {
    return new Intl.DateTimeFormat(intlLocale, { weekday: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2024, 0, 7 + dia)),
    );
  }

  const rotulo =
    situacao.kind === "open"
      ? t("shopLanding.openUntil", { time: formatClock(situacao.until, intlLocale) })
      : situacao.kind === "later"
        ? t("shopLanding.opensAt", { time: formatClock(situacao.opens, intlLocale) })
        : abreEm
          ? abreEm.inDays === 1
            ? t("shopLanding.closedOpensTomorrow", { time: formatClock(abreEm.opens, intlLocale) })
            : t("shopLanding.closedOpensDay", {
                day: nomeDia(abreEm.weekday),
                time: formatClock(abreEm.opens, intlLocale),
              })
          : t("shopLanding.closedToday");
  const situacaoVisivel = (
    <StatusBadge
      className="shop-badge shop-opening-badge min-w-0"
      tone={situacao.kind === "open" ? "success" : situacao.kind === "later" ? "info" : "neutral"}
      icon={situacao.kind === "later" ? Clock3 : situacao.kind === "closed" ? Moon : undefined}
      live={situacao.kind === "open"}
      size="lg"
      label={rotulo}
    />
  );

  function alternar(painel: "horarios" | "endereco") {
    setCopia(null);
    setExpandido((atual) => (atual === painel ? null : painel));
  }

  async function copiarEndereco() {
    try {
      await navigator.clipboard.writeText(endereco);
      setCopia("copiado");
    } catch {
      setCopia("erro");
    }
  }

  return (
    <div className="shop-contatos space-y-3">
      <QuickActions
        preview={preview}
        map={mapsUrl(endereco)}
        whatsapp={landing.enabled ? whatsappUrl(landing.whatsapp) : null}
        instagram={landing.enabled ? instagramUrl(landing.instagram) : null}
        instagramHandle={landing.instagram.trim()}
        inicio={
          mostrarHorarios ? (
            <button
              type="button"
              onClick={() => alternar("horarios")}
              aria-expanded={expandido === "horarios"}
              aria-controls={id + "-horarios"}
              aria-label={`${rotulo}. ${t("shopLanding.hoursTitle")}`}
              className="shop-hero-focus inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-[var(--button-radius)] text-start"
            >
              {situacaoVisivel}
              <ChevronDown
                className={cn("size-4 shrink-0", expandido === "horarios" && "rotate-180")}
                aria-hidden
              />
            </button>
          ) : (
            situacaoVisivel
          )
        }
      />
      {mostrarHorarios && (
        <section
          id={id + "-horarios"}
          hidden={expandido !== "horarios"}
          aria-labelledby={id + "-titulo-horarios"}
          className="public-card overflow-hidden rounded-[var(--panel-radius)] border border-border"
        >
          <h2
            id={id + "-titulo-horarios"}
            className="shop-section-title border-b border-border px-3 py-3 text-base sm:px-4"
          >
            {t("shopLanding.hoursTitle")}
          </h2>
          <WeekHours
            groups={splitClosedToday(groupHours(hours), today.weekday, today.is_open)}
            todayWeekday={today.weekday}
            dayName={nomeDia}
          />
        </section>
      )}

      {endereco && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => alternar("endereco")}
            aria-expanded={expandido === "endereco"}
            aria-controls={id + "-endereco"}
            className="shop-hero-focus flex min-h-11 max-w-full items-center gap-2 rounded-[var(--control-radius)] text-start text-sm font-semibold"
          >
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 [overflow-wrap:anywhere]">{endereco}</span>
            <ChevronDown
              className={cn("size-4 shrink-0", expandido === "endereco" && "rotate-180")}
              aria-hidden
            />
          </button>
          <section
            id={id + "-endereco"}
            hidden={expandido !== "endereco"}
            className="public-card space-y-2 rounded-[var(--panel-radius)] border border-border p-3"
          >
            <label htmlFor={id + "-texto-endereco"} className="block text-sm font-semibold">
              {t("shopLanding.address")}
            </label>
            <div className="flex flex-wrap items-end gap-2">
              <textarea
                id={id + "-texto-endereco"}
                readOnly
                rows={2}
                dir="auto"
                value={endereco}
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-[min(100%,14rem)] flex-1 resize-none rounded-[var(--control-radius)] border border-border bg-background p-2.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              />
              <button
                type="button"
                disabled={preview}
                onClick={() => void copiarEndereco()}
                className="action-button action-edit"
              >
                <Copy className="size-4" aria-hidden />
                {t("visual.copy")}
              </button>
            </div>
            <div role="status" className="text-sm text-muted-foreground">
              {copia === "copiado"
                ? t("shopLanding.addressCopied")
                : copia === "erro"
                  ? t("shopLanding.addressCopyError")
                  : null}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
