import { useEffect } from "react";

export function enderecoDoIcone(dominio?: string, logo?: string | null, tamanho: 32 | 180 = 32) {
  if (tamanho === 32 && logo === "/favicon.svg") return logo;
  const busca = new URLSearchParams({ tamanho: String(tamanho) });
  if (dominio) busca.set("dominio", dominio);
  const versao = logo?.match(/[?&]v=(\d+)/)?.[1];
  if (versao) busca.set("v", versao);
  return "/identidade/icone?" + busca;
}

let pedidoAtual: { link: HTMLLinkElement; src: string } | null = null;

function definirIcone(link: HTMLLinkElement, href: string, tipo?: string) {
  if (link.getAttribute("href") !== href) link.setAttribute("href", href);
  if (tipo) {
    if (link.type !== tipo) link.type = tipo;
  } else if (link.hasAttribute("type")) link.removeAttribute("type");
}

/** A aba usa o enquadramento da instalação. Uma prévia em edição pertence somente a este documento. */
export function applyShopFavicon(logoUrl: string | null | undefined) {
  if (typeof document === "undefined") return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  const logo = logoUrl?.trim() ?? "";
  const previa = logo.startsWith("blob:") || logo.startsWith("data:image/");
  const padrao = link.dataset.iconeLoja ?? enderecoDoIcone(window.location.hostname);
  const src = previa
    ? logo
    : /[?&]v=\d+/.test(logo)
      ? enderecoDoIcone(window.location.hostname, logo)
      : padrao;
  if (pedidoAtual?.link === link && pedidoAtual.src === src) return;
  const pedido = { link, src };
  pedidoAtual = pedido;
  const selo = link.dataset.seloLoja;
  if (!previa && !selo) {
    definirIcone(link, src);
    return;
  }
  const imagem = new Image();
  imagem.onload = () => {
    if (pedidoAtual !== pedido || !imagem.naturalWidth || !imagem.naturalHeight) return;
    if (!previa) {
      definirIcone(pedido.link, src);
      return;
    }
    const tela = document.createElement("canvas");
    tela.width = tela.height = 32;
    const ctx = tela.getContext("2d");
    if (!ctx) return;
    const escala = 22 / Math.max(imagem.naturalWidth, imagem.naturalHeight);
    const largura = escala * imagem.naturalWidth,
      altura = escala * imagem.naturalHeight;
    ctx.drawImage(imagem, (32 - largura) / 2, (32 - altura) / 2, largura, altura);
    definirIcone(pedido.link, tela.toDataURL(), "image/png");
  };
  imagem.onerror = () => {
    if (pedidoAtual !== pedido) return;
    if (selo) definirIcone(pedido.link, selo, "image/svg+xml");
    pedidoAtual = null;
  };
  imagem.src = src;
}

export function useShopFavicon(logoUrl: string | null | undefined) {
  useEffect(() => {
    applyShopFavicon(logoUrl);
    const aoReconectar = () => {
      if (!pedidoAtual) applyShopFavicon(logoUrl);
    };
    window.addEventListener("online", aoReconectar);
    return () => {
      window.removeEventListener("online", aoReconectar);
      applyShopFavicon(null);
    };
  }, [logoUrl]);
}
