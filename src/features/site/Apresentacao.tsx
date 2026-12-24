import { acompanharCapa } from "@/lib/topo-da-capa";
import { useState, useId, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowDown,
  Clock3,
  Store,
  X,
  ArrowUpRight,
  Check,
  MapPin,
  MessageCircle,
  Plus,
  UserRound,
} from "lucide-react";
import { Instagram } from "@/components/ui/Instagram";
import { useI18n } from "@/lib/i18n";
import { StaffPhoto } from "@/components/ui/staff-photo";
import { ServiceIcon } from "@/components/ui/service-icon";
import {
  instagramUrl,
  mapsUrl,
  whatsappUrl,
  type LandingConfig,
  type LandingShop,
} from "@/features/marketing/shop-landing";
import { ilustracaoDoServico } from "@/lib/shop/modelos-servico";
import { linkAgenda, menuPublico, vitrineDeTrabalhos, type Destino, type Pagina } from "./modelo";
import { Galeria } from "./Galeria";
import { useParalaxe } from "./useParalaxe";
import "./site.css";
import "./comercial.css";
import "./continua.css";
import "../marketing/janelas-vitrine.css";
import { ConfirmarServico } from "./ConfirmarServico";
import { MenuPagina } from "./MenuPagina";
import { Modelos } from "./Modelos";

