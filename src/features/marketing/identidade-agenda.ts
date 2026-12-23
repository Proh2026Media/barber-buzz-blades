import type { Formato } from "../site/modelo";

/** A assinatura gráfica aprovada é exclusiva da agenda. No site, o nome usa a fonte da loja. */
export function assinaturaDaAgenda(
  loja: string,
  logo: string | null,
  nome: string,
  formato: Formato,
) {
  return formato === "agenda" &&
    loja === "externabarbearia" &&
    nome.trim().toLowerCase() === "externa barbearia" &&
    logo?.includes("/a5c2b03b-1e30-4446-b013-8cb8a9d8c447/logo?v=1791047183369")
    ? "/images/agenda-externa/marca.png"
    : null;
}
