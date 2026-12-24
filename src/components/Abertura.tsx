import { createContext, useContext, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import type { MarcaDaPagina } from "@/lib/shop/marca-da-pagina";
import { useI18n } from "@/lib/i18n";

const MarcaDeAbertura = createContext<MarcaDaPagina | null>(null);

export function IdentidadeDeAbertura({
  marca,
  children,
}: {
  marca: MarcaDaPagina | null;
  children: ReactNode;
}) {
  return <MarcaDeAbertura.Provider value={marca}>{children}</MarcaDeAbertura.Provider>;
}

/** Mantém uma única marca montada enquanto se resolvem a rota, a loja, as fontes e a capa. */
export function EntradaDaVitrine({
  pendente,
  children,
}: {
  pendente?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={pendente ? "entrada-vitrine entrada-pendente" : "entrada-vitrine"}>
      <div className="entrada-espera">
        <Abertura />
      </div>
      <div className="entrada-publica">{children}</div>
    </div>
  );
}

/** A identidade é resolvida pelo domínio que serviu o documento, inclusive antes da hidratação. */
export function Abertura({ erro, tentar }: { erro?: string; tentar?: () => void }) {
  const { t } = useI18n();
  const marca = useContext(MarcaDeAbertura);
  const [logoComFalha, definirLogoComFalha] = useState<string | null>(null);
  const [seloComFalha, definirSeloComFalha] = useState<string | null>(null);
  const logo = marca?.logo;
  const selo = marca?.selo;
  const imagem = logo && logo !== logoComFalha ? logo : selo && selo !== seloComFalha ? selo : null;
  function registrarFalha() {
    if (!imagem) return;
    if (imagem === logo) definirLogoComFalha(imagem);
    else definirSeloComFalha(imagem);
  }
  return (
    <div className="abertura-contexto">
      {erro ? (
        <>
          <p role="alert">{erro}</p>
          {tentar && (
            <button type="button" onClick={tentar}>
              {t("common.retry")}
            </button>
          )}
        </>
      ) : (
        <div role="status" className="abertura-marca">
          {imagem ? (
            <img
              key={imagem}
              ref={(elemento) => {
                // A tentativa do HTML pode ter terminado antes de o React assumir a página.
                if (elemento?.complete && elemento.naturalWidth === 0) registrarFalha();
              }}
              src={imagem}
              width="64"
              height="64"
              alt=""
              decoding="async"
              onError={registrarFalha}
            />
          ) : (
            <LoaderCircle aria-hidden className="size-8 motion-safe:animate-spin" />
          )}
          <span className="sr-only">{t("app.loading")}</span>
        </div>
      )}
    </div>
  );
}
