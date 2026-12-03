import { useEffect, useRef, useState, type ReactNode } from "react";
import { CalendarCheck, ChevronDown } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { SeloBarbearia, type TemaDoSelo } from "@/components/SeloBarbearia";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

type PainelContato = "horarios" | "endereco";
export type ControleContatosVitrine = {
  aberto: PainelContato | null;
  alternar: (alvo: PainelContato) => void;
};
export type ControleHojeVitrine = {
  aberto: boolean;
  somenteAcao: boolean;
  alternar: () => void;
};

const TEMPO_ABERTO_MS = 30_000;

export function TituloHojeVitrine({
  id,
  titulo,
  hoje,
}: {
  id: string;
  titulo: string;
  hoje: ControleHojeVitrine;
}) {
  return (
    <h2 id={id} className="shop-hero-hoje-titulo" inert={hoje.somenteAcao}>
      <button
        type="button"
        aria-controls={id + "-detalhes"}
        aria-expanded={hoje.aberto}
        onClick={hoje.alternar}
        className="shop-hero-hoje-botao shop-hero-focus inline-flex min-h-11 items-center gap-1.5 rounded-[var(--control-radius)] text-xs font-bold uppercase tracking-wide text-muted-foreground"
      >
        <CalendarCheck className="public-accent size-4 shrink-0" aria-hidden />
        {titulo}
        <ChevronDown
          className={cn("shop-hero-seta size-3.5 shrink-0", hoje.aberto && "rotate-180")}
          aria-hidden
        />
      </button>
    </h2>
  );
}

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
  children: (contatos: ControleContatosVitrine) => ReactNode;
  painel: (hoje: ControleHojeVitrine) => ReactNode;
  foto?: string | null;
  topBar?: ReactNode;
  mostrarControles?: boolean;
  amplo?: boolean;
}) {
  const elemento = useRef<HTMLElement>(null);
  const [contato, setContato] = useState<PainelContato | null>(null);
  const [hojeAberto, setHojeAberto] = useState(true);

  useEffect(() => {
    if (contato === null && !hojeAberto) return;
    const timer = window.setTimeout(() => {
      const cabecalho = elemento.current;
      if (contato) {
        const painel = cabecalho?.querySelector(`[data-painel-contato="${contato}"]`);
        if (painel?.contains(document.activeElement)) {
          cabecalho
            ?.querySelector<HTMLElement>(`[data-abre-contato="${contato}"]`)
            ?.focus({ preventScroll: true });
        }
        setContato(null);
      } else {
        if (cabecalho?.querySelector(".shop-hero-hoje-detalhe:focus-within")) {
          cabecalho
            .querySelector<HTMLElement>(".shop-hero-hoje-botao")
            ?.focus({ preventScroll: true });
        }
        setHojeAberto(false);
      }
    }, TEMPO_ABERTO_MS);
    return () => window.clearTimeout(timer);
  }, [contato, hojeAberto]);

  return (
    <header ref={elemento} className={cn("shop-hero", amplo && "shop-hero-amplo")}>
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
              <LanguageSwitcher
                showCode
                fecharDepoisMs={TEMPO_ABERTO_MS}
                buttonClassName="app-icon-button hero-icon-button"
              />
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
        <div className="shop-hero-paineis min-w-0">
          {children({
            aberto: contato,
            alternar: (alvo) => setContato((anterior) => (anterior === alvo ? null : alvo)),
          })}
          <div
            className="shop-hero-agenda min-w-0"
            data-hoje={contato ? "acao" : hojeAberto ? "aberto" : "recolhido"}
          >
            {painel({
              aberto: !contato && hojeAberto,
              somenteAcao: contato !== null,
              alternar: () => setHojeAberto((anterior) => !anterior),
            })}
          </div>
        </div>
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
