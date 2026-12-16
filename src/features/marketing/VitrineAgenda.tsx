import { assinaturaDaAgenda } from "./identidade-agenda";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Instagram, MapPin, MessageCircle, RefreshCw } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import { useI18n } from "@/lib/i18n";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { AgendamentoNaPagina } from "@/features/customer/AgendamentoPublico";

import { useHoraNaLoja } from "./useHoraNaLoja";
import {
  formatClock,
  groupHours,
  weekDayRanges,
  instagramUrl,
  mapsUrl,
  nextOpeningAfterToday,
  openStateAt,
  whatsappUrl,
  type LandingData,
} from "./shop-landing";
import type { PerfilPublico } from "./PerfilProfissional";
import "./vitrine-agenda.css";
import "./painel-publico.css";

function nomeCurto(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return partes.length === 1
    ? partes[0]
    : partes[0] + " " + Array.from(partes[partes.length - 1])[0].toLocaleUpperCase("pt-BR") + ".";
}

function Expediente({ data, hora }: { data: LandingData; hora: string }) {
  const { t, intlLocale } = useI18n();
  const [aberto, abrir] = useState(false);
  const controle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        abrir(false);
        controle.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberto]);
  const lista = new Intl.ListFormat(intlLocale);
  const fuso = data.shop.timezone.split("/").at(-1)?.replaceAll("_", " ");
  const { today, hours } = data;
  const estado = openStateAt(today, hora);
  const depois = nextOpeningAfterToday(hours, today.weekday);
  const dia = (n: number) =>
    new Intl.DateTimeFormat(intlLocale, { weekday: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2024, 0, 7 + n)),
    );
  const rotulo =
    estado.kind === "open"
      ? t("shopLanding.openUntil", { time: formatClock(estado.until, intlLocale) })
      : estado.kind === "later"
        ? t("shopLanding.opensAt", { time: formatClock(estado.opens, intlLocale) })
        : depois
          ? depois.inDays === 1
            ? t("shopLanding.closedOpensTomorrow", { time: formatClock(depois.opens, intlLocale) })
            : t("shopLanding.closedOpensDay", {
                day: dia(depois.weekday),
                time: formatClock(depois.opens, intlLocale),
              })
          : t("shopLanding.closedToday");
  return (
    <div className="va-horas">
      <button
        type="button"
        ref={controle}
        aria-expanded={aberto}
        aria-controls="va-semana"
        onClick={() => abrir(!aberto)}
      >
        <span>
          {rotulo}
          <ChevronDown size={15} aria-hidden />
        </span>
      </button>
      <div
        id="va-semana"
        inert={!aberto}
        onTransitionEnd={(e) => {
          if (
            aberto &&
            e.target === e.currentTarget &&
            e.propertyName === "grid-template-rows" &&
            e.currentTarget.getBoundingClientRect().bottom > window.innerHeight - 8
          )
            controle.current?.scrollIntoView({ block: "start", behavior: "smooth" });
        }}
      >
        <div>
          <section className="va-expediente">
            <h2>{t("shopLanding.hoursTitle")}</h2>
            {groupHours(hours).map((g) => {
              const curto = (n: number) => dia(n).replace(/-feira$/, "");
              const nomes = lista.format(
                weekDayRanges(g.days).map(([de, ate]) =>
                  de === ate
                    ? curto(de)
                    : t("shopLanding.dayRange", { from: curto(de), to: curto(ate) }),
                ),
              );
              const hoje = g.days.includes(today.weekday);
              return (
                <div key={g.days.join("-")} aria-current={hoje ? "date" : undefined}>
                  <span>
                    {nomes.charAt(0).toLocaleUpperCase(intlLocale) + nomes.slice(1)}
                    {hoje && " · " + t("booking.today")}
                  </span>
                  <b>
                    {g.is_open
                      ? formatClock(g.opens_at, intlLocale) +
                        " – " +
                        formatClock(g.closes_at, intlLocale)
                      : t("shopLanding.closed")}
                  </b>
                </div>
              );
            })}
            <small>
              {data.shop.timezone === "America/Sao_Paulo"
                ? t("dec.tz.zone.brasilia")
                : t("bookingRules.overview.timezone") + " · " + fuso}
            </small>
          </section>
        </div>
      </div>
    </div>
  );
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
  const pessoa = perfil?.profissional;
  const hora = useHoraNaLoja(shop.timezone);
  const indicador = useAtualizar();
  const social = useRef<HTMLDialogElement>(null);
  const foto = pessoa?.capa || pessoa?.foto || shop.hero_image_url;
  const [pronta, mostrar] = useState<string | null>(null);
  const [falhou, falhar] = useState<string | null>(null);
  const nome = shop.display_name || shop.name;
  const insta = landing.enabled ? instagramUrl(landing.instagram) : null;
  const mapa = landing.enabled ? mapsUrl(landing.address) : null;
  const contato = landing.enabled ? whatsappUrl(landing.whatsapp) : null;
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
              {insta && (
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
              {contato && (
                <a href={contato} target="_blank" rel="noreferrer">
                  <MessageCircle size={18} />
                  {t("shopLanding.whatsapp")}
                </a>
              )}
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
      {insta && (
        <dialog ref={social} className="va-social" aria-label={t("shopLanding.instagram")}>
          <Instagram />
          <strong>{nome}</strong>
          <span>{landing.instagram}</span>
          <a href={insta} target="_blank" rel="noreferrer">
            {t("agenda.seguir")}
          </a>
          <form method="dialog">
            <button>{t("common.close")}</button>
          </form>
        </dialog>
      )}
    </div>
  );
}
