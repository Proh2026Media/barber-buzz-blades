/** No Safari a janela rola sob as barras do navegador. O ícone instalado e a
 * demonstração têm rolagem própria. */
export function rolagemNaPagina(main: HTMLElement) {
  return (
    document.documentElement.matches("[data-ios]:not([data-instalado])") &&
    !main.closest(".demo-content")
  );
}
export function voltarAoTopo(main: HTMLElement | null) {
  if (main) (rolagemNaPagina(main) ? window : main).scrollTo({ top: 0 });
}
