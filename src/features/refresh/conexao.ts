// O modo offline do navegador é uma pista. O servidor da rede local pode
// continuar respondendo sem internet. Não repita login, consultas nem gravações.
export async function confirmarRede(signal: AbortSignal, consultar = fetch) {
  try {
    const resposta = await consultar("/favicon.svg", {
      method: "HEAD",
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal,
    });
    return !signal.aborted && resposta.ok;
  } catch {
    return false;
  }
}
