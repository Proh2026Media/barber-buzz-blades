import { Expediente } from "./Expediente";
import { assinaturaDaAgenda } from "./identidade-agenda";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { Instagram, MapPin, MessageCircle, RefreshCw } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import { useI18n } from "@/lib/i18n";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { AgendamentoNaPagina } from "@/features/customer/AgendamentoPublico";

import { useHoraNaLoja } from "./useHoraNaLoja";
import { contatosDaVitrine, mapsUrl, type LandingData } from "./shop-landing";
import type { PerfilPublico } from "./PerfilProfissional";
import "./vitrine-agenda.css";
import "./painel-publico.css";

function nomeCurto(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return partes.length === 1
    ? partes[0]
    : partes[0] + " " + Array.from(partes[partes.length - 1])[0].toLocaleUpperCase("pt-BR") + ".";
}

// A atualização nativa continua no navegador. Completar o gesto em modo instalado.
function useAtualizar() {
  const indicador = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = indicador.current;
    if (!el) return;
    let inicio: number | null = null,
      dist = 0,
      x = 0;
    function limpar() {
      inicio = null;
      dist = 0;
      el!.style.opacity = "0";
    }
    function comecar(e: TouchEvent) {
      limpar();
      if (
        window.scrollY > 0 ||
        e.touches.length !== 1 ||
        (window.visualViewport?.scale ?? 1) > 1 ||
        document.querySelector("dialog[open],[role=dialog]") ||
        (e.target as Element).closest("input,textarea,select")
      )
        return;
      inicio = e.touches[0].clientY;
      x = e.touches[0].clientX;
    }
    function mover(e: TouchEvent) {
      if (inicio === null) return;
      if (e.touches.length !== 1 || window.scrollY > 0 || !e.cancelable) return limpar();
      dist = e.touches[0].clientY - inicio;
      if (dist < 0 || Math.abs(e.touches[0].clientX - x) > Math.max(8, dist)) return limpar();
      if (dist < 4) return;
      e.preventDefault();
      el!.style.opacity = String(Math.min(1, dist / 95));
      el!.style.transform =
        "translateY(" + Math.min(56, dist / 2) + "px) rotate(" + dist * 2 + "deg)";
    }
    function soltar() {
      const pronto = dist >= 100;
      limpar();
      if (pronto) window.location.reload();
    }
    window.addEventListener("touchstart", comecar, { passive: true });
    window.addEventListener("touchmove", mover, { passive: false });
    window.addEventListener("touchend", soltar);
    window.addEventListener("touchcancel", limpar);
    return () => {
      window.removeEventListener("touchstart", comecar);
      window.removeEventListener("touchmove", mover);
      window.removeEventListener("touchend", soltar);
      window.removeEventListener("touchcancel", limpar);
    };
  }, []);
  return indicador;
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
  const { t } = useI18n();
  const demo = useDemo();
  const pessoa = perfil?.profissional;
  const hora = useHoraNaLoja(shop.timezone);
  const indicador = useAtualizar();
  const social = useRef<HTMLDialogElement>(null);
  const foto = pessoa?.capa || pessoa?.foto || shop.hero_image_url;
  const [pronta, mostrar] = useState<string | null>(null);
  const [falhou, falhar] = useState<string | null>(null);
  const nome = shop.display_name || shop.name;
  const [escolha, definirContato] = useState<string | null>(null);
  const slugContato = pessoa?.slug ?? escolha;
  // No link pessoal o perfil já veio da rota. Na vitrine consultamos só quem foi escolhido.
  const consultaContato = useQuery({
    queryKey: ["contato-do-perfil", shop.id, host, escolha],
    enabled: !demo && !pessoa && !!escolha && landing.enabled && landing.show_staff,
    staleTime: 60_000,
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
  const { instagram, whatsapp } = contatosDaVitrine(
    data,
    slugContato,
    perfil ?? (demo || consultaContato.isError ? null : consultaContato.data),
  );
  const mapa = landing.enabled ? mapsUrl(landing.address) : null;
  const slogan = pessoa?.bio || landing.headline || shop.tagline;
  const [logoIndisponivel, marcarFalha] = useState<string | null>(null);
  const marcaTexto = assinaturaDaAgenda(shop.slug, shop.logo_url, nome);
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
  return (
    <div className="va">
      <div ref={indicador} aria-hidden className="va-atualizar">
        <RefreshCw />
      </div>
      <div className="va-pagina">
        <header className="va-cabeca">
          <div className="va-topo">
            {foto && falhou !== foto && (
              <div className="va-recorte" data-pronta={pronta === foto}>
                <img
                  key={foto}
                  src={foto}
                  alt=""
                  fetchPriority="high"
                  onLoad={() => mostrar(foto)}
                  onError={() => falhar(foto)}
                />
              </div>
            )}
            <div className="va-controles">
              {instagram.length > 0 && (
                <button
                  type="button"
                  aria-label={t("shopLanding.instagram")}
                  aria-haspopup="dialog"
                  onClick={() => social.current?.showModal()}
                >
                  <Instagram />
                </button>
              )}
              <ThemeToggle buttonClassName="va-tema" />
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
            ) : (
              assinatura
            )}
          </h1>
          {slogan && <p className="va-lema">{slogan}</p>}
          {landing.enabled && landing.show_hours && data.hours.length > 0 && (
            <Expediente data={data} hora={hora} />
          )}
        </header>
        <main className="va-conteudo">
          {landing.enabled && (pessoa || (landing.show_staff && landing.show_services)) ? (
            <AgendamentoNaPagina
              host={host}
              loja={shop.slug}
              lojaId={shop.id}
              equipe={!pessoa}
              barber={pessoa?.slug}
              aoEscolherContato={pessoa ? undefined : definirContato}
              vitrine={data}
              atual={atual}
            />
          ) : (
            <a className="action-button action-confirm" href="/app?tab=agendar">
              {t("booking.title")}
            </a>
          )}
          {landing.enabled && landing.about && !pessoa && (
            <section>
              <h2 className="font-bold">{t("shopLanding.about")}</h2>
              <p className="whitespace-pre-line">{landing.about}</p>
            </section>
          )}
          <footer>
            <div className="va-acoes">
              {mapa && (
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
        <dialog ref={social} className="va-social" aria-label={t("shopLanding.instagram")}>
          <Instagram aria-hidden />
          <strong>{t("agenda.seguir")}</strong>
          {instagram.map((contato) => (
            <a key={contato.href} href={contato.href} target="_blank" rel="noreferrer">
              <strong>{contato.nome}</strong>
              <span>@{contato.usuario}</span>
            </a>
          ))}
          <form method="dialog">
            <button>{t("common.close")}</button>
          </form>
        </dialog>
      )}
    </div>
  );
}
