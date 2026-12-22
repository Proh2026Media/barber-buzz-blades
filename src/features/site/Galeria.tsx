import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Images, List } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function Galeria({
  titulo,
  itens,
  id,
  modo = "trabalhos",
  filtro,
}: {
  titulo: string;
  itens: ReactNode[];
  id: string;
  filtro?: ReactNode;
  modo?: "ambiente" | "trabalhos" | "servicos";
}) {
  const { t } = useI18n();
  const trilho = useRef<HTMLDivElement>(null);
  const indicador = useRef<HTMLDivElement>(null);
  const posicao = useRef(0);
  const [lista, alternar] = useState(false);
  const [limites, definir] = useState({ antes: false, depois: false });
  const catalogo = modo === "servicos";
  useEffect(() => {
    const el = trilho.current;
    if (!el) return;
    if (!lista) el.scrollLeft = posicao.current;
    const atualizar = () => {
      const fim = el.scrollWidth - el.clientWidth;
      const antes = el.scrollLeft > 2;
      const depois = fim - el.scrollLeft > 2;
      definir((l) => (l.antes === antes && l.depois === depois ? l : { antes, depois }));
      if (!lista) posicao.current = el.scrollLeft;
      if (indicador.current)
        indicador.current.style.transform =
          "scaleX(" +
          Math.min(1, (el.clientWidth + el.scrollLeft) / Math.max(1, el.scrollWidth)) +
          ")";
    };
    const observar = new ResizeObserver(atualizar);
    observar.observe(el);
    atualizar();
    el.addEventListener("scroll", atualizar, { passive: true });
    return () => {
      observar.disconnect();
      el.removeEventListener("scroll", atualizar);
    };
  }, [itens.length, lista]);
  function mover(n: number) {
    const el = trilho.current;
    if (!el) return;
    const [primeiro, segundo] = Array.from(el.children) as HTMLElement[];
    if (!segundo) return;
    const passo = segundo.offsetLeft - primeiro.offsetLeft;
    const indice =
      n > 0
        ? Math.floor((el.scrollLeft + 2) / passo) + 1
        : Math.ceil((el.scrollLeft - 2) / passo) - 1;
    el.scrollTo({
      left: Math.max(0, indice * passo),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  const navegavel = !lista && (limites.antes || limites.depois);
  return (
    <section className="lp-galeria" aria-label={titulo} data-modo={modo} data-lista={lista}>
      <div className="lp-linha">
        <h2>{titulo}</h2>
        {(navegavel || catalogo) && (
          <div className="lp-setas">
            {catalogo && (
              <button
                type="button"
                aria-controls={id}
                aria-label={lista ? t("site.fotosServicos") : t("site.listaServicos")}
                title={lista ? t("site.fotosServicos") : t("site.listaServicos")}
                onClick={() => alternar(!lista)}
              >
                {lista ? <Images /> : <List />}
              </button>
            )}
            {navegavel &&
              [-1, 1].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={n < 0 ? !limites.antes : !limites.depois}
                  onClick={() => mover(n)}
                  aria-label={t(n < 0 ? "site.fotoAnterior" : "site.proximaFoto")}
                  aria-controls={id}
                >
                  {n < 0 ? <ArrowLeft /> : <ArrowRight />}
                </button>
              ))}
          </div>
        )}
      </div>
      {filtro}
      <div id={id} ref={trilho} className="lp-trilho" data-qtd={Math.min(4, itens.length)}>
        {itens}
      </div>
      <div className="lp-regua" aria-hidden hidden={!navegavel}>
        <div ref={indicador} className="lp-avanco" />
      </div>
    </section>
  );
}
