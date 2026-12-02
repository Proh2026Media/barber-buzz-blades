import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { SeloBarbearia, type TemaDoSelo } from "@/components/SeloBarbearia";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

export function CabecalhoVitrine({
  identidade,
  apresentacao,
  children,
  painel,
  foto,
  topBar,
  mostrarControles = true,
  amplo = true,
}: {
  identidade: ReactNode;
  apresentacao: ReactNode;
  children: ReactNode;
  painel: ReactNode;
  foto?: string | null;
  topBar?: ReactNode;
  mostrarControles?: boolean;
  amplo?: boolean;
}) {
  return (
    <header className={cn("shop-hero", amplo && "shop-hero-amplo")}>
      {!foto && <span className="shop-hero-quarter" aria-hidden />}
      <span className="shop-hero-ring" aria-hidden />
      {topBar}
      <div
        className={cn(
          "shop-hero-body mx-auto grid max-w-3xl items-start gap-3 px-4 pb-5 pt-4",
          foto && "shop-hero-body-com-capa",
          amplo && "tablet:gap-x-6 tablet:pb-6 lg:max-w-6xl",
        )}
      >
        <div className="shop-hero-topo flex min-w-0 items-center justify-between gap-3">
          {identidade}
          {mostrarControles && (
            <div className="flex shrink-0 items-center gap-2">
              <LanguageSwitcher showCode buttonClassName="app-icon-button hero-icon-button" />
              <ThemeToggle buttonClassName="app-icon-button hero-icon-button" />
            </div>
          )}
        </div>
        <div className="shop-hero-apresentacao min-w-0">{apresentacao}</div>
        {foto && (
          <figure className="shop-hero-capa" aria-hidden>
            <img src={foto} alt="" decoding="async" />
          </figure>
        )}
        <div className="shop-hero-contatos min-w-0">{children}</div>
        <div className="shop-hero-agenda min-w-0">{painel}</div>
      </div>
    </header>
  );
}

export function MarcaDaVitrine({
  lojaId,
  nome,
  logo,
  fundo,
  tema,
  voltar,
}: {
  lojaId: string;
  nome: string;
  logo?: string | null;
  fundo?: string | null;
  tema: TemaDoSelo;
  voltar?: string;
}) {
  const classe = "marca-da-barbearia marca-vitrine";
  const imagem = (
    <span
      className="quadro-logo-loja shop-hero-logo size-12 rounded-[var(--control-radius)]"
      style={{ backgroundColor: fundo ?? undefined }}
    >
      {logo ? (
        <img src={enderecoPublicoDaLogo(logo)} alt="" />
      ) : (
        <SeloBarbearia lojaId={lojaId} tema={tema} nome={nome} tamanho={48} />
      )}
    </span>
  );
  return voltar ? (
    <Link
      to="/"
      aria-label={voltar}
      className={cn(classe, "shop-hero-focus rounded-[var(--control-radius)]")}
    >
      {imagem}
      <span className="nome-da-barbearia shop-hero-title">{nome}</span>
    </Link>
  ) : (
    <div className={classe}>
      {imagem}
      <h1 className="nome-da-barbearia shop-hero-title">{nome}</h1>
    </div>
  );
}
