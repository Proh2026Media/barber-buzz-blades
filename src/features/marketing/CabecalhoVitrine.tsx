import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CalendarCheck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { SeloBarbearia, type TemaDoSelo } from "@/components/SeloBarbearia";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

type PainelContato = "horarios" | "endereco";
export type ControleContatosVitrine = {
  aberto: PainelContato | null;
  selecionado: PainelContato | null;
  substituindo: boolean;
  alternar: (alvo: PainelContato) => void;
};
export type ControleHojeVitrine = {
  aberto: boolean;
  somenteAcao: boolean;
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
    <h2
      id={id}
      className="shop-hero-hoje-titulo flex min-h-11 items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground"
      inert={hoje.somenteAcao}
    >
      <CalendarCheck className="public-accent size-4 shrink-0" aria-hidden />
      {titulo}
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
  apresentacao?: ReactNode;
  children: (contatos: ControleContatosVitrine) => ReactNode;
  painel: (hoje: ControleHojeVitrine) => ReactNode;
  foto?: string | null;
  topBar?: ReactNode;
  mostrarControles?: boolean;
  amplo?: boolean;
}) {
  const elemento = useRef<HTMLElement>(null);
  const [contato, setContato] = useState<{
    aberto: boolean;
    selecionado: PainelContato | null;
    substituindo: boolean;
  }>({ aberto: false, selecionado: null, substituindo: false });
  const contatoAberto = contato.aberto ? contato.selecionado : null;
  const mostrarHoje = contatoAberto === null;

  useLayoutEffect(() => {
    const paineis = elemento.current?.querySelector<HTMLElement>(".shop-hero-paineis");
    const janela = paineis?.ownerDocument.defaultView;
    if (!paineis || !janela?.ResizeObserver) return;
    const celular = janela.matchMedia("(width < 768px)");
    const partes = [
      ["--corpo-hoje", ".shop-hero-hoje-corpo"],
      ["--corpo-contato", ".shop-hero-contato-corpo"],
      ["--altura-acao", ".shop-hero-cta"],
    ].map(([altura, seletor]) => ({ altura, alvo: paineis.querySelector<HTMLElement>(seletor) }));

    const medir = () => {
      // A altura de layout ignora a translação durante a abertura e não reinicia a animação.
      for (const { altura, alvo } of partes) {
        paineis.style.setProperty(altura, `${alvo?.offsetHeight ?? 0}px`);
      }
      paineis.dataset.alturasMedidas = "";
    };
    const observador = new janela.ResizeObserver(medir);
    function acompanhar() {
      observador.disconnect();
      if (!celular.matches) return;
      medir();
      for (const { alvo } of partes) {
        if (alvo) observador.observe(alvo, { box: "border-box" });
      }
    }
    acompanhar();
    celular.addEventListener("change", acompanhar);
    return () => {
      observador.disconnect();
      celular.removeEventListener("change", acompanhar);
    };
  }, [children, painel]);

  function alternarContato(selecionado: PainelContato) {
    setContato((anterior) => ({
      aberto: !anterior.aberto || anterior.selecionado !== selecionado,
      selecionado,
      substituindo: anterior.aberto && anterior.selecionado !== selecionado,
    }));
  }

  useEffect(() => {
    if (!contatoAberto) return;
    const timer = window.setTimeout(() => {
      const cabecalho = elemento.current;
      const painel = cabecalho?.querySelector(`[data-painel-contato="${contatoAberto}"]`);
      if (painel?.contains(document.activeElement)) {
        cabecalho
          ?.querySelector<HTMLElement>(`[data-abre-contato="${contatoAberto}"]`)
          ?.focus({ preventScroll: true });
      }
      setContato((anterior) =>
        anterior.aberto && anterior.selecionado === contatoAberto
          ? { ...anterior, aberto: false, substituindo: false }
          : anterior,
      );
    }, TEMPO_ABERTO_MS);
    return () => window.clearTimeout(timer);
  }, [contatoAberto]);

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
            <div className="shop-hero-controles flex shrink-0 items-center gap-2">
              <LanguageSwitcher
                showCode
                fecharDepoisMs={TEMPO_ABERTO_MS}
                buttonClassName="app-icon-button hero-icon-button"
              />
              <ThemeToggle buttonClassName="app-icon-button hero-icon-button" />
            </div>
          )}
        </div>
        {apresentacao && <div className="shop-hero-apresentacao min-w-0">{apresentacao}</div>}
        {foto && (
          <figure className="shop-hero-capa">
            <img src={foto} alt="" decoding="async" />
          </figure>
        )}
        <div className="shop-hero-paineis min-w-0">
          {children({
            aberto: contatoAberto,
            selecionado: contato.selecionado,
            substituindo: contato.substituindo,
            alternar: alternarContato,
          })}
          <div className="shop-hero-agenda min-w-0" data-hoje={mostrarHoje ? "aberto" : "acao"}>
            {painel({
              aberto: mostrarHoje,
              somenteAcao: !mostrarHoje,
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
  slogan,
}: {
  lojaId: string;
  nome: string;
  logo?: string | null;
  fundo?: string | null;
  tema: TemaDoSelo;
  voltar?: string;
  slogan?: string;
}) {
  const marca = useRef<HTMLDivElement>(null);
  const quadro = useRef<HTMLSpanElement>(null);
  const frase = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const bloco = marca.current;
    const logoVisivel = quadro.current;
    const nomeVisivel = bloco?.firstElementChild;
    const legenda = frase.current;
    if (!bloco || !logoVisivel || !nomeVisivel) return;
    const doc = bloco.ownerDocument;
    const medida = doc.createElement("canvas").getContext("2d");
    const faixa = doc.createRange();
    faixa.selectNodeContents(nomeVisivel);

    function ajustar() {
      if (!bloco || !logoVisivel || !nomeVisivel) return;
      const altura = Math.floor(logoVisivel.clientHeight * 0.7 * 64) / 64;
      if (!altura) return;
      bloco.style.minHeight = altura + "px";
      let larguraNatural = 0;
      if (legenda && medida && slogan) {
        const estilo = getComputedStyle(legenda);
        medida.font = estilo.fontStyle + " " + estilo.fontWeight + " 100px " + estilo.fontFamily;
        larguraNatural = medida.measureText(slogan).width;
      }
      function aplicar(tamanho: number) {
        bloco!.style.setProperty("--fonte-nome-ajustada", tamanho + "px");
        if (legenda && larguraNatural) {
          const largura = Array.from(faixa.getClientRects()).at(-1)?.width ?? 0;
          legenda.style.setProperty("--largura-ultima-linha", largura + "px");
          legenda.style.setProperty("--fonte-ajustada", (100 * largura) / larguraNatural + "px");
        }
      }
      let minimo = 0;
      let maximo = altura * 2;
      for (let passo = 0; passo < 12; passo++) {
        const tamanho = (minimo + maximo) / 2;
        aplicar(tamanho);
        if (bloco.getBoundingClientRect().height <= altura) minimo = tamanho;
        else maximo = tamanho;
      }
      aplicar(minimo);
    }
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(logoVisivel);
    observador.observe(bloco);
    if (bloco.parentElement?.parentElement) observador.observe(bloco.parentElement.parentElement);
    doc.fonts.addEventListener("loadingdone", ajustar);
    return () => {
      observador.disconnect();
      doc.fonts.removeEventListener("loadingdone", ajustar);
    };
  }, [nome, slogan, voltar]);
  const classe = "marca-da-barbearia marca-vitrine";
  const imagem = (
    <span
      ref={quadro}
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
      <div ref={marca} className="shop-hero-texto-marca">
        <span className="nome-da-barbearia shop-hero-title">{nome}</span>
      </div>
    </Link>
  ) : (
    <div className={classe}>
      {imagem}
      <div ref={marca} className="shop-hero-texto-marca">
        <h1 className="nome-da-barbearia shop-hero-title">{nome}</h1>
        {slogan && (
          <p ref={frase} className="shop-hero-slogan">
            {slogan}
          </p>
        )}
      </div>
    </div>
  );
}
