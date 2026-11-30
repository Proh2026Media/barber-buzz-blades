import { enderecoPublicoDaLogo } from "./logo-publica";
import { dataUri, gerarSelo } from "../marca/selo.mjs";
import { tipoDeSelo } from "../marca/parceria";
import { coresDoSelo } from "./branding";

export type MarcaDaPagina = { logo: string | null; selo: string | null };

export type MarcaPublica = {
  dominio: string;
  lojaId: string;
  logo: string | null;
  primaria: string | null;
  destaque: string | null;
};

export function urlDaLogo(valor: unknown, apiPublica?: string) {
  if (typeof valor !== "string") return null;
  try {
    const url = new URL(enderecoPublicoDaLogo(valor, apiPublica));
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function seloDeInstalacao(
  nome: string,
  lojaId: string,
  primaria: string | null,
  destaque: string | null,
  tamanho: number,
) {
  const cores = coresDoSelo(lojaId, primaria, destaque);
  const svg = gerarSelo({
    nome,
    cores,
    tamanho,
    formato: "quadrado",
    tipo: tipoDeSelo(lojaId),
    simples: tamanho < 56,
  });
  return { svg, fundo: cores.fundo };
}

export function marcaDaPagina(
  dominio: string,
  nome: string,
  marca?: MarcaPublica,
): MarcaDaPagina | null {
  if (!marca || marca.dominio !== dominio || typeof marca.lojaId !== "string" || !marca.lojaId)
    return null;
  const selo = seloDeInstalacao(nome, marca.lojaId, marca.primaria, marca.destaque, 32);
  return { logo: urlDaLogo(marca.logo)?.href ?? null, selo: dataUri(selo.svg) };
}
