import { useState, useLayoutEffect, useRef } from "react";
import { ChevronRight, Check, UserRound, ArrowUp, UsersRound } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { StaffPhoto } from "@/components/ui/staff-photo";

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
};

export function PainelEquipe({
  equipe,
  fixo,
  selecionado,
  sugerido,
  servico,
  marcar,
  voltarEquipe,
  horaAtalho,
  favorito,
  exibirLista,
  alterarLista,
  complemento,
}: OpcoesEquipe & {
  favorito?: string | null;
  exibirLista?: boolean;
  alterarLista?: (lista: boolean) => void;
  complemento?: React.ReactNode;
}) {
  const { t } = useI18n();
  const [listaLocal, mudar] = useState(false);
  const lista = exibirLista ?? listaLocal;
  const [busca, buscar] = useState("");
  const grade = useRef<HTMLDivElement>(null);
  const antes = useRef<Map<Element, DOMRect> | null>(null);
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
      {!voltarEquipe && !fixo && (
        <div className="dupla">
          <h2 className="brand-content-title">
            <UsersRound aria-hidden />
            {t("access.choose")}
          </h2>
          {equipe.length > 1 && (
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
      )}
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
