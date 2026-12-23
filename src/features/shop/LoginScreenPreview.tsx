import { FotoDaEntrada, MarcaDaEntrada } from "@/features/auth/acesso/IdentidadeDaEntrada";
import { MarcaAurset } from "@/features/auth/acesso/MarcaAurset";
import { useDemo } from "@/features/demo/context";
import type { ModeloSite } from "@/features/site/modelo";
import type { CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Fingerprint,
  KeyRound,
  Languages,
  LockKeyhole,
  Mail,
  Moon,
  Sun,
  UserRound,
} from "lucide-react";
import { GoogleMark } from "@/features/auth/entry";
import {
  brandCornerClass,
  brandFontScopeClass,
  brandVariables,
  type BrandCornerStyle,
  type BrandLoginLayout,
} from "@/lib/shop/branding";
import { useI18n } from "@/lib/i18n";
import { BrandFontFace } from "./BrandFontFace";

export type LoginScreenPreviewProps = {
  modelo?: ModeloSite;
  layout: BrandLoginLayout;
  lojaId?: string;
  shopName: string;
  logoUrl?: string | null;
  logoBackgroundColor?: string | null;
  loginImageUrl?: string | null;
  primaryColor: string;
  accentColor: string;
  fontFamily: string;
  fontScope?: string;
  customFontUrl?: string | null;
  fontFaces?: unknown;
  headerFontWeight: number;
  headerFontStyle: string;
  cornerStyle: BrandCornerStyle;
  /** Encaixa a tela numa moldura do editor (sem 100dvh). */
  framed?: boolean;
  className?: string;
};

/**
 * Réplica visual da página /auth com a identidade em rascunho.
 * Só para prévia: campos e botões não enviam nada.
 */
export function LoginScreenPreview({
  modelo,
  layout,
  lojaId,
  shopName,
  logoUrl,
  logoBackgroundColor,
  loginImageUrl,
  primaryColor,
  accentColor,
  fontFamily,
  fontScope,
  customFontUrl,
  fontFaces,
  headerFontWeight,
  headerFontStyle,
  cornerStyle,
  framed = false,
  className = "",
}: LoginScreenPreviewProps) {
  const { t } = useI18n();
  // O cenário da prévia é o link HTTPS da loja, mesmo quando editado pelo painel da plataforma.
  const rapido = !useDemo();
  const chave =
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function" &&
    !!navigator.credentials;
  const style = brandVariables(
    primaryColor,
    accentColor,
    fontFamily,
    customFontUrl,
    headerFontWeight,
    headerFontStyle,
    cornerStyle,
  );

  return (
    <div
      className={`login-screen-preview ${framed ? "login-screen-preview-framed" : "login-screen-preview-full"} ${className}`}
      aria-hidden="true"
    >
      <div
        className={`acesso acesso-loja acesso-${layout} brand-page mb-page ${brandCornerClass(cornerStyle)} ${brandFontScopeClass(fontScope)}`}
        data-brand-preview=""
        data-modelo-entrada={modelo ?? "continua"}
        data-site-cliente={modelo ? true : undefined}
        style={style as CSSProperties}
      >
        <BrandFontFace url={customFontUrl} faces={fontFaces} />
        <div className="acesso-grade">
          <FotoDaEntrada foto={loginImageUrl} />
          <div className="acesso-lado-form">
            <div className="acesso-cartao">
              <div className="acesso-topo">
                <MarcaDaEntrada
                  lojaId={lojaId}
                  nome={shopName}
                  logo={logoUrl}
                  fundo={logoBackgroundColor}
                  primaria={primaryColor}
                  destaque={accentColor}
                />
                <span className="acesso-link acesso-link-suave">
                  <ArrowLeft aria-hidden />
                  {t("acesso.voltar.loja")}
                </span>
              </div>
              <div className="acesso-cabeca">
                <h3 className="acesso-titulo">{t("acesso.titulo.entrar")}</h3>
                <p className="acesso-sub">
                  {t(rapido ? "acesso.sub.rapido" : "acesso.sub.entrar")}
                </p>
              </div>
              <div className="acesso-abas">
                <span className="acesso-aba" role="tab" aria-selected="true">
                  {modelo && <KeyRound />}
                  {t("auth.tab.signin")}
                </span>
                <span className="acesso-aba" role="tab" aria-selected="false">
                  {modelo && <UserRound />}
                  {t("auth.tab.signup")}
                </span>
              </div>
              <div className="acesso-corpo">
                <div className={rapido ? "grid gap-3" : undefined}>
                  {rapido && chave && (
                    <span className="acesso-google">
                      <Fingerprint />
                      {t("rapido.chaveEntrar")}
                    </span>
                  )}
                  <div className="acesso-form">
                    <div className="acesso-campo">
                      <span className="acesso-rotulo">{t("auth.field.email")}</span>
                      <span className="acesso-entrada">
                        <Mail />
                        <span>{t("auth.field.emailPlaceholder")}</span>
                      </span>
                    </div>
                    {rapido ? (
                      <span className="acesso-botao">
                        <Mail />
                        {t("rapido.emailEntrar")}
                      </span>
                    ) : (
                      <>
                        <div className="acesso-campo">
                          <span className="acesso-rotulo">{t("auth.field.password")}</span>
                          <span className="acesso-entrada">
                            <LockKeyhole />
                            <span>{t("entry.signin.passwordPlaceholder")}</span>
                            <Eye />
                          </span>
                        </div>
                        <div className="acesso-linha-fim">
                          <span className="acesso-link">{t("auth.forgot")}</span>
                        </div>
                        <span className="acesso-botao">
                          {t("auth.submit.signin")} <ArrowRight />
                        </span>
                      </>
                    )}
                  </div>
                  {rapido && (
                    <span className="acesso-link acesso-link-centro">{t("rapido.senha")}</span>
                  )}
                </div>
                <p className="acesso-ou">{t("acesso.ou")}</p>
                <span className="acesso-google">
                  <GoogleMark />
                  {t("auth.google")}
                </span>
                <p className="acesso-aceite">
                  {t("auth.terms.before")} <u>{t("auth.terms.link")}</u> {t("auth.terms.and")}{" "}
                  <u>{t("auth.privacy.link")}</u> {t("cad.cliente.terms.age")}
                </p>
              </div>
            </div>
            <p className="acesso-selo">
              {t("acesso.selo")}
              <MarcaAurset />
            </p>
          </div>
        </div>
        <div className="acesso-barra">
          <span className="app-icon-button">
            <Languages size={20} />
          </span>
          <span className="app-icon-button">
            <Moon size={20} className="dark:hidden" />
            <Sun size={20} className="hidden dark:block" />
          </span>
        </div>
      </div>
    </div>
  );
}
