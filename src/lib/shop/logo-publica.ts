const origemAntiga = "https://supabasebeauty.contheiner.digital";
const caminhoDasLogos = "/storage/v1/object/public/barbershop-logos/";
const caminhoDosServicos = "/storage/v1/object/public/barbershop-services/";

/** Preserva a chave da imagem e sua versão quando o cadastro usa o domínio anterior do mesmo Storage. */
export function enderecoPublicoDaLogo(
  endereco: string,
  apiPublica = import.meta.env?.VITE_SUPABASE_URL,
): string {
  return imagemPublica(endereco, caminhoDasLogos, apiPublica);
}

export function enderecoDaFotoDeServico(
  endereco: string,
  apiPublica = import.meta.env?.VITE_SUPABASE_URL,
): string {
  return imagemPublica(endereco, caminhoDosServicos, apiPublica);
}

function imagemPublica(endereco: string, caminho: string, apiPublica?: string): string {
  if (!apiPublica || !endereco.startsWith(origemAntiga + caminho)) return endereco;
  try {
    const atual = new URL(apiPublica);
    const imagem = new URL(endereco);
    if (
      atual.protocol === "https:" &&
      !atual.username &&
      !atual.password &&
      imagem.pathname.startsWith(caminho)
    ) {
      imagem.host = atual.host;
      return imagem.href;
    }
  } catch {
    // Configuração indisponível: conserva o endereço cadastrado.
  }
  return endereco;
}
