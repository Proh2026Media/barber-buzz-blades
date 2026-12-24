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
      ("standalone" in navigator && navigator.standalone === true) ||
      window.matchMedia?.("(display-mode: standalone)").matches === true
    );
  } catch {
    return false;
  }
}

// Só um perfil validado pela rota pública pode definir a abertura do app instalado.
// A rota pode ser recalculada quando a identidade da loja chega depois do perfil.
export function profissionalDoManifesto(
  rotas: ReadonlyArray<{ routeId: string; context?: unknown }>,
) {
  const rota = rotas.find((r) => r.routeId === "/$barberSlug");
  const contexto = rota?.context as { perfil?: { profissional?: { slug?: string } } } | undefined;
  return contexto?.perfil?.profissional?.slug;
}

/** Executada no início do documento, antes do roteador, inclusive para ícones já instalados. */
export function prepararEntradaInstalada(
  dominioDaPlataforma: string,
  chaveRetornoGoogle: string,
  dominioDoDocumento?: string,
) {
  const { pathname, hostname, search, hash } = window.location;
  const raiz = document.documentElement;
  const instalada = raiz.getAttribute("data-instalado") === "sim";
  const plataforma = [dominioDaPlataforma, "localhost", "127.0.0.1"].includes(hostname);

  if (!plataforma) raiz.setAttribute("data-dominio-loja", "");

  // O proxy pode servir o HTML do domínio principal no primeiro acesso da loja.
  // Não mostre a vitrine nem o logotipo de outro domínio durante a hidratação.
  if (dominioDoDocumento && hostname !== dominioDoDocumento) {
    if (pathname === "/") raiz.setAttribute("data-resolver-entrada", "");
    raiz.setAttribute("data-corrigir-dominio", "");
  }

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
