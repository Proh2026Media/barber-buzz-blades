import { useDemo } from "@/features/demo/context";
import { useState, useLayoutEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Check, UserRound, ArrowUp, CalendarDays, UsersRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { useI18n } from "@/lib/i18n";
import { StaffPhoto } from "@/components/ui/staff-photo";
import { formatClock, type LandingData } from "./shop-landing";
import { useHoraNaLoja } from "./useHoraNaLoja";
import { horarioPreferido } from "./horario-preferido";

type Membro = { profissional: string; pessoa: string; foto: string | null; bio: string | null };
type OpcoesEquipe = {
  equipe: Membro[];
  fixo?: string;
  selecionado?: string;
  sugerido?: string;
  servico?: string;
  marcar: (slug: string) => void;
  voltarEquipe?: () => void;
  horaAtalho?: string;
  verDias: () => void;
  proximo: (hora?: string) => void;
};

export function EquipeVitrine({
  data,
  atual,
  ...opcoes
}: OpcoesEquipe & { data: LandingData; atual: boolean }) {
  const { equipe, fixo, selecionado, servico } = opcoes;
  const agora = useHoraNaLoja(data.shop.timezone);
  const { session } = useAuthSession();
  const demo = useDemo();
  const usuario = demo ? undefined : session?.user.id;
  const { shop, today, landing } = data;
  const permite = atual && landing.show_today && landing.enabled && !!today.date;
  const ritmo = useQuery({
    queryKey: ["agenda-ritmo", shop.id, usuario, today.date],
    enabled: !!usuario && permite,
    retry: false,
    queryFn: async ({ signal }) => {
      if (demo || !usuario) return null;
      const resposta = await supabase
        .from("appointments")
        .select("starts_at")
        .eq("barbershop_id", shop.id)
        .eq("customer_id", usuario)
        .eq("status", "completed")
        .order("starts_at", { ascending: false })
        .limit(50)
        .abortSignal(signal);
      if (resposta.error) return null;
      return horarioPreferido(
        resposta.data.map((v) => v.starts_at),
        today.date,
        shop.timezone,
      );
    },
  });
  const vagas =
    permite && !servico
      ? [
          ...new Set(
            data.staff
              .filter(
                (m) =>
                  m.offers_services &&
                  m.booking_slug &&
                  (!selecionado || selecionado === m.booking_slug) &&
                  (!fixo || fixo === m.booking_slug) &&
                  equipe.some((e) => e.profissional === m.booking_slug),
              )
              .flatMap((m) => m.free_today)
              .filter((h) => h > agora),
          ),
        ].sort()
      : [];

  return <PainelEquipe {...opcoes} vagas={vagas} habitual={ritmo.data} />;
}

export function PainelEquipe({
  equipe,
  fixo,
  selecionado,
  sugerido,
  servico,
  marcar,
  voltarEquipe,
  horaAtalho,
  verDias,
  proximo,
  vagas,
  habitual,
  favorito,
  exibirLista,
  alterarLista,
  complemento,
}: OpcoesEquipe & {
  vagas: string[];
  habitual?: number | null;
  favorito?: string | null;
  exibirLista?: boolean;
  alterarLista?: (lista: boolean) => void;
  complemento?: React.ReactNode;
}) {
  const { t, intlLocale } = useI18n();
  const [listaLocal, mudar] = useState(false);
  const lista = exibirLista ?? listaLocal;
  const [busca, buscar] = useState("");
  const grade = useRef<HTMLDivElement>(null);
  const antes = useRef<Map<Element, DOMRect> | null>(null);
  const distancia = (h: string) =>
    Math.abs(Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) - (habitual ?? 0));
  const preferido =
    habitual != null
      ? vagas.filter((h) => distancia(h) <= 30).sort((a, b) => distancia(a) - distancia(b))[0]
      : undefined;
  const vaga = preferido ?? vagas[0];
  const normalizar = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const muitos = equipe.length > 6;
  const visiveis = equipe.filter(
    (m) => !muitos || normalizar(m.pessoa).includes(normalizar(busca.trim())),
  );
  useLayoutEffect(() => {
    const inicio = antes.current;
    antes.current = null;
    if (!inicio || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const [el, r] of inicio) {
      const fim = el.getBoundingClientRect();
      if (!fim.width || !fim.height) continue;
      el.animate(
        [
          {
            transformOrigin: "0 0",
            transform:
              "translate(" +
              (r.x - fim.x) +
              "px," +
              (r.y - fim.y) +
              "px) scale(" +
              r.width / fim.width +
              "," +
              r.height / fim.height +
              ")",
          },
          { transformOrigin: "0 0", transform: "none" },
        ],
        { duration: 360, easing: "cubic-bezier(.22,.72,.22,1)" },
      );
    }
  }, [lista]);
  function alternar() {
    antes.current = new Map(
      Array.from(grade.current?.querySelectorAll(".retrato, .escolher") ?? [], (el) => [
        el,
        el.getBoundingClientRect(),
      ]),
    );
    if (alterarLista) alterarLista(!lista);
    else mudar(!lista);
  }
  return (
    <section className="cab" data-visual={voltarEquipe ? "integrada" : lista ? "lista" : "grade"}>
      {voltarEquipe && !fixo && (
        <button
          type="button"
          onClick={voltarEquipe}
          className="escolha-equipe"
          data-inicial={!selecionado && !servico && !horaAtalho}
        >
          {selecionado ? <Check aria-hidden /> : <UserRound aria-hidden />}
          <span>
            <strong className="brand-content-title">
              {equipe.find((p) => p.profissional === selecionado)?.pessoa ?? t("access.choose")}
            </strong>
            <small>{t(selecionado ? "booking.changeStaff" : "site.equipe")}</small>
          </span>
          <ArrowUp aria-hidden />
        </button>
      )}
      {!voltarEquipe && (
        <h2 className="titulo-agenda-integrada brand-content-title hidden">
          {fixo ? <CalendarDays aria-hidden /> : <UsersRound aria-hidden />}
          {t(fixo ? "site.agendar" : "access.choose")}
        </h2>
      )}
      <div className="dupla">
        {!vaga && (
          <button type="button" id="proximo" className="principal" onClick={verDias}>
            <strong>{t(servico ? "booking.step.when" : "shopLanding.otherDays")}</strong>
          </button>
        )}
        {vaga && (
          <button
            type="button"
            id="proximo"
            className="principal"
            aria-pressed={horaAtalho === vaga}
            onClick={() => proximo(horaAtalho === vaga ? undefined : vaga)}
          >
            <span className="inteiro">
              <strong>{t(preferido ? "agenda.habitual" : "shopLanding.nextFree")}</strong>
              <span>
                {t("shopLanding.today")} · {formatClock(vaga, intlLocale)}
              </span>
            </span>
          </button>
        )}
        {!fixo && !voltarEquipe && equipe.length > 1 && (
          <button
            type="button"
            className="modo"
            onClick={alternar}
            aria-label={t(lista ? "brand.catalog.grid" : "brand.catalog.list")}
          >
            <svg
              aria-hidden
              className="va-icone"
              width="23"
              height="23"
              data-lista={lista}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            >
              <rect />
              <rect />
              <rect />
              <rect />
              <path d="M3 12h.02M8 12H21" />
            </svg>
          </button>
        )}
      </div>
      {!fixo && !voltarEquipe && (
        <section
          className={
            "equipe folha va-etapa " + (muitos ? "numerosa" : equipe.length > 2 ? "media" : "")
          }
          id="va-equipe"
          aria-label={t("booking.staff")}
        >
          {muitos && (
            <input
              type="search"
              className="min-h-11 w-full rounded-[var(--control-radius)] bg-card px-3"
              value={busca}
              onChange={(e) => buscar(e.target.value)}
              aria-label={t("shop.staff.search")}
              placeholder={t("shop.staff.search")}
            />
          )}
          <div ref={grade} className="galeria">
            {visiveis.map((m) => {
              const ativo = selecionado === m.profissional;
              return (
                <div className="profissional" key={m.profissional}>
                  <div className="retrato" aria-hidden>
                    <StaffPhoto
                      src={m.foto}
                      fallback={<span className="monograma">{m.pessoa.slice(0, 1)}</span>}
                    />
                  </div>
                  <button
                    type="button"
                    className="escolher"
                    aria-pressed={ativo}
                    onClick={() => marcar(m.profissional)}
                  >
                    <span className="nome">
                      {m.pessoa}
                      {favorito === m.profissional ? (
                        <small className="block">{t("booking.favorite")}</small>
                      ) : (
                        sugerido === m.profissional && (
                          <small className="block">{t("booking.suggested")}</small>
                        )
                      )}
                    </span>
                    {ativo ? <Check /> : <ChevronRight />}
                  </button>
                </div>
              );
            })}
          </div>
          {selecionado && (
            <button
              type="button"
              className="toda equipeCompleta"
              onClick={() => {
                buscar("");
                marcar("");
              }}
            >
              {t("agenda.todos")}
            </button>
          )}
        </section>
      )}
      {complemento}
    </section>
  );
}