export function Apresentacao({
  pagina,
  cadastro,
  marca,
  assinatura,
  controles,
  expediente,
  agenda,
  equipeSite,
  selecionado,
  fixo,
  previa = false,
  escolher,
}: {
  pagina: Pagina;
  cadastro: LandingConfig;
  marca: LandingShop;
  assinatura: ReactNode;
  controles?: ReactNode;
  expediente?: ReactNode;
  agenda?: ReactNode;
  equipeSite?: Pagina["equipe"] | null;
  selecionado?: string | null;
  fixo?: string;
  previa?: boolean;
  escolher?: (destino: Destino) => void;
}) {
  const { t, intlLocale } = useI18n();
  const id = useId();
  const [consulta, consultar] = useState<Destino>();
  const extra = pagina.extras;
  const integrado = pagina.formato === "integrado" && pagina.agenda;
  const equipe = pagina.equipe.filter((p) => !fixo || p.slug === fixo);
  const pessoas = equipeSite ?? equipe;
  const pessoa = fixo ? equipe[0] : undefined;
  const nome = marca.display_name || marca.name;
  // Não priorizar profissionais. Só um toque explícito filtra a vitrine da loja.
  // O link individual nunca oferece esse seletor.
  // Antes do primeiro toque, a entrada é da página inteira. Depois as trocas de
  // destaque voltam a animar apenas a foto e o título, inclusive ao voltar à loja.
  const [destaque, destacar] = useState<{ loja: string; slug: string } | null>();
  const retratos = fixo ? [] : equipe.filter((p) => p.foto || p.capa);
  const escolhido =
    !fixo && destaque?.loja === pagina.loja
      ? retratos.find((p) => p.slug === destaque.slug)
      : undefined;
  const foco = pessoa ?? escolhido;
  const servicos = menuPublico(pagina, fixo ?? escolhido?.slug);
  const fotos = vitrineDeTrabalhos(escolhido ? [escolhido] : equipe);
  const titulo = foco?.nome || cadastro.headline?.trim() || marca.tagline || nome;
  const trechos = titulo.match(/^(.{2,39}?,)\s+(.{2,40})$/u);
  const sobre = cadastro.about?.trim();
  const curto = sobre && sobre.length <= 150;
  const intro = foco ? foco.bio : !fixo && curto ? sobre : null;
  const mapa = mapsUrl(cadastro.address);
  const galeria = pagina.modelo === "galeria";
  const horasNaVisita = galeria && servicos.length > 0 ? expediente : null;
  // No link pessoal, a foto do profissional não é a fachada do estabelecimento.
  const fachada = marca.hero_image_url;
  const mostrarFachada = fachada && !extra.galeria?.some((item) => item.foto === fachada);
  const apresentacaoCurta =
    galeria && servicos.length > 0 && intro && ![titulo, nome, cadastro.address].includes(intro)
      ? intro
      : null;
  const espaco = Boolean(
    apresentacaoCurta ||
    extra.galeria?.length ||
    extra.diferenciais?.length ||
    extra.comodidades?.length ||
    (!fixo && sobre && !curto),
  );
  const valor = (n: number) =>
    (n / 100).toLocaleString(intlLocale, { style: "currency", currency: "BRL" });
  const [falhou, falhar] = useState<string | null>(null);
  const capa = (foco?.capa !== falhou && foco?.capa) || foco?.foto || marca.hero_image_url;
  const temCapa = !!capa && falhou !== capa;
  const links = [
    ...(fotos.length ? [["trabalhos", t("site.portfolio")]] : []),
    ...(servicos.length ? [["servicos", t("shopLanding.servicesTitle")]] : []),
    ...(!fixo && equipe.length ? [["equipe", t("site.equipe")]] : []),
    ...(espaco ? [["espaco", t("site.espaco")]] : []),
    ...(mapa ? [["local", t("site.local")]] : []),
  ];
  const raiz = useParalaxe(
    [pagina.loja, fixo, links.map(([k]) => k).join("-"), !!extra.perguntas?.length, !!pessoa].join(
      "/",
    ),
    previa,
  );
  const visual = pagina.modelo ?? "continua";
  const continua = visual === "continua";
  function agendar(
    destino: Destino,
    texto: string,
    elemento: ReactNode = texto,
    principal = false,
    classe?: string,
  ) {
    const escolhaEquipe = !!equipeSite && destino.barber && !destino.service && !principal;
    const props = {
      "aria-pressed": escolhaEquipe ? destino.barber === selecionado : undefined,
      className: classe ?? (principal ? "site-principal" : "site-reservar"),
      "aria-label": texto,
      children: (
        <>
          {elemento}
          {classe ? null : principal ? (
            <ArrowRight size={20} aria-hidden />
          ) : (
            <ArrowUpRight size={20} aria-hidden />
          )}
        </>
      ),
    };
    if (destino.service && !previa) {
      return (
        <button
          type="button"
          {...props}
          aria-haspopup="dialog"
          onClick={() => consultar(destino)}
        />
      );
    }
    return previa || integrado ? (
      <button type="button" {...props} disabled={previa} onClick={() => escolher?.(destino)} />
    ) : (
      <a {...props} href={linkAgenda(destino, fixo)} onClick={() => escolher?.(destino)} />
    );
  }
  function moverPara(destino: string) {
    const alvo = document.getElementById(destino);
    if (!alvo) return;
    alvo.focus({ preventScroll: true });
    alvo.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  function ancora(destino: string, rotulo: string, icone = false) {
    if (previa) return null;
    return (
      <a
        key={destino}
        href={"#" + destino}
        className={icone ? "lp-mais" : undefined}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          moverPara(destino);
        }}
      >
        {rotulo}
        {icone && <ArrowDown aria-hidden size={17} />}
      </a>
    );
  }
  const visita = (galeria || integrado) && (mapa || horasNaVisita) && (
    <section
      className="lp-area galeria-visita"
      tabIndex={-1}
      id={previa ? undefined : continua ? "local" : "visita"}
      data-parte="visita"
    >
      {mostrarFachada && fachada !== falhou && (
        <img src={fachada} alt={nome} loading="lazy" onError={() => falhar(fachada)} />
      )}
      <div className="galeria-destino">
        <h2>{t(mapa ? "site.local" : "shopLanding.hoursTitle")}</h2>
        {mapa && (
          <address>
            <MapPin aria-hidden size={21} />
            {cadastro.address}
          </address>
        )}
        {horasNaVisita}
        {mapa && (
          <a
            className="galeria-rota"
            href={previa ? undefined : mapa}
            target="_blank"
            rel="noreferrer"
          >
            {t("shopLanding.openMap")} <ArrowUpRight size={19} aria-hidden />
          </a>
        )}
      </div>
    </section>
  );
  const apresentacao = (
    <article
      ref={raiz}
      className="site-publico"
      data-formato={pagina.formato}
      data-visual={visual}
      data-fonte={Boolean(marca.custom_font_url || marca.font_family)}
      data-individual={Boolean(fixo)}
    >
      {!continua && (
        <Modelos
          key={[visual, pagina.loja, fixo].join("/")}
          {...{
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
            equipe: pessoas,
            integrado,
            mapa,
            loja: pagina.loja,
            capa: temCapa ? capa : null,
          }}
          acao={(destino, rotulo, filhos, classe) =>
            agendar(destino, rotulo, filhos, false, classe)
          }
        />
      )}
      <div className={continua ? "lp-palco" : undefined}>
        {continua && (
          <>
            <div
              className="lp-capa"
              data-inicial={destaque === undefined ? "" : undefined}
              data-imagem={temCapa}
              data-perfil={!!foco}
              data-retrato={!!foco?.capa && capa === foco.capa}
            >
              <div className="lp-janela" aria-hidden>
                {temCapa && (
                  <img
                    key={foco?.slug ?? ""}
                    className="lp-fundo"
                    fetchPriority="high"
                    alt=""
                    src={capa}
                    onError={() => falhar(capa)}
                  />
                )}
              </div>
              <div ref={acompanharCapa} className="lp-topo">
                {fixo && !previa ? (
                  <a href="/" className="lp-assinatura">
                    {assinatura}
                  </a>
                ) : (
                  <div className="lp-assinatura">{assinatura}</div>
                )}
                {!previa && links.length > 0 && (
                  <nav aria-label={nome}>
                    {links.map(([destino, rotulo]) => ancora(destino, rotulo))}
                  </nav>
                )}
                {controles && (
                  <div className="lp-controles">
                    {controles}
                    {!previa && (
                      <MenuPagina
                        itens={links.map(([id, rotulo]) => ({ id, rotulo }))}
                        ir={moverPara}
                      />
                    )}
                  </div>
                )}
              </div>
              <div className="lp-chamada">
                {!temCapa && (
                  <div className="lp-monograma" aria-hidden>
                    {foco?.nome?.charAt(0) || nome.charAt(0)}
                  </div>
                )}
                <div className="lp-texto">
                  {expediente}
                  <div className="lp-manchete" aria-live="polite" aria-atomic="true">
                    <h1 key={foco?.slug || "capa"} data-longo={titulo.length > 38}>
                      {trechos ? (
                        <>
                          {trechos[1]} <span>{trechos[2]}</span>
                        </>
                      ) : (
                        titulo
                      )}
                    </h1>
                    {intro && <p>{intro}</p>}
                  </div>
                  <div className="lp-acoes">
                    {escolhido
                      ? !!escolhido.servicos.length &&
                        agendar(
                          { barber: escolhido.slug },
                          t("site.agendarCom", { nome: escolhido.nome }),
                          t("site.agendar"),
                          true,
                        )
                      : agendar({}, t("site.agendar"), undefined, true)}
                    {escolhido
                      ? !previa && (
                          <a className="lp-mais" href={"/" + encodeURIComponent(escolhido.slug)}>
                            {t("site.verPerfil")} <ArrowUpRight size={17} aria-hidden />
                          </a>
                        )
                      : fotos.length
                        ? ancora("trabalhos", t("site.verTrabalhos"), true)
                        : servicos.length
                          ? ancora("servicos", t("site.verServicos"), true)
                          : null}
                  </div>
                </div>
              </div>
              {retratos.length > 0 && (
                <div className="lp-moldura">
                  <div className="lp-filme" role="group" aria-label={t("site.capa")}>
                    {[undefined, ...retratos].map((p) => (
                      <button
                        type="button"
                        key={p?.slug ?? ""}
                        aria-label={p?.nome ?? nome}
                        data-rotulo={p ? undefined : t("nav.home")}
                        title={p?.nome ?? nome}
                        aria-pressed={p === escolhido}
                        onClick={() => destacar(p ? { loja: pagina.loja, slug: p.slug } : null)}
                      >
                        <StaffPhoto
                          src={p ? p.foto || p.capa : marca.hero_image_url}
                          fallback={p ? <UserRound /> : <Store />}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
        {fotos.length > 0 && (
          <div className="lp-area" tabIndex={-1} id={previa ? undefined : "trabalhos"}>
            <Galeria
              titulo={t("site.estilo")}
              id={id + "-portfolio"}
              itens={fotos.map(({ pessoa: p, foto, legenda, oferta }, i) => {
                const texto = legenda || oferta.nome;
                const preco = oferta.minutos + " min · " + valor(oferta.centavos);
                return (
                  <figure key={p.slug + i} className="lp-trabalho">
                    {agendar(
                      { barber: p.slug, service: oferta.id },
                      [t("site.agendarServico"), texto, p.nome, preco].join(" · "),
                      <span>
                        <span className="lp-foto">
                          <img loading="lazy" src={foto} alt="" />
                        </span>
                        <strong className="brand-content-title">{texto}</strong>
                        <small>
                          {!fixo && p.nome + " · "}
                          {preco}
                        </small>
                      </span>,
                    )}
                  </figure>
                );
              })}
            />
          </div>
        )}
        {continua && !!servicos.length && (
          <section
            className="lp-area site-catalogo"
            tabIndex={-1}
            id={previa ? undefined : "servicos"}
          >
            <Galeria
              titulo={t("shopLanding.servicesTitle")}
              filtro={
                escolhido && (
                  <button
                    type="button"
                    className="lp-filtro"
                    aria-label={t("site.tirarFiltro", { nome: escolhido.nome })}
                    onClick={(event) => {
                      const alvo = event.currentTarget.closest<HTMLElement>(".site-catalogo");
                      destacar(null);
                      alvo?.focus({ preventScroll: true });
                      requestAnimationFrame(() =>
                        alvo?.scrollIntoView({ block: "nearest", behavior: "instant" }),
                      );
                    }}
                  >
                    {escolhido.nome}
                    <X size={16} />
                  </button>
                )
              }
              id={id + "-servicos"}
              modo="servicos"
              itens={servicos.map((s) => {
                const tempo =
                  s.minutos +
                  (s.minutos_max && s.minutos_max > s.minutos ? "–" + s.minutos_max : "") +
                  " min";
                const preco =
                  valor(s.centavos) +
                  (s.centavos_max != null && s.centavos_max > s.centavos
                    ? " – " + valor(s.centavos_max)
                    : "");
                return (
                  <div key={s.id} className="site-oferta">
                    {agendar(
                      { service: s.id, barber: escolhido?.slug },
                      [t("site.agendarServico"), s.nome, tempo, preco].join(" · "),
                      <>
                        <span className="site-servico">
                          <ServiceIcon
                            icon={ilustracaoDoServico(s.nome, s.icone)}
                            className="size-6"
                            imageClassName="size-full object-cover"
                          />
                        </span>
                        <span className="lp-legenda">
                          <strong className="brand-content-title">{s.nome}</strong>
                          {s.descricao && <small>{s.descricao}</small>}
                          <span className="lp-preco">
                            {preco}
                            <span>
                              <Clock3 size={15} aria-hidden />
                              {tempo}
                            </span>
                          </span>
                        </span>
                      </>,
                    )}
                  </div>
                );
              })}
            />
          </section>
        )}
      </div>
      {(continua || fixo) &&
      equipe.length > 0 &&
      (!fixo ||
        pessoa?.extras.experiencia ||
        pessoa?.extras.especialidades?.length ||
        pessoa?.extras.certificacoes?.length) ? (
        <section className="lp-area lp-equipe" id={previa ? undefined : "equipe"} tabIndex={-1}>
          <h2>{fixo ? t("shopLanding.about") : t("site.equipe")}</h2>
          <div className="lp-pessoas" data-individual={!!fixo}>
            {pessoas.map((p) => {
              const ig = instagramUrl(p.instagram ?? ""),
                wa = whatsappUrl(p.whatsapp ?? "");
              const dados = [...(p.extras.especialidades ?? []), ...(p.extras.certificacoes ?? [])];
              const foto = (
                <StaffPhoto
                  className="site-retrato"
                  alt={p.nome}
                  src={p.foto || p.capa}
                  fallback={
                    <div className="site-avatar" aria-hidden>
                      <UserRound />
                      {p.nome.slice(0, 1)}
                    </div>
                  }
                />
              );
              return (
                <div className="site-pessoa" key={p.slug}>
                  {!fixo && (
                    <div className="lp-rosto">
                      {equipeSite && p.servicos.length
                        ? agendar(
                            { barber: p.slug },
                            t("site.agendarCom", { nome: p.nome }),
                            foto,
                            false,
                            "lp-agendar-foto",
                          )
                        : foto}
                    </div>
                  )}
                  <div>
                    {!fixo && (
                      <h3>
                        {previa ? (
                          p.nome
                        ) : (
                          <a
                            href={"/" + encodeURIComponent(p.slug)}
                            aria-label={t("site.verPerfil") + " · " + p.nome}
                          >
                            {p.nome}
                            <ArrowUpRight size={20} aria-hidden />
                          </a>
                        )}
                      </h3>
                    )}
                    {!fixo && p.bio && <p>{p.bio}</p>}
                    {p.extras.experiencia && <p>{p.extras.experiencia}</p>}
                    {!!dados.length && <p className="lp-dados">{dados.join(" · ")}</p>}
                    {!fixo && (
                      <div className="lp-contatos">
                        {!!p.servicos.length &&
                          agendar(
                            { barber: p.slug },
                            t("site.agendar") + " · " + p.nome,
                            t("site.agendar"),
                          )}
                        {ig && (
                          <a
                            href={previa ? undefined : ig}
                            aria-label={"@" + p.instagram}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <Instagram size={19} />
                          </a>
                        )}
                        {wa && (
                          <a
                            href={previa ? undefined : wa}
                            aria-label={"WhatsApp · " + p.nome}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <MessageCircle size={19} />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
      {espaco && (
        <div id={previa ? undefined : "espaco"} className="lp-area lp-espaco" tabIndex={-1}>
          {extra.galeria?.length ? (
            <Galeria
              modo="ambiente"
              titulo={t("site.galeria")}
              id={id + "-espaco"}
              itens={extra.galeria.map(({ foto, legenda }, i) => (
                <figure key={i}>
                  <span className="lp-foto">
                    <img loading="lazy" src={foto} alt={legenda || t("site.galeria")} />
                  </span>
                  {legenda && <figcaption>{legenda}</figcaption>}
                </figure>
              ))}
            />
          ) : (
            <h2>
              {t(
                apresentacaoCurta && !extra.diferenciais?.length && !extra.comodidades?.length
                  ? "shopLanding.about"
                  : "site.espaco",
              )}
            </h2>
          )}
          <div className="lp-detalhes">
            {apresentacaoCurta && <p>{apresentacaoCurta}</p>}
            {!fixo && sobre && !curto && <p>{sobre}</p>}
            {(["diferenciais", "comodidades"] as const).map((k) =>
              extra[k]?.length ? (
                <section key={k}>
                  <h3>{t(k === "diferenciais" ? "site.diferenciais" : "site.comodidades")}</h3>
                  <ul>
                    {extra[k].map((v, i) => (
                      <li key={i}>
                        <Check aria-hidden size={16} />
                        {v}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null,
            )}
          </div>
        </div>
      )}
      {extra.perguntas?.length ? (
        <section className="lp-area lp-duvidas">
          <h2>{t("site.perguntas")}</h2>
          <div>
            {extra.perguntas.map(({ pergunta, resposta }, i) => (
              <details key={i}>
                <summary className="brand-content-title">
                  {pergunta}
                  <Plus size={19} aria-hidden />
                </summary>
                <p>{resposta}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
      {!integrado && visita}
      {continua && !integrado && mapa && (
        <div className="lp-area lp-local" tabIndex={-1} id={previa ? undefined : "local"}>
          <a href={previa ? undefined : mapa} target="_blank" rel="noreferrer">
            <MapPin size={23} aria-hidden />
            <span>
              <strong className="brand-content-title">{t("shopLanding.directions")}</strong>
              {cadastro.address}
            </span>
            <ArrowUpRight size={19} aria-hidden />
          </a>
          {escolhido?.servicos.length
            ? agendar(
                { barber: escolhido.slug },
                t("site.agendarCom", { nome: escolhido.nome }),
                t("site.agendar"),
              )
            : agendar({}, t("site.agendar"))}
        </div>
      )}
    </article>
  );
  // A agenda fica fora dos estilos tipográficos da vitrine e conserva a seleção entre etapas.
  return (
    <>
      {apresentacao}
      {consulta && (
        <ConfirmarServico
          destino={consulta}
          servicos={menuPublico(pagina, fixo ?? consulta.barber)}
          integrado={integrado}
          fixo={fixo}
          fechar={() => consultar(undefined)}
          confirmar={escolher}
        />
      )}
      {agenda}
      {integrado && visita && (
        <div
          className="site-publico site-local-final"
          data-visual={visual}
          data-fonte={Boolean(marca.custom_font_url || marca.font_family)}
        >
          {visita}
        </div>
      )}
    </>
  );
}
