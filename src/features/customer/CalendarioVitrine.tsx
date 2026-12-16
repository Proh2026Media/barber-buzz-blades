import { useRef, useState, useLayoutEffect, type KeyboardEvent } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { shiftDateKey, weekdayForDateKey } from "@/lib/shop/appointments";

export function CalendarioVitrine({
  dia,
  dias,
  mudarDia,
}: {
  dia: string;
  dias: string[];
  mudarDia: (d: string) => void;
}) {
  const { t, intlLocale } = useI18n();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [foco, definirFoco] = useState(dia);
  const mes = foco.slice(0, 7);
  const inicio = mes + "-01";
  const meses = [...new Set(dias.map((d) => d.slice(0, 7)))];
  const indice = meses.indexOf(mes);
  const disponiveis = new Set(dias);
  const datas: string[] = [];
  for (let d = inicio; d.startsWith(mes); d = shiftDateKey(d, 1)) datas.push(d);
  const formatar = (d: string, op: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intlLocale, { ...op, timeZone: "UTC" }).format(
      new Date(d + "T12:00:00Z"),
    );
  const selecionarFoco = () =>
    dialogo.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
  useLayoutEffect(() => {
    if (dialogo.current?.open) selecionarFoco();
  }, [foco]);
  function trocar(n: number) {
    const novo = meses[indice + n];
    const primeiro = dias.find((d) => d.startsWith(novo));
    if (primeiro) definirFoco(dia.startsWith(novo) ? dia : primeiro);
  }
  function navegar(e: KeyboardEvent<HTMLButtonElement>, d: string) {
    const passos: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowDown: 7,
      ArrowUp: -7,
    };
    const passo = passos[e.key];
    if (!passo && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const lista = e.currentTarget.querySelector<HTMLElement>(".longo")?.offsetWidth;
    const alvo = shiftDateKey(d, passo ? (lista ? Math.sign(passo) : passo) : 0);
    const proxima =
      e.key === "Home"
        ? dias.find((x) => x.startsWith(mes))
        : e.key === "End"
          ? dias.filter((x) => x.startsWith(mes)).at(-1)
          : passo > 0
            ? dias.find((x) => x >= alvo)
            : dias.filter((x) => x <= alvo).at(-1);
    if (proxima) definirFoco(proxima);
  }
  const fechar = () => dialogo.current?.close();
  function dispensar() {
    const janela = dialogo.current;
    if (!janela?.open || janela.dataset.saindo) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !janela.animate) {
      fechar();
      return;
    }
    janela.dataset.saindo = "true";
    const animacao = janela.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "translateY(10px) scale(.99)" },
      ],
      { duration: 155, easing: "ease-in" },
    );
    const concluir = () => {
      delete janela.dataset.saindo;
      janela.close();
    };
    animacao.finished.then(concluir, concluir);
  }
  return (
    <>
      <button
        type="button"
        className="sec"
        aria-haspopup="dialog"
        disabled={!dias.length}
        onClick={() => {
          definirFoco(disponiveis.has(dia) ? dia : dias[0]);
          dialogo.current?.showModal();
          selecionarFoco();
        }}
      >
        <Calendar />
        {t("agenda.datas")}
      </button>
      <dialog
        onCancel={(e) => {
          e.preventDefault();
          dispensar();
        }}
        ref={dialogo}
        className="calendario"
        aria-labelledby="va-mais-datas"
      >
        <header>
          <h2 id="va-mais-datas">{t("agenda.datas")}</h2>
          <button type="button" aria-label={t("common.close")} onClick={dispensar}>
            <X />
          </button>
        </header>
        <div className="miolo">
          <div className="mes">
            <button
              type="button"
              aria-label={t("visual.calendar.prevMonth")}
              disabled={indice <= 0}
              onClick={() => trocar(-1)}
            >
              <ChevronLeft />
            </button>
            <h3 aria-live="polite">{formatar(inicio, { month: "long", year: "numeric" })}</h3>
            <button
              type="button"
              aria-label={t("visual.calendar.nextMonth")}
              disabled={indice < 0 || indice >= meses.length - 1}
              onClick={() => trocar(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="semana" aria-hidden>
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i}>
                {formatar(shiftDateKey(inicio, i - weekdayForDateKey(inicio)), {
                  weekday: "short",
                }).slice(0, 2)}
              </span>
            ))}
          </div>
          <div className="cal" key={mes}>
            {Array.from({ length: weekdayForDateKey(inicio) }, (_, i) => (
              <i key={i} aria-hidden />
            ))}
            {datas.map((d) =>
              disponiveis.has(d) ? (
                <button
                  key={d}
                  type="button"
                  className="calDia"
                  tabIndex={d === foco ? 0 : -1}
                  onKeyDown={(e) => navegar(e, d)}
                  aria-label={formatar(d, { dateStyle: "full" })}
                  aria-pressed={d === dia}
                  onClick={() => {
                    fechar();
                    mudarDia(d);
                  }}
                >
                  <span>{Number(d.slice(-2))}</span>
                  <span className="longo">
                    {formatar(d, { weekday: "long", day: "numeric", month: "long" })}
                  </span>
                </button>
              ) : (
                <span key={d} className="indisponivel">
                  {Number(d.slice(-2))}
                </span>
              ),
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
