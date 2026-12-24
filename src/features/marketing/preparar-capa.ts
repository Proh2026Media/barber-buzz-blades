// Só a primeira dobra desta vitrine. Os demais slides, a equipe e o endereço
// podem continuar com carregamento sob demanda.
const fotosDaCapa =
  ":is(.va-cabeca, .site-publico header, .site-publico .capa, .lp-capa, .ex-fachada) img";

function naTela(foto: HTMLImageElement) {
  const janela = foto.ownerDocument.defaultView;
  if (!janela) return false;
  const { top, bottom, left, right, width, height } = foto.getBoundingClientRect();
  if (
    !width ||
    !height ||
    top >= janela.innerHeight ||
    left >= janela.innerWidth ||
    bottom <= 0 ||
    right <= 0
  )
    return false;
  // No desktop os outros destaques também ficam visíveis ao lado da foto ativa.
  const cena = foto.closest(".cena");
  return !cena || janela.getComputedStyle(cena).opacity !== "0";
}

/** Usa as imagens reais da página, inclusive as que vieram do cache do Safari.
 * Uma falha, uma conexão lenta ou a saída da página não podem prender a abertura. */
export function prepararCapa(raiz: HTMLElement, mostrar: () => void, limite = 1500) {
  const fotos = Array.from(raiz.querySelectorAll<HTMLImageElement>(fotosDaCapa)).filter(naTela);
  let encerrada = false;
  function terminar() {
    if (encerrada) return;
    encerrada = true;
    clearTimeout(prazo);
    mostrar();
  }
  const prazo = setTimeout(terminar, limite);
  const tarefas = fotos.map(async (foto) => {
    if (foto.loading === "lazy") foto.loading = "eager";
    if (foto.closest(".cena.ativa")) foto.fetchPriority = "high";
    await foto.decode();
  });
  void Promise.allSettled(tarefas).then(terminar);
  return () => {
    encerrada = true;
    clearTimeout(prazo);
  };
}
