import { acompanharCapa } from "@/lib/topo-da-capa";
import { isStandalone } from "@/lib/standalone";
import { Abertura } from "@/components/Abertura";
import { fecharPorFora } from "../site/fechar-por-fora";
import { Apresentacao } from "../site/Apresentacao";
import { brandFontScopeClass } from "@/lib/shop/branding";
import {
  escopoDaFonte,
  equipeParaAgendar,
  type EscolhaDaAgenda,
  formatoInicial,
  linkAgenda,
  type Pagina,
  type Destino,
} from "../site/modelo";
import { medir } from "../site/visita";
import { Medicao } from "../site/medicao";
import { orientar } from "../customer/booking/foco";
import { useFontePublica } from "@/features/customer/booking/catalogo-publico";
import { Expediente } from "./Expediente";
import { assinaturaDaAgenda } from "./identidade-agenda";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { MapPin, MessageCircle, Check, Moon, UserRound, ArrowUpRight, X } from "lucide-react";
import { Instagram } from "@/components/ui/Instagram";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import { useI18n } from "@/lib/i18n";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { AgendamentoNaPagina } from "@/features/customer/AgendamentoPublico";

import { prepararCapa } from "./preparar-capa";
import { useHoraNaLoja } from "./useHoraNaLoja";
import { contatosDaVitrine, instagramPublico, mapsUrl, type LandingData } from "./shop-landing";
import type { PerfilPublico } from "./PerfilProfissional";
import "./vitrine-agenda.css";
import "./painel-publico.css";

function nomeCurto(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return partes.length === 1
    ? partes[0]
    : partes[0] + " " + Array.from(partes[partes.length - 1])[0].toLocaleUpperCase("pt-BR") + ".";
}

