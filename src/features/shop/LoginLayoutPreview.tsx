import type { CSSProperties } from "react";
import type { ModeloSite } from "@/features/site/modelo";
import type { BrandLoginLayout } from "@/lib/shop/branding";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";

/** Esquema do enquadramento. A prévia completa abaixo usa a tela de entrada. */
export function LoginLayoutPreview({
  modelo,
  layout,
  imageUrl,
  cor,
}: {
  modelo?: ModeloSite;
  layout: BrandLoginLayout;
  imageUrl: string;
  cor: string;
}) {
  return (
    <span
      className={`login-model-preview login-model-preview-${layout}`}
      data-modelo={modelo}
      style={{ "--cor-amostra": cor } as CSSProperties}
      aria-hidden="true"
    >
      <img src={enderecoPublicoDaLogo(imageUrl)} alt="" className="login-model-preview-photo" />
      <span className="login-model-preview-form">
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}
