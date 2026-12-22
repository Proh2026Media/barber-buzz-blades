import { useEffect, useRef, useState, type ReactNode } from "react";
import { Clock3, Timer } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { linkAgenda } from "@/features/site/modelo";
import { etapaDoPrazo, relogio, type Prazo } from "./prazo";
import { consultarPrazo } from "./reserva-temporaria";
import "./contagem.css";

export function PrazoNoAcesso({ loja, children }: { loja: string | null; children?: ReactNode }) {
  const p = loja ? consultarPrazo(loja) : null;
  return p ? (
    <Contagem key={p.id} prazo={p} noAcesso>
      {children}
    </Contagem>
  ) : (
    (children ?? null)
  );
}

export function PrazoEncerrado({ voltar }: { voltar?: string }) {
  const { t } = useI18n();
  return (
    <div className="fim-da-reserva">
      <p role="status">
        <Clock3 aria-hidden size={18} />
        {t("prazo.fim")}
      </p>
      {voltar && <a href={voltar}>{t("prazo.escolher")}</a>}
    </div>
  );
}

export function Contagem({
  prazo,
  encerrar,
  liberar,
  noAcesso,
  children,
}: {
  prazo: Prazo;
  encerrar?: () => void;
  liberar?: () => void;
  noAcesso?: boolean;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const [agora, atualizar] = useState(Date.now);
  const acao = useRef(encerrar);
  acao.current = encerrar;
  useEffect(() => {
    let timer: number,
      terminou = false;
    function conferir() {
      window.clearTimeout(timer);
      if (terminou) return;
      const agora = Date.now();
      atualizar(agora);
      const { esperar } = etapaDoPrazo(prazo.limite, agora);
      if (!esperar) {
        terminou = true;
        acao.current?.();
        return;
      }
      timer = window.setTimeout(conferir, esperar);
    }
    conferir();
    document.addEventListener("visibilitychange", conferir);
    window.addEventListener("pageshow", conferir);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", conferir);
      window.removeEventListener("pageshow", conferir);
    };
  }, [prazo.id, prazo.limite]);

  const { etapa, minutos } = etapaDoPrazo(prazo.limite, agora);
  if (etapa === "fim") {
    return (
      <PrazoEncerrado
        voltar={noAcesso ? linkAgenda({ service: prazo.servico }, prazo.slug) : undefined}
      />
    );
  }
  const contagem = etapa === "contagem";
  return (
    <>
      {children}
      <div className="tempo-da-reserva">
        <span className="sr-only" role="status">
          {contagem && t("prazo.ultimoMinuto")}
        </span>
        {contagem ? (
          <span role="timer" aria-live="off">
            <Timer aria-hidden size={17} />
            <span>{t("prazo.contagem")}</span>
            <strong>{relogio(prazo.limite, agora)}</strong>
          </span>
        ) : (
          <p className="aviso-de-prazo">{t("prazo.aviso", { minutos })}</p>
        )}
        {liberar && (
          <button type="button" onClick={liberar}>
            {t("prazo.liberar")}
          </button>
        )}
      </div>
    </>
  );
}
