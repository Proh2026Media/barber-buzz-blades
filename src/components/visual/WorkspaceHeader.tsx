import { useLayoutEffect, useRef, type ReactNode, type HTMLAttributes } from "react";

import { rolagemNaPagina } from "@/lib/rolagem";

/** Mantém uma única casca e o estado das seções ao redimensionar. */
export function WorkspaceFrame({ children, ...props }: HTMLAttributes<HTMLDivElement>) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const surface = frame.current;
    if (!surface) return;
    const pagina = rolagemNaPagina(surface);
    const raiz = document.documentElement;
    const ios = raiz.hasAttribute("data-ios");
    const celular = window.matchMedia("(max-width: 767.98px)");
    let main: HTMLElement | null = null;
    let header: HTMLElement | null = null;
    const acompanharRolagem = () => {
      const topo = pagina ? window.scrollY : (main?.scrollTop ?? 0);
      // Uma pequena faixa de tolerância evita piscar durante o rebote do iPhone.
      if (topo >= 8) surface.toggleAttribute("data-conteudo-sob-menu", true);
      else if (topo <= 1) surface.removeAttribute("data-conteudo-sob-menu");
    };
    const measure = () => {
      if (header && (ios || celular.matches)) {
        const margem = parseFloat(getComputedStyle(header).marginTop) || 0;
        const altura = `${header.offsetHeight + margem}px`;
        surface.style.setProperty("--altura-menu-mobile", altura);
        if (pagina) raiz.style.setProperty("--app-cabecalho", altura);
      } else {
        surface.style.removeProperty("--altura-menu-mobile");
        if (pagina) raiz.style.removeProperty("--app-cabecalho");
      }
      const nav = surface.querySelector<HTMLElement>(":scope > .app-mobile-nav");
      const position = nav && getComputedStyle(nav).position;
      const sobreposta = position === "fixed" || position === "absolute";
      if (nav && nav.offsetHeight > 0 && sobreposta) {
        surface.style.setProperty("--app-nav-height", `${nav.offsetHeight}px`);
        if (pagina)
          raiz.style.setProperty(
            "--app-rodape",
            `calc(${nav.offsetHeight}px + var(--app-safe-bottom) + 1.5rem)`,
          );
      } else {
        if (pagina) raiz.style.removeProperty("--app-rodape");
        surface.style.removeProperty("--app-nav-height");
      }
    };
    const observer = new ResizeObserver(measure);
    const watch = () => {
      observer.disconnect();
      main?.removeEventListener("scroll", acompanharRolagem);
      main = ios || celular.matches ? surface.querySelector(":scope > main") : null;
      header = ios || celular.matches ? surface.querySelector(":scope > header") : null;
      if (header) observer.observe(header, { box: "border-box" });
      if (!pagina) main?.addEventListener("scroll", acompanharRolagem, { passive: true });
      acompanharRolagem();
      const nav = surface.querySelector(":scope > .app-mobile-nav");
      if (nav) observer.observe(nav);
      measure();
    };
    const childrenObserver = new MutationObserver(watch);
    childrenObserver.observe(surface, { childList: true });
    if (pagina) window.addEventListener("scroll", acompanharRolagem, { passive: true });
    celular.addEventListener("change", watch);
    watch();
    return () => {
      if (pagina) {
        window.removeEventListener("scroll", acompanharRolagem);
        raiz.style.removeProperty("--app-cabecalho");
        raiz.style.removeProperty("--app-rodape");
      }
      celular.removeEventListener("change", watch);
      main?.removeEventListener("scroll", acompanharRolagem);
      observer.disconnect();
      childrenObserver.disconnect();
    };
  }, []);
  return (
    <div ref={frame} {...props}>
      {children}
    </div>
  );
}

/** A ação permanece junto ao título e aos controles da tarefa em todas as larguras. */
export function WorkspaceHeaderAction({ children }: { children: ReactNode }) {
  return children;
}

/** O título pertence ao conteúdo da tarefa; o cabeçalho global identifica a loja. */
export function WorkspaceHeading({ children }: { children: ReactNode }) {
  return children;
}
