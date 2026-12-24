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

/** Coordenada do título dentro da área útil. Em listas grandes, a primeira opção
 * precisa continuar à vista. Se couber, mantenha a escolha do profissional acima. */
export function topoDaEtapa(inicio: number, fim: number, altura: number, antes = 0) {
  const sobra = Math.max(0, fim - inicio - altura);
  const contexto = Math.min(sobra, Math.max(0, antes));
  return inicio + (sobra + contexto) / 2;
}

let orientacao: AbortController | undefined;

function enquadrarNoCelular(bloco: HTMLElement, controle: AbortController, reduzir: boolean) {
  const { signal } = controle;
  const tela = window.visualViewport;
  const principal = bloco.closest<HTMLElement>(".arena-workspace > main");
  const painel =
    principal && /auto|scroll/.test(getComputedStyle(principal).overflowY) ? principal : null;
  const cabecalho = principal?.parentElement?.querySelector(":scope > header");
  const menu = principal?.parentElement?.querySelector(":scope > .app-mobile-nav");
  const resumo =
    bloco.id === "va-servicos"
      ? bloco.closest(".painel")?.querySelector(".escolha-equipe")
      : bloco.id === "va-dia" || bloco.id === "va-horas"
        ? bloco.closest(".painel")?.querySelector("#proximo")
        : null;
  // As vagas fazem parte do mesmo cartão da data e chegam depois da consulta.
  // Escolher o serviço deve enquadrar somente o calendário, seja qual for o total de vagas.
  const horarios = bloco.id === "va-dia" ? bloco.querySelector("#va-horas") : null;
  const esperandoVagas = () =>
    bloco.id === "va-horas" && !!bloco.querySelector('[aria-busy="true"]');
  // Dê à consulta rápida uma chance de terminar antes de iniciar a rolagem.
  // Assim a tela não desce para "Buscando" e volta para o calendário sem vagas.
  const espera = esperandoVagas() ? performance.now() + 420 : 0;
  let destino: number | undefined;

  function alinhar() {
    if (signal.aborted || !bloco.isConnected) return;
    const restante = espera - performance.now();
    if (restante > 0 && esperandoVagas()) {
      clearTimeout(ajuste);
      ajuste = window.setTimeout(alinhar, Math.ceil(restante));
      return;
    }
    const raiz = getComputedStyle(document.documentElement);
    const topo = tela?.offsetTop ?? 0;
    const base = topo + (tela?.height ?? window.innerHeight);
    const limites = painel?.getBoundingClientRect();
    const barra = menu?.getBoundingClientRect();
    const inicio =
      Math.max(
        topo + (parseFloat(raiz.getPropertyValue("--app-safe-top")) || 0),
        limites?.top ?? topo,
        cabecalho?.getBoundingClientRect().bottom ?? topo,
      ) + 16;
    const fim =
      Math.min(
        base - (parseFloat(raiz.getPropertyValue("--app-safe-bottom")) || 0),
        limites?.bottom ?? base,
        barra?.height ? barra.top : base,
      ) - 16;
    const caixa = bloco.getBoundingClientRect();
    // Oriente pela lista que virá, sem centralizar apenas a pequena mensagem de carregamento.
    const altura = esperandoVagas()
      ? Math.max(caixa.height, (fim - inicio) * 0.6)
      : (horarios?.getBoundingClientRect().top ?? caixa.bottom) - caixa.top;
    // Sem vagas, deixe à vista as datas e a alternativa de escolher outro dia.
    // Com vagas, a lista de horários permanece no centro da tela.
    const escolha =
      bloco.id !== "va-horas" || resumo?.hasAttribute("data-sem-vagas")
        ? resumo?.getBoundingClientRect()
        : undefined;
    const antes = escolha?.height && escolha.bottom <= caixa.top ? caixa.top - escolha.top : 0;
    const atual = painel?.scrollTop ?? window.scrollY;
    const alvo = Math.max(0, atual + caixa.top - topoDaEtapa(inicio, fim, altura, antes));
    if (destino !== undefined && Math.abs(destino - alvo) < 3) return;
    destino = alvo;
    (painel ?? window).scrollTo({ top: alvo, behavior: reduzir ? "instant" : "smooth" });
  }

  // O Safari recolhe suas barras durante a rolagem. Recalcule se a geometria
  // mudar, sem reiniciar a animação a cada quadro nem disputar o gesto do cliente.
  let ajuste = 0;
  const medir = () => {
    clearTimeout(ajuste);
    ajuste = window.setTimeout(alinhar, 70);
  };
  const observar = new ResizeObserver(medir);
  observar.observe(bloco);
  if (painel) observar.observe(painel);
  if (resumo) observar.observe(resumo);
  // No iOS, a mensagem de espera e o resultado vazio podem ter a mesma altura.
  const consulta = bloco.id === "va-horas" && resumo ? new MutationObserver(medir) : null;
  if (resumo) consulta?.observe(resumo, { attributeFilter: ["aria-busy", "data-sem-vagas"] });
  tela?.addEventListener("resize", medir, { signal });
  window.addEventListener("resize", medir, { signal });
  const parar = () => controle.abort();
  for (const evento of ["pointerdown", "touchstart", "wheel", "keydown", "pagehide"]) {
    window.addEventListener(evento, parar, { signal, capture: true, passive: true });
  }
  // Uma consulta lenta ainda pode alterar a lista. Qualquer gesto encerra a observação.
  const prazo = window.setTimeout(parar, esperandoVagas() ? 5000 : 1600);
  signal.addEventListener(
    "abort",
    () => {
      observar.disconnect();
      consulta?.disconnect();
      clearTimeout(ajuste);
      clearTimeout(prazo);
    },
    { once: true },
  );
  alinhar();
}

/** Mesma transição nas duas agendas. O foco só acompanha quem usava o teclado. */
export function orientar(id: "va-equipe" | "va-servicos" | "va-dia" | "va-horas" | "va-resumo") {
  orientacao?.abort();
  const controle = new AbortController();
  orientacao = controle;
  requestAnimationFrame(() => {
    if (controle.signal.aborted) return;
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
    // No modelo Scrooll o navegador também precisa mover a faixa interna entre cenas.
    if (matchMedia("(max-width: 767.98px)").matches && !bloco.closest(".ex-pista")) {
      enquadrarNoCelular(bloco, controle, reduzir);
    } else {
      bloco.scrollIntoView({
        block: bloco.clientHeight > innerHeight ? "start" : "center",
        behavior: reduzir ? "instant" : "smooth",
      });
    }
    bloco.setAttribute("data-realce", "");
    window.setTimeout(() => bloco.removeAttribute("data-realce"), 1200);
  });
}
