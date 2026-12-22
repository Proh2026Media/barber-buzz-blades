import { useI18n } from "@/lib/i18n";

/** Ilustração exclusiva da entrada da plataforma. */
export function PainelAcesso() {
  const { t } = useI18n();
  return (
    <div className="acesso-painel" aria-hidden="true">
      <span className="acesso-forma acesso-forma-quarto" />
      <span className="acesso-forma acesso-forma-meia" />
      {/* Na Aurset a pílula traz um estado ("Aberto agora"); vazia, parecia rótulo sem texto. */}
      <span className="acesso-forma acesso-forma-pilula">
        <>
          <i />
          {t("landing.scenePill")}
        </>
      </span>
      <span className="acesso-forma acesso-forma-anel" />
      <div className="acesso-cena">
        <div className="acesso-arco">
          <img
            src="/images/aurset/maos-768.webp"
            alt=""
            width={768}
            height={1024}
            decoding="async"
          />
        </div>

        <div className="acesso-agenda">
          <p className="acesso-agenda-topo">{t("acesso.painel.hoje")}</p>
          <p className="acesso-agenda-linha">
            <span className="acesso-agenda-hora">14:30</span>
            <span>{t("acesso.painel.servico")}</span>
            <span className="acesso-agenda-selo">{t("acesso.painel.status")}</span>
          </p>
          <p className="acesso-agenda-linha">
            <span className="acesso-agenda-hora">16:00</span>
            <span>{t("acesso.painel.servico2")}</span>
            <span className="acesso-agenda-selo acesso-agenda-selo-2">
              {t("acesso.painel.status2")}
            </span>
          </p>
        </div>
      </div>
      <div className="acesso-frase">
        <p className="acesso-frase-titulo">{t("acesso.painel.titulo")}</p>
        <p className="acesso-frase-texto">{t("acesso.painel.texto")}</p>
      </div>
    </div>
  );
}
