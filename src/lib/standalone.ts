/**
 * iPhone ou iPad (o iPad se apresenta como Mac, mas tem toque). No app instalado desses aparelhos,
 * endereços de fora (Google) abrem numa janela por cima do app, sem o armazenamento dele; no
 * computador e no Android a volta cai no próprio app ou numa aba que divide o armazenamento.
 */
export function isAppleTouchDevice() {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/** O app foi aberto pelo ícone instalado (PWA), e não por uma aba do navegador. */
export function isStandalone() {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && Boolean((navigator as { standalone?: boolean }).standalone))
    );
  } catch {
    return false;
  }
}

/** Executada no início do documento, antes do roteador, inclusive para ícones já instalados. */
export function prepararEntradaInstalada(dominioDaPlataforma: string, chaveRetornoGoogle: string) {
  const { pathname, hostname, search, hash } = window.location;
  const raiz = document.documentElement;
  const instalada = raiz.getAttribute("data-instalado") === "sim";
  const plataforma = [dominioDaPlataforma, "localhost", "127.0.0.1"].includes(hostname);

  // O iOS pode conservar o antigo endereço inicial /app. Uma navegação interna, um aviso
  // ou uma reserva têm destino próprio mesmo quando abrem o app em uma janela nova.
  if (
    instalada &&
    !plataforma &&
    pathname === "/app" &&
    !search &&
    !hash &&
    document.readyState === "loading" &&
    !document.referrer
  ) {
    const [entrada] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (!entrada || entrada.type === "navigate") window.location.replace("/");
    return;
  }

  if (
    pathname === "/" &&
    ((plataforma && (instalada || localStorage.getItem("sb-supabasebeauty-auth-token"))) ||
      (instalada && localStorage.getItem(chaveRetornoGoogle)))
  )
    raiz.setAttribute("data-resolver-entrada", "");
}
