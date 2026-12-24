import { useI18n } from "@/lib/i18n";
import { useMedicao } from "./visita";
import "./site.css";
export function Medicao(props: Parameters<typeof useMedicao>[0]) {
  const { t } = useI18n();
  const { visivel, estado, permitir, recusar, opcoes } = useMedicao(props);
  if (!visivel) return null;
  return (
    <aside className="site-escolha" aria-label={t("privacy.analytics")}>
      {estado === "opcoes" || estado === "pendente" ? (
        <>
          <p>{t("intel.vitrine.consentir")}</p>
          <div className="site-linha">
            <button type="button" disabled={estado === "pendente"} onClick={() => void permitir()}>
              {t("site.aceitar")}
            </button>
            <button type="button" onClick={recusar}>
              {t("site.recusar")}
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={opcoes}>
          {t(estado === "aceita" ? "site.retirar" : "privacy.analytics")}
        </button>
      )}
    </aside>
  );
}
