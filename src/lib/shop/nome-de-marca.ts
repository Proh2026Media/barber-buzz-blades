export const FORMATOS_NOME = ["original", "upper", "initial", "lower"] as const;
export type FormatoNome = (typeof FORMATOS_NOME)[number];

export function formatoNomeSalvo(valor?: string | null): FormatoNome {
  return valor === "upper" || valor === "initial" || valor === "lower" ? valor : "original";
}

/** Formata somente o nome exibido. Uma mudança de fonte ou grafia preserva o texto editável. */
export function nomeDaMarca(nome: string, formato?: string | null): string {
  switch (formato) {
    case "upper":
      return nome.toLocaleUpperCase("pt-BR");
    case "lower":
      return nome.toLocaleLowerCase("pt-BR");
    case "initial":
      return nome
        .toLocaleLowerCase("pt-BR")
        .replace(/\p{L}/u, (inicial) => inicial.toLocaleUpperCase("pt-BR"));
    default:
      return nome;
  }
}
