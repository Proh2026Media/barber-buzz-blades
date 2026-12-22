import { useContext, useEffect, useState, type ContextType, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Maximize2, Smartphone, X, Zap } from "lucide-react";
import { Tag } from "@/components/visual";
import { useI18n } from "@/lib/i18n";
import { ConviteDeInstalacao, observarConvite } from "@/lib/pwa-install";

/** Nunca por cima da entrada e do cadastro: o convite não cobre formulário. */
function hiddenOn(pathname: string) {
  return (
    pathname.startsWith("/auth") ||
    pathname.startsWith("/cadastrar") ||
    pathname.startsWith("/convite")
  );
}

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const [convite, definir] = useState<ContextType<typeof ConviteDeInstalacao>>(null);
  useEffect(() => observarConvite(definir), []);
  return <ConviteDeInstalacao.Provider value={convite}>{children}</ConviteDeInstalacao.Provider>;
}

/** Dentro dos painéis, participa da rolagem do conteúdo; fora deles, usa o fluxo da página. */
export function PwaInstallBanner({ fallback = false }: { fallback?: boolean }) {
  const { t } = useI18n();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const install = useContext(ConviteDeInstalacao);
  const workspace = ["/app", "/shop", "/shop/pontos", "/demo", "/platform"].includes(
    pathname.replace(/\/+$/, ""),
  );
  if (!install || (fallback && workspace) || hiddenOn(pathname)) return null;

  return (
    <div className={`pwa-install-banner mx-auto mb-4 w-full max-w-3xl ${fallback ? "p-3" : ""}`}>
      <section
        aria-label={t("entry.pwa.title")}
        className="pwa-install-card entry-result-card w-full p-3"
      >
        <div className="flex items-start gap-3">
          <img
            src={`/identidade/icone?dominio=${encodeURIComponent(window.location.hostname)}`}
            alt=""
            className="pwa-install-icon size-12 shrink-0 rounded-[var(--control-radius)]"
          />
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-bold tracking-tight">{t("entry.pwa.title")}</p>
          </div>
          <button
            type="button"
            aria-label={t("ui.pwa.dismiss")}
            className="app-icon-button -me-1 -mt-1 size-11 shrink-0"
            onClick={install.dispensar}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Tag icon={Zap}>{t("entry.pwa.oneTap")}</Tag>
          <Tag icon={Maximize2}>{t("entry.pwa.fullScreen")}</Tag>
        </div>
        <button
          type="button"
          className="action-button action-confirm mt-3 w-full"
          onClick={() => void install.instalar()}
        >
          <Smartphone aria-hidden="true" />
          {t("entry.pwa.add")}
        </button>
      </section>
    </div>
  );
}
