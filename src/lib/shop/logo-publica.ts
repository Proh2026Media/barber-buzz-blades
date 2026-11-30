const origemAntiga = "https://supabasebeauty.contheiner.digital";
const caminhoDasLogos = "/storage/v1/object/public/barbershop-logos/";

/** Preserva a chave da imagem e sua versão quando o cadastro usa o domínio anterior do mesmo Storage. */
export function enderecoPublicoDaLogo(
  endereco: string,
  apiPublica = import.meta.env?.VITE_SUPABASE_URL,
): string {
  if (!apiPublica || !endereco.startsWith(origemAntiga + caminhoDasLogos)) return endereco;
  try {
    const atual = new URL(apiPublica);
    const logo = new URL(endereco);
    if (
      atual.protocol === "https:" &&
      !atual.username &&
      !atual.password &&
      logo.pathname.startsWith(caminhoDasLogos)
    ) {
      logo.host = atual.host;
      return logo.href;
    }
  } catch {
    // Configuração indisponível: conserva o endereço cadastrado.
  }
  return endereco;
}
