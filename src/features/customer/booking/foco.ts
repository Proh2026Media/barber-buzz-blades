export function focarNaAgenda(
  elemento: HTMLElement,
  bloco: ScrollLogicalPosition,
  destino = elemento,
) {
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  elemento.focus({ preventScroll: true });
  destino.scrollIntoView({ block: bloco, behavior: reduzir ? "auto" : "smooth" });
}

export function focarAgendaNaPagina() {
  window.requestAnimationFrame(() => {
    const titulo = document.getElementById("agenda-na-pagina-titulo");
    if (titulo) focarNaAgenda(titulo, "start");
  });
}
