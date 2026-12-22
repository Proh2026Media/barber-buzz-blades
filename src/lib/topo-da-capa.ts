/** Quando o texto chega aos botões, o conjunto se recolhe antes de encobri-lo.
 * Em capas curtas o efeito usa só o espaço disponível. */
export function visibilidadeDoTopo(rolagem: number, espaco: number) {
  if (rolagem <= 0) return 1;
  const distancia = Math.max(1, Math.min(40, espaco + rolagem));
  return Math.max(0, Math.min(1, espaco / distancia));
}

/** A posição é nativa (sticky). Mede só a distância até o próximo conteúdo.
 * O retorno do ref desfaz a observação quando a tela ou o modelo muda. */
export function acompanharCapa(barra: HTMLElement | null) {
  if (
    !barra ||
    !document.documentElement.hasAttribute("data-ios") ||
    !barra.closest(".vitrine-livre, main.acesso")
  )
    return;
  const capa = barra.parentElement;
  if (!capa) return;
  let anterior = 1;
  const medir = () => {
    const y = Math.max(0, window.scrollY);
    let opacidade = 1;
    if (y > 0) {
      // A Galeria pode mudar a foto ativa sem navegar para outra página.
      const proximo = capa.querySelector(
        ".lp-texto, .cena.ativa .detalhes, .capa-texto .va-horas, .capa-texto h1, .ex-inicio .ex-corpo, .acesso-topo",
      );
      const limite = proximo?.getBoundingClientRect().top ?? capa.getBoundingClientRect().bottom;
      opacidade = visibilidadeDoTopo(y, limite - barra.getBoundingClientRect().bottom - 12);
    }
    barra.toggleAttribute("data-sobre-foto", y > 40);
    if (anterior === opacidade) return;
    anterior = opacidade;
    barra.style.opacity = opacidade < 1 ? String(opacidade) : "";
    barra.style.visibility = opacidade === 0 ? "hidden" : "";
  };
  const tamanho = new ResizeObserver(medir);
  tamanho.observe(capa);
  tamanho.observe(barra);
  window.addEventListener("scroll", medir, { passive: true });
  window.addEventListener("pageshow", medir);
  return () => {
    tamanho.disconnect();
    window.removeEventListener("scroll", medir);
    window.removeEventListener("pageshow", medir);
    barra.removeAttribute("data-sobre-foto");
    barra.style.removeProperty("opacity");
    barra.style.removeProperty("visibility");
  };
}
