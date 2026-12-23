import { useState } from "react";
import { Package, SprayCan, Brush, Scissors } from "lucide-react";
import type { Oferta } from "./dados";

type Miniatura = Pick<Oferta, "nome" | "foto">;
const formatos = {
  pequena: "size-12",
  media: "size-[clamp(4rem,20vw,5.25rem)]",
  grande: "size-24",
};

// Sem foto do estabelecimento, um pictograma de embalagem. Não substitui a foto salva.
function Embalagem({ nome }: { nome: string }) {
  const n = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const pote = /\b(pomada|pasta|cera|argila|mascara|wax|balm|gel|balsamo|pomade)\b/.test(n);
  const oleo = /\b(oleo|elixir|serum|oil|aceite|tonico|gotas)\b/.test(n);
  const frasco =
    /\b(shampoo|champu|xampu|shampu|condicionador|conditioner|creme|hidratante|sabonete|locao|espuma|lotion)\b/.test(
      n,
    );
  if (!pote && !oleo && !frasco) {
    const Icone = /\b(spray|perfume|colonia)\b/.test(n)
      ? SprayCan
      : /\b(escova|pente|brush)\b/.test(n)
        ? Brush
        : /\b(tesoura|tesouras)\b/.test(n)
          ? Scissors
          : Package;
    return <Icone className="size-[52%]" strokeWidth={1.55} />;
  }
  return (
    <svg
      viewBox="0 0 64 64"
      className="size-[86%]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse
        cx="32"
        cy="55"
        rx={pote ? 23 : 16}
        ry="2.8"
        stroke="none"
        fill="currentColor"
        opacity=".12"
      />
      {pote ? (
        <g>
          <path d="M11 26v20c0 9 42 9 42 0V26" fill="currentColor" fillOpacity=".09" />
          <path d="M9 22c0-9 46-9 46 0v6c0 9-46 9-46 0Z" fill="currentColor" />
          <ellipse cx="32" cy="21" rx="21" ry="4.7" stroke="none" fill="var(--card)" opacity=".8" />
          <path d="M24 40q8 1 16 0m-12 5h8" />
        </g>
      ) : (
        <>
          {oleo ? (
            <path d="M27 18v-7a5 5 0 0 1 10 0v7m-13 0h16v7H24z" fill="currentColor" />
          ) : (
            <path d="M19 11V9l5-2h16m-11 1v7h6V8m-11 7h16v6H24z" fill="currentColor" />
          )}
          <path
            d={
              oleo
                ? "M25 25c0 5-6 3-6 10v15q0 4 4 4h18q4 0 4-4V35c0-7-6-5-6-10Z"
                : "M25 21q-7 0-7 7v22q0 4 4 4h20q4 0 4-4V28q0-7-7-7Z"
            }
            fill="currentColor"
            fillOpacity=".11"
          />
          {oleo ? (
            <path d="M32 34c-2 3-5 6-5 9a5 5 0 0 0 10 0c0-3-3-6-5-9Z" fill="currentColor" />
          ) : (
            <path d="M25 33h14m-14 5h14m-10 5h6" />
          )}
        </>
      )}
    </svg>
  );
}
export function FotoProduto({
  produto,
  tamanho = "media",
  aoFalhar,
}: {
  produto: Miniatura;
  tamanho?: keyof typeof formatos;
  aoFalhar?: (url: string) => void;
}) {
  const [falha, definir] = useState("");
  const foto = produto.foto;
  return (
    <span
      aria-hidden
      className={
        formatos[tamanho] +
        " grid shrink-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-[var(--detail-radius)] bg-primary/10 text-foreground"
      }
    >
      {foto && falha !== foto ? (
        <img
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-contain"
          src={foto}
          onError={() => {
            definir(foto);
            aoFalhar?.(foto);
          }}
        />
      ) : (
        <Embalagem nome={produto.nome} />
      )}
    </span>
  );
}
