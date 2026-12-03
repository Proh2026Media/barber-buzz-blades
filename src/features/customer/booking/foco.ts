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
