import { useEffect } from "react";

import { rolagemNaPagina } from "./rolagem";

/** O teclado do iOS reduz a área visível, mas nem sempre altera 100dvh. */
export function VisibleViewport() {
  // No Safari a área além do documento usa o fundo do body. Uma capa escura
  // pode terminar em papel claro, então leia a superfície real ao chegar ao fim.
  useEffect(() => {
    const raiz = document.documentElement;
    if (!raiz.hasAttribute("data-ios") || raiz.hasAttribute("data-instalado")) return;
    const corpo = document.body;
    let frame = 0;
    let final = false;
    const limpar = () => corpo.style.removeProperty("--app-cor-final");
    const atualizar = () => {
      if (!final) return limpar();
      const pagina = document.querySelector(
        ".vitrine-livre, main.acesso-loja.acesso-split, .au-lp, .public-page.min-h-dvh, .customer-workspace",
      );
      const cor = pagina && getComputedStyle(pagina).backgroundColor;
      if (cor && !["transparent", "rgba(0, 0, 0, 0)"].includes(cor)) {
        corpo.style.setProperty("--app-cor-final", cor);
      } else limpar();
    };
    const medir = (forcar = true) => {
      const proximo =
        window.scrollY > 0 && window.scrollY * 2 >= raiz.scrollHeight - window.innerHeight;
      if (!forcar && proximo === final) return;
      final = proximo;
      cancelar();
      frame = requestAnimationFrame(atualizar);
    };
    const cancelar = () => cancelAnimationFrame(frame);
    const mover = () => medir(false);
    const rever = () => medir();
    const tamanho = new ResizeObserver(rever);
    tamanho.observe(corpo);
    const tema = new MutationObserver(rever);
    tema.observe(raiz, {
      attributes: true,
      attributeFilter: ["class", "data-tema-loja", "data-paleta"],
    });
    tema.observe(corpo, { childList: true });
    window.addEventListener("scroll", mover, { passive: true });
    window.addEventListener("pageshow", rever);
    medir();
    return () => {
      window.removeEventListener("scroll", mover);
      window.removeEventListener("pageshow", rever);
      tamanho.disconnect();
      tema.disconnect();
      cancelar();
      limpar();
    };
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let frame = 0;
    const clear = () => {
      root.style.removeProperty("--app-visible-height");
      root.style.removeProperty("--app-visible-top");
      root.style.removeProperty("--app-keyboard-inset");
      delete root.dataset.keyboardOpen;
    };
    const update = () => {
      // Preserva a ampliação por pinça e a composição do computador.
      if (
        (window.innerWidth >= 1280 && !root.hasAttribute("data-ios")) ||
        Math.abs(viewport.scale - 1) > 0.01
      ) {
        clear();
        return;
      }
      const active = document.activeElement;
      const editing =
        active instanceof HTMLElement &&
        active.matches(
          'textarea:not([readonly]), input:not([readonly]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]), [contenteditable="true"]',
        );
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      root.style.setProperty("--app-visible-height", `${viewport.height}px`);
      root.style.setProperty("--app-visible-top", `${viewport.offsetTop}px`);
      root.style.setProperty("--app-keyboard-inset", `${inset}px`);
      root.dataset.keyboardOpen = String(editing && inset > 120);
      if (!editing) return;
      const scroller = active.closest<HTMLElement>(".dialog-scroll-area, .arena-workspace > main");
      if (!scroller) return;
      const field = active.getBoundingClientRect();
      const area = scroller.getBoundingClientRect();
      if (scroller.matches(".arena-workspace > main") && rolagemNaPagina(scroller)) {
        const topo =
          viewport.offsetTop +
          (parseFloat(getComputedStyle(root).getPropertyValue("--app-cabecalho")) || 0) +
          12;
        const fim = viewport.offsetTop + viewport.height - 12;
        if (field.bottom > fim) window.scrollBy(0, field.bottom - fim);
        else if (field.top < topo) window.scrollBy(0, field.top - topo);
        return;
      }
      const bottom = Math.min(area.bottom, viewport.offsetTop + viewport.height) - 12;
      const top = Math.max(area.top, viewport.offsetTop) + 12;
      if (field.bottom > bottom) scroller.scrollTop += field.bottom - bottom;
      else if (field.top < top) scroller.scrollTop -= top - field.top;
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      clear();
    };
  }, []);
  return null;
}
