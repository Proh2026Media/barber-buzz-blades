import { Package } from "lucide-react";
import { useState } from "react";
import type { Oferta } from "./dados";
export function FotoProduto({ produto }: { produto: Oferta }) {
  const [falha, definir] = useState("");
  return (
    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[var(--detail-radius)] bg-muted text-muted-foreground">
      {produto.foto && falha !== produto.foto ? (
        <img
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          src={produto.foto}
          onError={() => definir(produto.foto!)}
        />
      ) : (
        <Package aria-hidden className="size-6" />
      )}
    </span>
  );
}
