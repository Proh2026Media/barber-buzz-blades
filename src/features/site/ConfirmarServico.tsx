import { useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ChevronRight, Clock3, LayoutList, Scissors, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { FotoServico } from "./MidiaModelo";
import { fecharPorFora } from "./fechar-por-fora";
import { duracao, linkAgenda, type Destino, type Oferta } from "./modelo";
import { usePreco } from "./usePreco";

// Explorar a vitrine não altera uma seleção que o cliente já tenha na agenda.
export function ConfirmarServico({
  destino,
  servicos,
  integrado,
  fixo,
  confirmar,
  fechar,
}: {
  destino: Destino;
  servicos: Oferta[];
  integrado: boolean;
  fixo?: string;
  confirmar?: (destino: Destino) => void;
  fechar: () => void;
}) {
  const { t } = useI18n();
  const preco = usePreco();
  const janela = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [id, consultar] = useState(destino.service);
  const oferta = servicos.find((s) => s.id === id);
  useLayoutEffect(() => {
    const dialogo = janela.current!;
    if (!dialogo.open) dialogo.showModal();
    dialogo.scrollTop = 0;
    dialogo.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [id]);
  const escolha = { ...destino, service: oferta?.id };
  const continuar = () => {
    janela.current?.close();
    confirmar?.(escolha);
  };
  const acao = (
    <>
      {t("site.selecionarServico")}
      <ArrowRight aria-hidden />
    </>
  );

  return (
    <dialog
      ref={janela}
      className="janela-vitrine consulta-servico"
      aria-labelledby={titulo}
      onClick={fecharPorFora}
      onClose={fechar}
    >
      <div className="janela-titulo">
        <Scissors aria-hidden />
        <h2 tabIndex={-1} id={titulo} className="brand-content-title">
          {t(oferta ? "booking.service" : "shopLanding.servicesTitle")}
        </h2>
        <button
          type="button"
          aria-label={t("common.close")}
          onClick={() => janela.current?.close()}
        >
          <X aria-hidden />
        </button>
      </div>
      {oferta ? (
        <>
          <div className="consulta-ficha">
            <span className="consulta-foto">
              <FotoServico s={oferta} />
            </span>
            <div>
              <strong className="brand-content-title">{oferta.nome}</strong>
              <span className="consulta-preco">{preco(oferta)}</span>
              <span className="consulta-tempo">
                <Clock3 aria-hidden />
                {duracao(oferta)}
              </span>
            </div>
          </div>
          {oferta.descricao && <p className="consulta-descricao">{oferta.descricao}</p>}
          {integrado ? (
            <button type="button" className="consulta-acao" onClick={continuar}>
              {acao}
            </button>
          ) : (
            <a className="consulta-acao" href={linkAgenda(escolha, fixo)} onClick={continuar}>
              {acao}
            </a>
          )}
          {servicos.length > 1 && (
            <button
              type="button"
              className="consulta-acao consulta-mais"
              onClick={() => consultar(undefined)}
            >
              <LayoutList aria-hidden />
              {t("site.verMaisServicos")}
            </button>
          )}
        </>
      ) : (
        servicos.map((s) => (
          <button key={s.id} type="button" className="janela-linha" onClick={() => consultar(s.id)}>
            <span className="consulta-foto">
              <FotoServico s={s} />
            </span>
            <span>
              <strong>{s.nome}</strong>
              <small>
                {preco(s)} · {duracao(s)}
              </small>
            </span>
            <ChevronRight aria-hidden />
          </button>
        ))
      )}
    </dialog>
  );
}