export function VitrineAgenda({
  data,
  host,
  perfil,
  topBar,
  atual = true,
}: {
  data: LandingData;
  host: string;
  perfil?: PerfilPublico;
  topBar?: ReactNode;
  atual?: boolean;
}) {
  const { shop, landing } = data;
  const { t, intlLocale } = useI18n();
  const demo = useDemo();
  const pessoa = perfil?.profissional;
  const instalada = isStandalone();
  const [selecao, selecionar] = useState<Destino & { revisao: number }>({ revisao: 0 });
  const pagina = useQuery({
    queryKey: ["site-publico", host, shop.id, pessoa?.slug, instalada],
    enabled: !demo && landing.enabled,
    retry: false,
    refetchInterval: 60_000,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const controlador = new AbortController();
      const abortar = () => controlador.abort();
      signal.addEventListener("abort", abortar);
      const prazo = setTimeout(abortar, 3000);
      try {
        const { data: valor, error } = await supabase
          .rpc("site_publico", { p_host: host, p_slug: pessoa?.slug, p_agenda: instalada })
          .abortSignal(controlador.signal);
        const resultado = valor as unknown as Pagina | null;
        return !error &&
          resultado?.loja === shop.id &&
          Array.isArray(resultado.equipe) &&
          resultado.extras
          ? resultado
          : null;
      } finally {
        clearTimeout(prazo);
        signal.removeEventListener("abort", abortar);
      }
    },
  });
  const escopo = useFontePublica(host, shop.slug, shop.id, escopoDaFonte(pagina.data, shop.id));
  const modelo = formatoInicial(pagina.data, shop.id, instalada);
  const mostrarAgenda = modelo !== "site" && (pagina.data?.agenda ?? true);
  const [estadoAgenda, refletir] = useState<EscolhaDaAgenda | null>(null);
  const escolha = estadoAgenda?.loja === shop.id ? estadoAgenda.profissional : null;
  const equipeSite =
    modelo === "integrado" && pagina.data?.loja === shop.id
      ? equipeParaAgendar(pagina.data, estadoAgenda, pessoa?.slug)
      : null;
  function abrirAgenda(destino: Destino) {
    medir(shop.id, "iniciar");
    if (modelo !== "integrado" || !mostrarAgenda) return;
    if (destino.barber || destino.service)
      selecionar((atual) => ({ ...destino, revisao: atual.revisao + 1 }));
    if (equipeSite && destino.barber && destino.barber !== escolha) medir(shop.id, "profissional");
    const profissional = pessoa?.slug ?? destino.barber ?? escolha;
    const servico = destino.service ?? estadoAgenda?.servico;
    const atende =
      profissional &&
      servico &&
      estadoAgenda?.opcoes.some((o) => o.profissional === profissional && o.servico === servico);
    orientar(
      atende
        ? "va-dia"
        : profissional && (!destino.service || pessoa || destino.barber)
          ? "va-servicos"
          : "va-equipe",
    );
  }
  const hora = useHoraNaLoja(shop.timezone);
  const social = useRef<HTMLDialogElement>(null);
  const foto = pessoa?.capa || pessoa?.foto || shop.hero_image_url;
  const [pronta, mostrar] = useState(false);
  const preparar = useCallback((raiz: HTMLDivElement | null) => {
    if (raiz) return prepararCapa(raiz, () => mostrar(true));
  }, []);
  const [falhou, falhar] = useState<string | null>(null);
  const nome = shop.display_name || shop.name;
  const slugContato = pessoa?.slug ?? escolha;
  // No link pessoal o perfil já veio da rota. Na vitrine consultamos só quem foi escolhido.
  const consultaContato = useQuery({
    queryKey: ["contato-do-perfil", shop.id, host, escolha],
    enabled: !demo && !pessoa && !!escolha && landing.enabled && landing.show_staff,
    staleTime: 15_000,
    refetchInterval: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (demo || !escolha) return null;
      const resposta = await supabase
        .rpc("perfil_publico_profissional", {
          p_host: host,
          p_slug: escolha,
        })
        .abortSignal(signal);
      if (resposta.error) throw resposta.error;
      return resposta.data as unknown as PerfilPublico | null;
    },
  });
  const vinculo = perfil ?? (demo || consultaContato.isError ? null : consultaContato.data);
  const { instagram, whatsapp } = contatosDaVitrine(data, slugContato, vinculo);
  const mapa = landing.enabled ? mapsUrl(landing.address) : null;
  const slogan = pessoa?.bio || landing.headline || shop.tagline;
  const [logoIndisponivel, marcarFalha] = useState<string | null>(null);
  const semCapa = !!pagina.data && (!foto || falhou === foto);
  const marcaTexto = assinaturaDaAgenda(shop.slug, shop.logo_url, nome, modelo);
  const assinatura = (
    <>
      <span
        className="va-logo"
        style={{
          backgroundColor: marcaTexto ? undefined : (shop.logo_background_color ?? undefined),
        }}
      >
        {shop.logo_url && shop.logo_url !== logoIndisponivel ? (
          <img
            src={
              marcaTexto
                ? "/images/agenda-externa/simbolo.svg"
                : enderecoPublicoDaLogo(shop.logo_url)
            }
            onError={() => marcarFalha(shop.logo_url)}
            alt=""
          />
        ) : (
          <SeloBarbearia lojaId={shop.id} tema={shop} nome={nome} tamanho={44} />
        )}
      </span>
      {marcaTexto ? (
        <img className="va-logotipo" src={marcaTexto} alt={nome} />
      ) : (
        <span className="nome-da-barbearia">{nome}</span>
      )}
    </>
  );
  const controles = (
    <>
      {" "}
      {instagram.length > 0 && (
        <button
          type="button"
          aria-label={t("shopLanding.instagram")}
          className="abrir-instagram"
          aria-haspopup="dialog"
          onClick={() => social.current?.showModal()}
        >
          <Instagram />
        </button>
      )}
      <ThemeToggle buttonClassName="va-tema" />
    </>
  );
  const expediente =
    landing.enabled && landing.show_hours && data.hours.length > 0 ? (
      <Expediente key={modelo} data={data} hora={hora} />
    ) : null;
  if (!demo && landing.enabled && pagina.isPending) return <Abertura />;
  const agenda =
    modelo === "site" ? null : mostrarAgenda &&
      landing.enabled &&
      (pessoa || (landing.show_staff && landing.show_services)) ? (
      <AgendamentoNaPagina
        host={host}
        loja={shop.slug}
        lojaId={shop.id}
        equipe={!pessoa}
        barber={pessoa?.slug ?? selecao.barber}
        service={selecao.service}
        revisaoEscolha={selecao.revisao}
        aoEscolherNaAgenda={refletir}
        equipeNoSite={!!equipeSite}
        vitrine={data}
        atual={atual}
      />
    ) : modelo === "agenda" ? (
      <a
        className="action-button action-confirm"
        href={linkAgenda({}, pessoa?.slug)}
        onClick={() => medir(shop.id, "iniciar")}
      >
        {t("booking.title")}
      </a>
    ) : null;
  return (
    <div
      className={"va " + brandFontScopeClass(demo?.settings.font_scope ?? escopo)}
      ref={preparar}
      data-preparando={pronta ? undefined : ""}
      data-modelo={modelo}
      data-vitrine={modelo === "agenda" ? undefined : pagina.data?.modelo}
    >
      <div className="va-pagina">
        {modelo === "agenda" && (
          <header className="va-cabeca">
            <div className="va-topo">
              {foto && falhou !== foto && (
                <div className="va-recorte">
                  <img
                    key={foto}
                    src={foto}
                    alt=""
                    fetchPriority="high"
                    onError={() => falhar(foto)}
                  />
                </div>
              )}
              {semCapa && (
                <div className="site-identidade">
                  {pessoa ? (
                    <div className="site-iniciais" aria-hidden>
                      <UserRound />
                      <b>
                        {pessoa.nome
                          .trim()
                          .split(/\s+/u)
                          .slice(0, 2)
                          .map((p) => p[0])
                          .join("")
                          .toLocaleUpperCase(intlLocale)}
                      </b>
                    </div>
                  ) : shop.logo_url && shop.logo_url !== logoIndisponivel ? (
                    <img
                      className="site-selo"
                      src={enderecoPublicoDaLogo(shop.logo_url)}
                      style={{ backgroundColor: shop.logo_background_color ?? undefined }}
                      alt=""
                      onError={() => marcarFalha(shop.logo_url)}
                    />
                  ) : (
                    <SeloBarbearia
                      className="site-selo"
                      lojaId={shop.id}
                      tema={shop}
                      nome={nome}
                      tamanho={208}
                    />
                  )}
                </div>
              )}
              <div ref={acompanharCapa} className="va-controles">
                {controles}
              </div>
            </div>
            <h1 className={marcaTexto && !pessoa ? "va-assinatura va-vertical" : "va-assinatura"}>
              {pessoa ? (
                <>
                  <Link to="/" className="va-marca">
                    {assinatura}
                  </Link>
                  <b>{nomeCurto(pessoa.nome)}</b>
                </>
              ) : semCapa ? (
                <span className="nome-da-barbearia">{nome}</span>
              ) : (
                assinatura
              )}
            </h1>
            {slogan && (
              <p className={pessoa?.bio ? "va-lema" : "va-lema brand-content-title"}>{slogan}</p>
            )}
            {semCapa && landing.enabled && landing.show_hours && data.hours.length === 7 && (
              <ul className="site-semana" aria-label={t("shopLanding.hoursTitle")}>
                {[1, 2, 3, 4, 5, 6, 0].map((n) => {
                  const dia = data.hours.find((h) => h.weekday === n);
                  if (!dia) return null;
                  const rotulo = new Intl.DateTimeFormat(intlLocale, {
                    weekday: "short",
                    timeZone: "UTC",
                  }).format(new Date(Date.UTC(2024, 0, 7 + n)));
                  return (
                    <li key={n} aria-current={n === data.today.weekday ? "date" : undefined}>
                      <span>{rotulo}</span>
                      {dia.is_open ? (
                        <Check
                          size={18}
                          aria-label={dia.opens_at.slice(0, 5) + " – " + dia.closes_at.slice(0, 5)}
                        />
                      ) : (
                        <Moon size={16} aria-label={t("shopLanding.closed")} />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {expediente}
          </header>
        )}
        <main className="va-conteudo">
          {modelo !== "agenda" && pagina.data && (
            <Apresentacao
              pagina={pagina.data}
              cadastro={landing}
              marca={shop}
              assinatura={assinatura}
              controles={controles}
              expediente={expediente}
              fixo={pessoa?.slug}
              escolher={abrirAgenda}
              equipeSite={equipeSite}
              selecionado={escolha}
              agenda={agenda}
            />
          )}
          {modelo === "agenda" && agenda}
          {modelo === "agenda" && landing.enabled && landing.about && !pessoa && (
            <section>
              <h2 className="font-bold brand-content-title">{t("shopLanding.about")}</h2>
              <p className="whitespace-pre-line">{landing.about}</p>
            </section>
          )}
          <Medicao key={shop.id} loja={shop.id} slug={pessoa?.slug} ativa={!!pagina.data} />
          <footer>
            <div className="va-acoes">
              {mapa && modelo === "agenda" && (
                <a href={mapa} target="_blank" rel="noreferrer" title={landing.address}>
                  <MapPin size={18} />
                  {t("shopLanding.directions")}
                </a>
              )}
              {whatsapp.map((contato) => (
                <a key={contato.href} href={contato.href} target="_blank" rel="noreferrer">
                  <MessageCircle size={18} aria-hidden />
                  <span>
                    {slugContato
                      ? t("shopLanding.whatsappName", { name: contato.nome })
                      : t("shopLanding.whatsapp")}
                  </span>
                </a>
              ))}
              <LanguageSwitcher showCode />
            </div>
            <div className="va-sessao">{topBar}</div>
            <div className="va-legal">
              <Link to="/privacidade">{t("shopLanding.privacy")}</Link>
              <Link to="/termos">{t("shopLanding.terms")}</Link>
            </div>
          </footer>
        </main>
      </div>
      {instagram.length > 0 && (
        <dialog
          ref={social}
          onClick={fecharPorFora}
          className="janela-vitrine va-social"
          aria-label={t("agenda.seguir")}
        >
          <div className="janela-titulo">
            <Instagram aria-hidden />
            <strong className="brand-content-title">{t("agenda.seguir")}</strong>
            <button
              type="button"
              aria-label={t("common.close")}
              onClick={() => social.current?.close()}
            >
              <X aria-hidden />
            </button>
          </div>
          {instagram.map((contato) => {
            const profissional =
              vinculo?.loja.id === shop.id && landing.show_staff ? vinculo.profissional : undefined;
            const pessoal =
              profissional?.slug === slugContato &&
              instagramPublico(profissional?.instagram ?? "") === contato.usuario;
            const imagem = pessoal
              ? profissional?.foto
              : shop.logo_url && enderecoPublicoDaLogo(shop.logo_url);
            return (
              <a
                className="janela-linha"
                key={contato.href}
                href={contato.href}
                target="_blank"
                rel="noreferrer"
                onClick={() => social.current?.close()}
              >
                <span
                  className="contato-instagram"
                  data-pessoal={pessoal}
                  style={{
                    backgroundColor: pessoal ? undefined : shop.logo_background_color || "#fff",
                  }}
                >
                  {imagem ? <img alt="" src={imagem} /> : <Instagram aria-hidden />}
                </span>
                <span>
                  <strong>{contato.nome}</strong>
                  <small>@{contato.usuario}</small>
                </span>
                <ArrowUpRight aria-hidden />
              </a>
            );
          })}
        </dialog>
      )}
    </div>
  );
}
