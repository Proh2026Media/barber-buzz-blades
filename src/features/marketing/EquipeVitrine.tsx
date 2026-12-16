import { useDemo } from "@/features/demo/context";
import { useState, useLayoutEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { useI18n } from "@/lib/i18n";
import { StaffPhoto } from "@/components/ui/staff-photo";
import { formatClock, type LandingData } from "./shop-landing";
import { useHoraNaLoja } from "./useHoraNaLoja";
import { horarioPreferido } from "./horario-preferido";

type Membro = { profissional: string; pessoa: string; foto: string | null; bio: string | null };
export function EquipeVitrine({
  data,
  atual,
  equipe,
  fixo,
  selecionado,
  sugerido,
  servico,
  marcar,
  horaAtalho,
  proximo,
}: {
  data: LandingData;
  atual: boolean;
  equipe: Membro[];
  fixo?: string;
  selecionado?: string;
  sugerido?: string;
  servico?: string;
  marcar: (slug: string) => void;
  horaAtalho?: string;
  proximo: (hora?: string) => void;
}) {
  const { t, intlLocale } = useI18n();
  const [lista, mudar] = useState(false);
  const [busca, buscar] = useState("");
  const grade = useRef<HTMLDivElement>(null);
  const antes = useRef<Map<Element, DOMRect> | null>(null);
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
  const habitual = ritmo.data;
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
      Array.from(grade.current?.querySelectorAll("button > *") ?? [], (el) => [
        el,
        el.getBoundingClientRect(),
      ]),
    );
    mudar(!lista);
  }
  return (
    <>
      <div className="va-atalhos">
        {vaga && (
          <button
            type="button"
            aria-pressed={horaAtalho === vaga}
            onClick={() => proximo(horaAtalho === vaga ? undefined : vaga)}
          >
            <strong>{t(preferido ? "agenda.habitual" : "shopLanding.nextFree")}</strong>
            <span>
              {t("shopLanding.today")} · {formatClock(vaga, intlLocale)}
            </span>
          </button>
        )}
        {!fixo && equipe.length > 1 && (
          <button
            type="button"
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
      {!fixo && (
        <section className="va-etapa space-y-3" id="va-equipe" aria-label={t("booking.staff")}>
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
          <div ref={grade} className="va-equipe" data-lista={lista} data-muitos={equipe.length > 2}>
            {visiveis.map((m) => {
              const ativo = selecionado === m.profissional;
              return (
                <button
                  type="button"
                  key={m.profissional}
                  aria-pressed={ativo}
                  onClick={() => marcar(m.profissional)}
                >
                  <StaffPhoto
                    src={m.foto}
                    fallback={
                      <span aria-hidden className="va-iniciais">
                        {m.pessoa.slice(0, 1)}
                      </span>
                    }
                  />
                  <strong>
                    {m.pessoa}
                    {sugerido === m.profissional && <small>{t("booking.suggested")}</small>}
                    {ativo ? <Check size={17} /> : <ChevronRight size={17} />}
                  </strong>
                </button>
              );
            })}
          </div>
          {selecionado && (
            <button
              type="button"
              className="min-h-11 underline"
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
    </>
  );
}
