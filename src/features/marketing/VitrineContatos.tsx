import { useId, useRef, useState } from "react";
import { ChevronDown, Clock3, Copy, ExternalLink, Moon } from "lucide-react";
import { StatusBadge } from "@/components/visual";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ControleContatosVitrine } from "./CabecalhoVitrine";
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
  controle,
  preview = false,
}: {
  data: Pick<LandingData, "landing" | "hours" | "today">;
  hora: string;
  controle: ControleContatosVitrine;
  preview?: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const id = useId();
  const expandido = controle.aberto;
  const [copia, setCopia] = useState<"copiado" | "erro" | null>(null);
  const tentativaCopia = useRef(0);
  const situacao = openStateAt(today, hora);
  const abreEm = situacao.kind === "closed" ? nextOpeningAfterToday(hours, today.weekday) : null;
  const mostrarHorarios = landing.enabled && landing.show_hours && hours.length > 0;
  const endereco = landing.enabled ? landing.address.trim() : "";
  const mapa = mapsUrl(endereco);
  const enderecoAberto = expandido === "endereco";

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
    tentativaCopia.current += 1;
    if (painel !== expandido) setCopia(null);
    controle.alternar(painel);
  }

  async function copiarEndereco() {
    if (preview) return;
    const tentativa = ++tentativaCopia.current;
    let resultado: "copiado" | "erro" = "copiado";
    try {
      await navigator.clipboard.writeText(endereco);
    } catch {
      resultado = "erro";
    }
    if (tentativa === tentativaCopia.current) setCopia(resultado);
  }

  function alternarEndereco() {
    alternar("endereco");
    if (!enderecoAberto) void copiarEndereco();
  }

  return (
    <>
      <div className="shop-contatos">
        <QuickActions
          preview={preview}
          endereco={
            endereco
              ? { painelId: id + "-endereco", aberto: enderecoAberto, alternar: alternarEndereco }
              : undefined
          }
          whatsapp={landing.enabled ? whatsappUrl(landing.whatsapp) : null}
          instagram={landing.enabled ? instagramUrl(landing.instagram) : null}
          instagramHandle={landing.instagram.trim()}
          inicio={
            mostrarHorarios ? (
              <button
                type="button"
                data-abre-contato="horarios"
                onClick={() => alternar("horarios")}
                aria-expanded={expandido === "horarios"}
                aria-controls={id + "-horarios"}
                aria-label={`${rotulo}. ${t("shopLanding.hoursTitle")}`}
                className="shop-opening-action shop-hero-focus relative inline-flex min-h-11 max-w-full items-center rounded-[var(--button-radius)] text-start"
              >
                {situacaoVisivel}
                <ChevronDown
                  className={cn(
                    "shop-hero-seta pointer-events-none absolute end-2 size-4",
                    expandido === "horarios" && "rotate-180",
                  )}
                  aria-hidden
                />
              </button>
            ) : (
              situacaoVisivel
            )
          }
        />
      </div>
      {(mostrarHorarios || endereco) && (
        <div
          className="shop-hero-detalhe min-w-0"
          inert={expandido === null}
          data-substituindo={controle.substituindo && expandido !== null}
        >
          <div className="public-card rounded-[var(--panel-radius)] border border-border">
            <div className="shop-hero-contato-corpo">
              {mostrarHorarios && (
                <section
                  id={id + "-horarios"}
                  data-painel-contato="horarios"
                  inert={controle.selecionado !== "horarios"}
                  aria-labelledby={id + "-titulo-horarios"}
                  className="shop-hero-contato-opcao min-w-0"
                >
                  <h2
                    id={id + "-titulo-horarios"}
                    className="shop-section-title px-3 pb-2 pt-3 text-base sm:px-4 sm:pt-4"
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
                <section
                  id={id + "-endereco"}
                  data-painel-contato="endereco"
                  inert={controle.selecionado !== "endereco"}
                  aria-labelledby={id + "-titulo-endereco"}
                  className="shop-hero-contato-opcao min-w-0 p-3 sm:p-4"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <div className="min-w-0 space-y-1">
                      <h2 id={id + "-titulo-endereco"} className="shop-section-title text-base">
                        {t("shopLanding.address")}
                      </h2>
                      <p
                        dir="auto"
                        className="select-text text-sm leading-relaxed [overflow-wrap:anywhere]"
                      >
                        {endereco}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={preview}
                      aria-label={t("visual.copy")}
                      title={t("visual.copy")}
                      onClick={() => void copiarEndereco()}
                      className="shop-hero-focus grid size-11 shrink-0 place-items-center rounded-[var(--control-radius)] border border-border bg-muted/60 hover:bg-muted"
                    >
                      <Copy className="size-4" aria-hidden />
                    </button>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4">
                    {mapa && !preview && (
                      <a
                        href={mapa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shop-hero-focus inline-flex min-h-11 items-center gap-1.5 rounded-[var(--control-radius)] text-sm font-semibold underline underline-offset-4"
                        aria-label={`${t("shopLanding.openMap")} (${t("shopLanding.externalHint")})`}
                      >
                        {t("shopLanding.openMap")}
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    )}
                    {!preview && (
                      <p role="status" className="grid max-w-full text-xs text-muted-foreground">
                        <span aria-hidden className="invisible [grid-area:1/1]">
                          {t("shopLanding.addressCopied")}
                        </span>
                        <span aria-hidden className="invisible [grid-area:1/1]">
                          {t("shopLanding.addressCopyError")}
                        </span>
                        <span className="[grid-area:1/1]">
                          {copia === "copiado"
                            ? t("shopLanding.addressCopied")
                            : copia === "erro"
                              ? t("shopLanding.addressCopyError")
                              : null}
                        </span>
                      </p>
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
