/** O WebKit pode manter uma importação que falhou durante a atualização da vitrine. */
export async function recuperarModulosDaVitrine(erro: unknown, dominioDaPlataforma: string) {
  if (typeof window === "undefined" || navigator.onLine === false) return;
  const { location } = window;
  if (
    location.pathname !== "/" ||
    [dominioDaPlataforma, "localhost", "127.0.0.1"].includes(location.hostname)
  )
    return;

  const mensagem =
    erro instanceof Error ? erro.message + " " + String(erro.cause ?? "") : String(erro);
  if (
    !/importing a module script failed|failed to fetch dynamically imported module|error loading dynamically imported module|loading chunk .+ failed/i.test(
      mensagem,
    )
  )
    return;

  const endereco = location.href;
  const modulos = [...document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')]
    .map((link) => new URL(link.href, endereco))
    .filter(
      (url) =>
        url.origin === location.origin &&
        url.pathname.startsWith("/assets/") &&
        url.pathname.endsWith(".js"),
    );
  if (!modulos.length) return;

  // O roteador já tentou recarregar. Uma nova renderização do erro usa a mesma tentativa.
  // O prazo cobre também o documento recarregado e impede um ciclo se a rede cair.
  const chave = "aurset:recuperacao-vitrine";
  try {
    const ultima = Number(sessionStorage.getItem(chave));
    if (Date.now() - ultima < 5 * 60_000) return;
    sessionStorage.setItem(chave, String(Date.now()));
    const sinal = AbortSignal.timeout(12_000);
    async function conferir(url: URL) {
      const resposta = await fetch(url, { mode: "same-origin", cache: "reload", signal: sinal });
      if (
        !resposta.ok ||
        !/javascript|ecmascript/i.test(resposta.headers.get("content-type") ?? "")
      )
        return false;
      await resposta.arrayBuffer();
      return true;
    }
    for (let i = 0; i < modulos.length; i += 3) {
      const validos = await Promise.all(modulos.slice(i, i + 3).map(conferir));
      if (validos.includes(false)) return;
    }
    if (location.href === endereco) location.reload();
  } catch {
    // O botão de tentar novamente continua disponível se o aparelho estiver sem acesso.
  }
}
