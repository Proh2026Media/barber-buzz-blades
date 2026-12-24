export function focarNaAgenda(elemento: HTMLElement, bloco: ScrollLogicalPosition) {
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  elemento.focus({ preventScroll: true });
  elemento.scrollIntoView({ block: bloco, behavior: reduzir ? "auto" : "smooth" });
}

export function focarAgendaNaPagina(rolar: boolean) {
  window.requestAnimationFrame(() => {
    const titulo = document.getElementById("agenda-na-pagina-titulo");
    if (rolar && titulo) focarNaAgenda(titulo, "start");
    else titulo?.focus({ preventScroll: true });
  });
}

/** Mesma transição nas duas agendas. O foco só acompanha quem usava o teclado. */
export function orientar(id: "va-equipe" | "va-servicos" | "va-dia" | "va-horas" | "va-resumo") {
  requestAnimationFrame(() => {
    const bloco =
      document.getElementById(id) ??
      (id === "va-equipe"
        ? document.querySelector<HTMLElement>('.va[data-modelo="integrado"] .site-publico #equipe')
        : null);
    if (!bloco) return;
    if (document.activeElement?.matches(":focus-visible")) {
      bloco.setAttribute("tabindex", "-1");
      bloco.focus({ preventScroll: true });
    }
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    bloco.scrollIntoView({
      block: bloco.clientHeight > innerHeight ? "start" : "center",
      behavior: reduzir ? "instant" : "smooth",
    });
    bloco.setAttribute("data-realce", "");
    window.setTimeout(() => bloco.removeAttribute("data-realce"), 1200);
  });
}
