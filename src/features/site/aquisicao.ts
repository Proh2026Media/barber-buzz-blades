import { deviceForWidth } from "../../lib/device.ts";

// Nunca enviar a URL, o referenciador, o texto das UTMs ou um identificador do aparelho.
export const canais = ["instagram", "google", "indicacao", "qr", "whatsapp"] as const;
export type Canal = (typeof canais)[number];
export const campanhas = ["a", "b", "c", "d"] as const;
export type Campanha = (typeof campanhas)[number];

export function origemVitrine(busca: string) {
  const params = new URLSearchParams(busca);
  const canal = canais.find((c) => c === params.get("via")) ?? "sem_marcacao";
  const campanha =
    canal === "sem_marcacao" ? undefined : campanhas.find((c) => c === params.get("campanha"));
  return { canal, campanha: campanha ?? "geral" };
}
export function entradaVitrine() {
  const { canal, campanha } = origemVitrine(window.location.search);
  return ["vitrine", canal, campanha, deviceForWidth(window.innerWidth)].join("/");
}
export function linkVitrine(base: string, canal: Canal, campanha: Campanha) {
  const site = new URL(base);
  return site.origin + "/?via=" + canal + "&campanha=" + campanha;
}

export function faixaDeHora(hora: string) {
  const h = Number(hora.slice(0, 2));
  return h < 12 ? "manha" : h < 18 ? "tarde" : "noite";
}

export function custoPorPrimeira(gasto: string, primeiras: number) {
  if (primeiras <= 0 || !/^\d{1,9}([,.]\d{1,2})?$/.test(gasto.trim())) return null;
  return Number(gasto.trim().replace(",", ".")) / primeiras;
}
