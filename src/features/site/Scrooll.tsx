import { acompanharCapa } from "@/lib/topo-da-capa";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  ArrowDown,
  Clock3,
  MapPin,
  ChevronUp,
  ChevronDown,
  Mouse,
  List,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { FotoServico, Retrato } from "./MidiaModelo";
import { duracao, mostrarGesto } from "./modelo";
import { usePreco } from "./usePreco";
import type { Vitrine } from "./Modelos";
import { MenuPagina } from "./MenuPagina";
import { fecharPorFora } from "./fechar-por-fora";
import { Gesto } from "./Gesto";
import "./scrooll.css";

function useGuia(chave: string, ativo: boolean) {
  const [guia, definir] = useState<"toque" | "mouse" | null>(null);
  useEffect(() => {
    if (!ativo || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nav = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    let primeira = false;
    try {
      primeira = !localStorage.getItem(chave);
      localStorage.setItem(chave, "1");
    } catch {
      /* Sem persistência. */
    }
    const externa = !document.referrer || new URL(document.referrer).origin !== location.origin;
    if (!mostrarGesto(primeira, nav?.type ?? "navigate", externa) || location.hash) return;
    definir(matchMedia("(pointer:coarse)").matches ? "toque" : "mouse");
    const fim = setTimeout(() => definir(null), 4550);
    return () => clearTimeout(fim);
  }, [chave, ativo]);
  return { guia, dispensar: () => definir(null) };
}
export function Scrooll({
  loja,
  nome,
  cadastro,
  integrado,
  controles,
  assinatura,
  expediente,
  titulo,
  intro,
  previa,
  fixo,
  servicos,
  equipe,
  mapa,
  capa,
  acao,
}: Vitrine) {
  const { t } = useI18n(),
    preco = usePreco();
  const pista = useRef<HTMLDivElement>(null);
  const [cena, exibir] = useState(0),
    [escolha, selecionar] = useState(""),
    [filtro, filtrar] = useState("");
  const lista = useRef<HTMLDialogElement>(null);
  const profissional = !fixo ? equipe.find((p) => p.slug === filtro) : undefined;
  const ofertas = profissional?.servicos ?? servicos;
  const oferta = ofertas.find((s) => s.id === escolha) ?? ofertas[0];
  const equipeVisivel = !fixo && equipe.length > 0;
  const { guia, dispensar } = useGuia(
    "aurset:scrooll:" + loja + ":" + (fixo ?? ""),
    !previa && !!oferta,
  );
  const toque = guia === "toque";
  const cenas: {
    id: string;
    rotulo: string;
    classe: string;
    plano: string;
    imagem?: ReactNode;
    conteudo: ReactNode;
  }[] = [];
  function ir(i: number) {
    dispensar();
    if (integrado && i === cenas.length && mapa) {
      const local = pista.current
        ?.closest(".va")
        ?.querySelector<HTMLElement>('[data-parte="visita"]');
      local?.focus({ preventScroll: true });
      local?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
      return;
    }
    const alvo = pista.current?.children[i] as HTMLElement | undefined;
    if (!alvo) return;
    pista.current?.scrollTo({
      top: alvo.offsetTop,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth",
    });
  }
  function reservar(barber = fixo, service?: string, classe = "ex-cta") {
    return acao(
      { barber, service },
      t("site.agendar"),
      <>
        {t("site.agendar")}
        <ArrowUpRight className="ex-i" />
      </>,
      classe,
    );
  }
  const texto = toque ? t("site.deslize") : t("site.role");
  const divisor = titulo.lastIndexOf(", ");
  const foto = capa ? <img src={capa} alt="" fetchPriority="high" /> : null;
  cenas.push({
    id: "inicio",
    rotulo: t("nav.home"),
    classe: "ex-inicio",
    plano: "ex-fachada",
    imagem: foto,
    conteudo: (
      <>
        {guia && (
          <button className="ex-boas" type="button" data-entrada={guia} onClick={() => ir(1)}>
            <Gesto />
            <span className="instrucao">
              <strong className="brand-content-title">{texto}</strong>
              <small>{t("site.verServicos")}</small>
            </span>
          </button>
        )}
        <div className="ex-corpo" onClickCapture={dispensar}>
          {expediente}
          <div className="ex-chamada">
            <div>
              <h1>
                {divisor > 0 ? (
                  <>
                    {titulo.slice(0, divisor + 1)}
                    <br />
                    <em>{titulo.slice(divisor + 2)}</em>
                  </>
                ) : (
                  titulo
                )}
              </h1>
              {intro && <p className="bio-modelo">{intro}</p>}
            </div>
          </div>
          <div className="ex-acoes">
            {reservar()}
            {!!oferta && (
              <button type="button" className="ex-texto" onClick={() => ir(1)}>
                {t("site.verServicos")}
                <ArrowDown className="ex-i" />
              </button>
            )}
          </div>
        </div>
      </>
    ),
  });
  if (oferta)
    cenas.push({
      id: "servicos",
      rotulo: t("shopLanding.servicesTitle"),
      classe: "ex-servicos",
      plano: "ex-cortes",
      imagem: <FotoServico s={oferta} classe="ex-atual" />,
      conteudo: (
        <div className="ex-corpo">
          <div className="ex-rubrica">
            <span className="brand-content-title">{t("shopLanding.servicesTitle")}</span>
            {profissional && (
              <button type="button" className="ex-filtro" onClick={() => filtrar("")}>
                <span>{profissional.nome}</span>
                <X size={16} />
              </button>
            )}
          </div>
          <div className="ex-oferta" aria-live="polite">
            <h2 className="ex-titulo">{oferta.nome}</h2>
            <div className="ex-valores">
              <b>{preco(oferta)}</b>
              <span>
                <Clock3 className="ex-i" />
                {duracao(oferta)}
              </span>
            </div>
          </div>
          <div className="ex-acoes">
            {reservar(fixo || profissional?.slug, oferta.id)}
            <button
              type="button"
              className="ex-texto"
              aria-haspopup="dialog"
              onClick={() => lista.current?.showModal()}
            >
              <List className="ex-i" />
              {t("site.listaServicos")}
            </button>
          </div>
          <div className="ex-amostras" role="group" aria-label={t("site.verServicos")}>
            {ofertas.map((s) => (
              <button
                key={s.id}
                className="ex-miniatura"
                type="button"
                aria-pressed={oferta.id === s.id}
                aria-label={s.nome}
                onClick={() => selecionar(s.id)}
              >
                <FotoServico s={s} />
              </button>
            ))}
          </div>
        </div>
      ),
    });
  if (equipeVisivel)
    cenas.push({
      id: "equipe",
      rotulo: t("site.equipe"),
      classe: "ex-equipe",
      plano: "ex-retratos",
      conteudo: (
        <div className="ex-corpo">
          <div className="ex-apresenta">
            <div className="ex-rubrica brand-content-title">{nome}</div>
            <h2 className="ex-titulo">{t("site.equipe")}</h2>
          </div>
          <div className="ex-dupla">
            {equipe.map((p) => {
              const retrato = (
                <>
                  <Retrato p={p} />
                  <strong className="brand-content-title">{p.nome}</strong>
                  {p.servicos.length > 0 && <ArrowUpRight className="ex-i" />}
                </>
              );
              return (
                <div key={p.slug} className="ex-pessoa">
                  {p.servicos.length ? (
                    <>
                      {integrado ? (
                        acao(
                          { barber: p.slug },
                          t("site.agendarCom", { nome: p.nome }),
                          retrato,
                          "ex-rosto",
                        )
                      ) : (
                        <button
                          type="button"
                          className="ex-rosto"
                          onClick={() => {
                            filtrar(p.slug);
                            selecionar("");
                            ir(1);
                          }}
                        >
                          {retrato}
                        </button>
                      )}
                      {reservar(p.slug, undefined, "ex-reservar")}
                    </>
                  ) : (
                    <a href={previa ? undefined : "/" + p.slug} className="ex-rosto">
                      {retrato}
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ),
    });
  if (!integrado && (mapa || cadastro.address))
    cenas.push({
      id: "local",
      rotulo: t("site.local"),
      classe: "ex-lugar",
      plano: "ex-visita",
      imagem: foto,
      conteudo: (
        <div className="ex-corpo">
          <div className="ex-rubrica brand-content-title">{t("site.local")}</div>
          <h2 className="ex-titulo">{nome}</h2>
          <div className="ex-endereco">{cadastro.address}</div>
          <div className="ex-acoes">
            {reservar()}
            {mapa && (
              <a
                href={previa ? undefined : mapa}
                className="ex-texto"
                target="_blank"
                rel="noreferrer"
              >
                <MapPin className="ex-i" />
                {t("shopLanding.directions")}
              </a>
            )}
          </div>
        </div>
      ),
    });
  const atual = Math.min(cenas.length - 1, cena);
  const atalhos = integrado && mapa ? [...cenas, { id: "local", rotulo: t("site.local") }] : cenas;
  const navegacao = (pontos = false) =>
    (pontos ? cenas : atalhos).map(({ rotulo }, i) => (
      <button
        type="button"
        aria-label={rotulo}
        key={i}
        aria-current={atual === i ? "page" : undefined}
        onClick={() => ir(i)}
      >
        {!pontos && rotulo}
      </button>
    ));
  return (
    <div className="modelo-scrooll" role="region" aria-label={nome}>
      <div className="ex-fundo" aria-hidden>
        {cenas.map((c, i) => (
          <div
            className={"ex-plano " + c.plano}
            style={{ opacity: atual === i ? 1 : 0 }}
            key={c.plano}
          >
            {c.imagem}
          </div>
        ))}
      </div>
      <header ref={acompanharCapa} className="ex-topo">
        <button type="button" className="ex-marca assinatura-modelo" onClick={() => ir(0)}>
          {assinatura}
        </button>
        <nav>{navegacao()}</nav>
        <div className="ex-social comandos-modelo">
          {controles}
          {atalhos.length > 1 && <MenuPagina itens={atalhos} atual={atual} ir={(_, i) => ir(i)} />}
        </div>
      </header>
      <div
        className="ex-pista"
        data-rolagem-pagina=""
        ref={pista}
        tabIndex={0}
        role="region"
        aria-label={t("site.mais")}
        onScroll={(e) => {
          const el = e.currentTarget;
          let page = 0;
          for (const sec of el.children)
            if ((sec as HTMLElement).offsetTop <= el.scrollTop + el.clientHeight * 0.5) page++;
          exibir(Math.max(0, page - 1));
          if (el.scrollTop > 8) dispensar();
        }}
      >
        {cenas.map((c, i) => (
          <section
            className={"ex-cena " + c.classe}
            key={c.classe}
            id={!previa && c.id === "equipe" ? "equipe" : undefined}
            aria-label={c.rotulo}
            inert={i !== atual}
          >
            {c.conteudo}
          </section>
        ))}
      </div>
      {cenas.length > 1 && (
        <div className="ex-pe">
          {!guia && atual === 0 && (
            <button type="button" className="ex-guia" onClick={() => ir(1)}>
              <span className="ex-mini">
                <span className="ex-fita">
                  {foto}
                  {oferta && <FotoServico s={oferta} />}
                </span>
                <span className="ex-ponto" />
              </span>
              <Mouse className="ex-mouse" />
              <span className="ex-convite">
                <strong className="brand-content-title">{t("site.mais")}</strong>
                <small className="brand-content-title">{cenas[1].rotulo}</small>
              </span>
            </button>
          )}
          <div className="ex-posicao">
            <span className="ex-indice">{String(atual + 1).padStart(2, "0")}</span>
            <nav>{navegacao(true)}</nav>
            <span>{String(cenas.length).padStart(2, "0")}</span>
          </div>
          <div className="ex-direcoes">
            <button
              type="button"
              className="ex-redondo"
              disabled={!atual}
              aria-label={t("site.ante")}
              onClick={() => ir(atual - 1)}
            >
              <ChevronUp className="ex-i" />
            </button>
            <button
              type="button"
              className="ex-redondo"
              disabled={atual === cenas.length - 1}
              aria-label={t("site.prox")}
              onClick={() => ir(atual + 1)}
            >
              <ChevronDown className="ex-i" />
            </button>
          </div>
        </div>
      )}
      <dialog
        onClick={fecharPorFora}
        ref={lista}
        aria-label={t("shopLanding.servicesTitle")}
        className="lista-modelo"
      >
        <button type="button" aria-label={t("common.close")} onClick={() => lista.current?.close()}>
          <X />
        </button>
        {ofertas.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              selecionar(s.id);
              lista.current?.close();
            }}
          >
            <FotoServico s={s} />
            <strong className="brand-content-title">{s.nome}</strong>
            <span>
              {preco(s)} · {duracao(s)}
            </span>
          </button>
        ))}
      </dialog>
    </div>
  );
}
