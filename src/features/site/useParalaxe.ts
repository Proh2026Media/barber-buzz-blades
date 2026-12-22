import { useEffect, useRef } from "react";

/** A página continua com uma única rolagem vertical nativa. Só as imagens se deslocam.
 * Mede as cenas visíveis uma vez por quadro, sem guardar o deslocamento no React. */
export function useParalaxe(estrutura: string, previa: boolean) {
  const raiz = useRef<HTMLElement>(null);
  useEffect(() => {
    const pagina = raiz.current;
    if (!pagina || previa || !window.IntersectionObserver) return;
    const cenas = Array.from(pagina.querySelectorAll<HTMLElement>(".lp-capa, .lp-area"));
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)");
    const visiveis = new Set<HTMLElement>();
    let frame = 0;
    function mover() {
      frame = 0;
      const altura = window.innerHeight;
      const estados = Array.from(visiveis, (el) => {
        const { top, height } = el.getBoundingClientRect();
        const pos = el.classList.contains("lp-capa")
          ? -top / Math.max(height, 1)
          : (altura - top) / (altura + height);
        return { el, valor: Math.max(0, Math.min(pos, 1)).toFixed(4) };
      });
      for (const { el, valor } of estados) el.style.setProperty("--lp-passo", valor);
    }
    const desenhar = () => {
      if (!frame && visiveis.size) frame = requestAnimationFrame(mover);
    };
    const observar = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          const el = entrada.target as HTMLElement;
          if (entrada.isIntersecting) visiveis.add(el);
          else visiveis.delete(el);
        }
        desenhar();
      },
      { rootMargin: "120px 0px" },
    );
    function parar() {
      observar.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener("scroll", desenhar, true);
      window.removeEventListener("resize", desenhar);
      visiveis.clear();
      for (const el of cenas) el.style.removeProperty("--lp-passo");
    }
    function iniciar() {
      parar();
      if (reduzir.matches) return;
      for (const el of cenas) observar.observe(el);
      window.addEventListener("scroll", desenhar, { passive: true, capture: true });
      window.addEventListener("resize", desenhar, { passive: true });
    }
    iniciar();
    reduzir.addEventListener("change", iniciar);
    return () => {
      parar();
      reduzir.removeEventListener("change", iniciar);
    };
  }, [estrutura, previa]);
  return raiz;
}
