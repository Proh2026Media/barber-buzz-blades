import { useId, useRef, useState } from "react";
import { fecharPorFora } from "./fechar-por-fora";
import {
  ArrowDownRight,
  Check,
  CircleHelp,
  House,
  Images,
  MapPin,
  Menu,
  Scissors,
  Store,
  Users,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

const icones = {
  inicio: House,
  trabalhos: Images,
  servicos: Scissors,
  equipe: Users,
  espaco: Store,
  local: MapPin,
  visita: MapPin,
  perguntas: CircleHelp,
};

export function MenuPagina({
  itens,
  ir,
  atual,
}: {
  itens: readonly { id: string; rotulo: string }[];
  ir: (id: string, indice: number) => void;
  atual?: number;
}) {
  const { t } = useI18n();
  const alvo = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [aberto, definir] = useState(false);
  if (!itens.length) return null;
  return (
    <>
      <button
        className="menu-pagina"
        type="button"
        aria-label={t("site.menu")}
        aria-haspopup="dialog"
        aria-controls={id}
        aria-expanded={aberto}
        onClick={(e) => {
          const janela = alvo.current;
          if (!janela) return;
          const caixa = e.currentTarget.getBoundingClientRect();
          janela.style.setProperty("--menu-topo", Math.round(caixa.top) + "px");
          janela.style.setProperty(
            "--menu-direita",
            Math.round(document.documentElement.clientWidth - caixa.right) + "px",
          );
          janela.showModal();
          definir(true);
        }}
      >
        <Menu aria-hidden />
      </button>
      <dialog
        ref={alvo}
        id={id}
        aria-label={t("site.menu")}
        className="janela-vitrine menu-vitrine"
        onClick={fecharPorFora}
        onClose={() => definir(false)}
      >
        <div className="janela-titulo">
          <strong className="brand-content-title">{t("site.menu")}</strong>
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => alvo.current?.close()}
          >
            <X aria-hidden />
          </button>
        </div>
        {itens.map(({ id: chave, rotulo }, indice) => {
          const Icone = icones[chave as keyof typeof icones] ?? ArrowDownRight;
          return (
            <button
              type="button"
              key={chave}
              className="janela-linha"
              aria-current={atual === indice ? "location" : undefined}
              onClick={() => {
                alvo.current?.close();
                ir(chave, indice);
              }}
            >
              <Icone aria-hidden />
              <span>{rotulo}</span>
              {atual === indice ? <Check aria-hidden /> : <ArrowDownRight aria-hidden />}
            </button>
          );
        })}
      </dialog>
    </>
  );
}
