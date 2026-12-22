import { useState } from "react";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import { DEFAULT_LOGIN_IMAGE } from "@/lib/shop/branding";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";

/** A mesma fotografia, inclusive o fallback, na prévia e em todos os passos do acesso. */
export function FotoDaEntrada({ foto }: { foto?: string | null }) {
  const [indisponivel, falhou] = useState<string>();
  const imagem = foto ? enderecoPublicoDaLogo(foto) : DEFAULT_LOGIN_IMAGE;
  const origem = indisponivel === imagem ? DEFAULT_LOGIN_IMAGE : imagem;
  return (
    <div className="entrada-foto" aria-hidden="true">
      <img
        key={origem}
        alt=""
        src={origem}
        fetchPriority="high"
        onError={origem === DEFAULT_LOGIN_IMAGE ? undefined : () => falhou(origem)}
      />
    </div>
  );
}

type Marca = {
  lojaId?: string | null;
  nome: string;
  logo?: string | null;
  fundo?: string | null;
  primaria?: string | null;
  destaque?: string | null;
};

export function MarcaDaEntrada({ lojaId, nome, logo, fundo, primaria, destaque }: Marca) {
  const [indisponivel, falhou] = useState<string>();
  return (
    <div className="acesso-marca">
      <span
        className="acesso-marca-logo quadro-logo-loja"
        style={{ backgroundColor: fundo ?? undefined }}
      >
        {logo && indisponivel !== logo ? (
          <img src={enderecoPublicoDaLogo(logo)} alt="" onError={() => falhou(logo)} />
        ) : (
          <SeloBarbearia
            lojaId={lojaId}
            tema={{ primary_color: primaria, accent_color: destaque }}
            nome={nome}
            tamanho={44}
          />
        )}
      </span>
      <p className="acesso-marca-nome">{nome}</p>
    </div>
  );
}
