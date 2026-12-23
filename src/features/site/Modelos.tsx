import { acompanharCapa } from "@/lib/topo-da-capa";
import { useRef, useState, type ReactNode, type KeyboardEvent } from "react";
import {
  ArrowUpRight,
  ArrowDown,
  Check,
  ChevronRight,
  Clock3,
  Menu,
  X,
  MapPin,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { FotoServico, Retrato } from "./MidiaModelo";
import { duracao } from "./modelo";
import { usePreco } from "./usePreco";
import type { Destino, ModeloSite, Oferta, Pessoa } from "./modelo";
import type { LandingConfig, LandingShop } from "../marketing/shop-landing";
import { Scrooll } from "./Scrooll";
import "./editorial.css";
import "./galeria.css";
import "./modelos.css";

export type Vitrine = {
  visual: ModeloSite;
  loja: string;
  nome: string;
  cadastro: LandingConfig;
  marca: LandingShop;
  controles?: ReactNode;
  assinatura: ReactNode;
  expediente?: ReactNode;
  titulo: string;
  intro?: string | null;
  previa: boolean;
  fixo?: string;
  servicos: Oferta[];
  equipe: Pessoa[];
  mapa?: string | null;
  capa?: string | null;
  acao: (destino: Destino, rotulo: string, filhos: ReactNode, classe: string) => ReactNode;
};
export function Modelos(props: Vitrine) {
  if (props.visual === "scrooll") return <Scrooll {...props} />;
  return <PaginaFotografica {...props} />;
}
function PaginaFotografica({
  visual,
  nome,
  cadastro,
  marca,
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
  const ed = visual === "editorial";
  const [menu, abrir] = useState(false),
    [atual, selecionar] = useState(0);
  const raiz = useRef<HTMLDivElement>(null),
    toque = useRef<{ x: number; y: number } | null>(null);
  const destaques = servicos.slice(0, 3);
  const indice = atual < destaques.length ? atual : 0;
  const oferta = servicos[atual] ?? servicos[0];
  const nomes = {
    servicos: t("shopLanding.servicesTitle"),
    equipe: t("site.equipe"),
    visita: t("site.local"),
  };
  const mostrarEquipe = !fixo && equipe.length > 0;
  const secao = (chave: string) => (previa ? undefined : chave);
  function saltar(chave: string) {
    abrir(false);
    raiz.current?.querySelector<HTMLElement>('[data-parte="' + chave + '"]')?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  const atalhos = Object.entries(nomes)
    .filter(([k]) =>
      k === "servicos" ? servicos.length : k === "equipe" ? mostrarEquipe : mapa || expediente,
    )
    .map(([k, txt]) => (
      <a
        key={k}
        href={"#" + k}
        onClick={(e) => {
          e.preventDefault();
          saltar(k);
        }}
      >
        {txt}
      </a>
    ));
  const reservar = (s?: Oferta, classe = "botao") =>
    acao(
      { barber: fixo, service: s?.id },
      s ? t("site.agendar") + " · " + s.nome : t("site.agendar"),
      <>
        <span>{t("site.agendar")}</span>
        <ArrowUpRight />
      </>,
      classe,
    );
  const header = (
    <header
      ref={acompanharCapa}
      className={ed ? "limite cabeca" : ""}
      onKeyDown={(e) => {
        if (e.key === "Escape") abrir(false);
      }}
    >
      <div className="marca assinatura-modelo">{assinatura}</div>
      <nav>{atalhos}</nav>
      {ed && reservar(undefined, "botao preto")}
      <div className="comandos-modelo">{controles}</div>
      {atalhos.length > 0 && (
        <button
          data-parte="opcoes"
          type="button"
          aria-label={t("site.menu")}
          aria-expanded={menu}
          onClick={() => abrir(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      )}
      <div data-parte="atalhos" hidden={!menu}>
        {atalhos}
      </div>
    </header>
  );
  function mudar(e: KeyboardEvent<HTMLElement>) {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key) || !destaques.length) return;
    e.preventDefault();
    const i = (indice + (e.key === "ArrowRight" ? 1 : -1) + destaques.length) % destaques.length;
    selecionar(i);
    const mini = e.currentTarget.dataset.parte === "miniaturas";
    requestAnimationFrame(() =>
      raiz.current
        ?.querySelector<HTMLElement>(mini ? ".mini[aria-pressed=true]" : ".ativa .botao")
        ?.focus({ preventScroll: true }),
    );
  }
  const fotos =
    fixo && capa
      ? [null, ...servicos.slice(0, 1)]
      : servicos.length
        ? servicos.slice(0, 2)
        : capa
          ? [null]
          : [];
  const ver = servicos.length ? (
    <a
      className={ed ? "botao amarelo" : "mais"}
      href="#servicos"
      onClick={(e) => {
        e.preventDefault();
        saltar("servicos");
      }}
    >
      {t("site.verServicos")}
      <ArrowDown />
    </a>
  ) : null;
  const partes = titulo.split(/,\s+(.+)/u);
  const inicio = (
    <div className="texto">
      {expediente}
      <h1>
        <span>
          {partes[0]}
          {partes[1] ? "," : ""}
        </span>
        {partes[1] && (
          <>
            {" "}
            <span>{partes[1]}</span>
          </>
        )}
      </h1>
      {intro && <p className="bio-modelo">{intro}</p>}
      <div className="convite">{ver || reservar(undefined, "botao amarelo")}</div>
    </div>
  );
  const destino = (s: Oferta) => ({ barber: fixo, service: s.id });
  const nomeServico = (s: Oferta) =>
    [t("site.agendarServico"), s.nome, duracao(s), preco(s)].join(" · ");
  return (
    <div ref={raiz} className={"modelo-" + visual}>
      {ed || !oferta ? (
        <>
          {header}
          <section className="limite capa capa-texto" data-fotos={fotos.length}>
            {inicio}
            {!!fotos.length && (
              <div className="fotos">
                {fotos.map((s, i) => (
                  <a
                    key={i}
                    href="#servicos"
                    className={i ? "prova" : "principal"}
                    onClick={(e) => {
                      e.preventDefault();
                      selecionar(s ? servicos.indexOf(s) : 0);
                      saltar("servicos");
                    }}
                  >
                    {s ? <FotoServico s={s} /> : <img src={capa!} alt={titulo} />}
                    <span className="legenda-foto brand-content-title">
                      {s?.nome || titulo}
                      <ArrowUpRight />
                    </span>
                  </a>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        <section className="capa">
          {header}
          <div
            data-parte="galeria"
            data-total={destaques.length}
            data-indice={indice}
            onKeyDown={mudar}
            onTouchStart={(e) => {
              const p = e.touches[0];
              toque.current = e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null;
            }}
            onTouchCancel={() => (toque.current = null)}
            onTouchEnd={(e) => {
              const de = toque.current;
              toque.current = null;
              if (!de || !e.changedTouches[0]) return;
              const dx = e.changedTouches[0].clientX - de.x;
              if (Math.abs(dx) > Math.max(48, 1.5 * Math.abs(e.changedTouches[0].clientY - de.y)))
                selecionar((indice + (dx < 0 ? 1 : -1) + destaques.length) % destaques.length);
            }}
          >
            {destaques.map((s, i) => (
              <div key={s.id} className={"cena" + (i === indice ? " ativa" : "")}>
                <FotoServico s={s} />
                <div className="detalhes" inert={i !== indice}>
                  <span className="ident">
                    <i />
                    {fixo ? titulo : nome}
                  </span>
                  <p className="nome brand-content-title">{s.nome}</p>
                  <div className="dados">
                    <b>{preco(s)}</b>
                    <Clock3 />
                    {duracao(s)}
                  </div>
                  <div className="acoes">
                    {reservar(s)}
                    {ver}
                  </div>
                </div>
                <button
                  className="expor"
                  type="button"
                  inert={i === indice}
                  onClick={() => selecionar(i)}
                >
                  <ArrowUpRight />
                  <span className="brand-content-title">{s.nome}</span>
                </button>
              </div>
            ))}
          </div>
          <div data-parte="miniaturas" onKeyDown={mudar}>
            {destaques.map((s, i) => (
              <button
                className="mini"
                type="button"
                key={s.id}
                aria-pressed={indice === i}
                onClick={() => selecionar(i)}
              >
                <FotoServico s={s} />
                <span className="brand-content-title">{s.nome}</span>
              </button>
            ))}
          </div>
          <span className="sr" role="status">
            {destaques[indice]?.nome}
          </span>
        </section>
      )}
      {oferta && (
        <section
          data-parte="servicos"
          id={secao("servicos")}
          className={ed ? "limite secao" : "limite parte"}
        >
          {ed ? (
            <>
              <div className="sub">
                <h2>{nomes.servicos}</h2>
              </div>
              <div className="cardapio">
                <figure className="amostra">
                  <FotoServico s={oferta} key={oferta.id} />
                </figure>
                <div className="lista">
                  <div data-parte="precos">
                    {servicos.map((s, i) => {
                      const filhos = (
                        <>
                          <FotoServico s={s} />
                          <span>
                            <strong className="brand-content-title">{s.nome}</strong>
                            <small>
                              <Clock3 />
                              {duracao(s)}
                            </small>
                          </span>
                          <b>{preco(s)}</b>
                        </>
                      );
                      return (
                        <div key={s.id}>
                          <button
                            type="button"
                            onClick={() => selecionar(i)}
                            className="ed-servico escolha-grande"
                            aria-pressed={s.id === oferta.id}
                          >
                            {filhos}
                            {s === oferta ? (
                              <Check className="avancar" />
                            ) : (
                              <ChevronRight className="avancar" />
                            )}
                          </button>
                          {acao(destino(s), nomeServico(s), filhos, "ed-servico escolha-pequena")}
                        </div>
                      );
                    })}
                  </div>
                  <div className="reserva">
                    <span className="brand-content-title" data-parte="escolha" aria-live="polite">
                      {oferta.nome}
                    </span>
                    {reservar(oferta, "botao preto")}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <h1>{nomes.servicos}</h1>
              <div data-parte="catalogo">
                {servicos.map((s) => (
                  <div key={s.id}>
                    {acao(
                      destino(s),
                      nomeServico(s),
                      <>
                        <FotoServico s={s} />
                        <strong className="brand-content-title">{s.nome}</strong>
                        <ArrowUpRight />
                        <span>
                          {preco(s)} · {duracao(s)}
                        </span>
                      </>,
                      "servico",
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}
      {mostrarEquipe && (
        <section className={ed ? "tinta" : "limite parte"} data-parte="equipe" id={secao("equipe")}>
          <div className={ed ? "limite" : ""}>
            <div className="sub">
              <h2>{nomes.equipe}</h2>
            </div>
            <div data-parte={ed ? "profissionais" : "pessoas"}>
              {equipe.map((p) => (
                <div key={p.slug}>
                  {p.servicos.length ? (
                    acao(
                      { barber: p.slug },
                      t("site.agendarCom", { nome: p.nome }),
                      <>
                        <Retrato p={p} />
                        {ed ? (
                          <>
                            <span className="brand-content-title">{p.nome}</span>
                            <b>
                              {t("site.agendar")} <ArrowUpRight />
                            </b>
                          </>
                        ) : (
                          <div>
                            <strong className="brand-content-title">{p.nome}</strong>
                            <span>
                              {t("site.agendar")} <ArrowUpRight />
                            </span>
                          </div>
                        )}
                      </>,
                      ed ? "ed-artista" : "retrato",
                    )
                  ) : (
                    <a
                      href={previa ? undefined : "/" + p.slug}
                      className={ed ? "ed-artista" : "retrato"}
                    >
                      <Retrato p={p} />
                      <span className="brand-content-title">{p.nome}</span>
                    </a>
                  )}
                  {p.bio && <p className="bio-modelo">{p.bio}</p>}
                  <a className="perfil-modelo" href={previa ? undefined : "/" + p.slug}>
                    {t("site.verPerfil")}
                    <ArrowUpRight />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {(mapa || expediente || !ed) && (
        <section className={ed ? "limite fim" : "visita"} data-parte="visita" id={secao("visita")}>
          {capa && <img data-parte="fachada" src={capa} loading="lazy" alt={nome} />}
          <div className="endereco">
            <h2>{fixo ? titulo : nome}</h2>
            {!ed && intro && <p>{intro}</p>}
            {cadastro.address && <address>{cadastro.address}</address>}
            {!ed && expediente}
            {mapa && (
              <a
                className={ed ? "linha" : "botao"}
                href={previa ? undefined : mapa}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin />
                {t("shopLanding.directions")}
                <ArrowUpRight />
              </a>
            )}
            {ed && reservar(undefined, "botao preto")}
          </div>
        </section>
      )}
    </div>
  );
}
