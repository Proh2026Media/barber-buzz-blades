import type { MouseEvent } from "react";

// O backdrop do dialog nativo envia o clique ao próprio dialog. A margem interna faz
// parte do cartão e não deve fechá-lo. Escape e a devolução do foco são nativos.
export function fecharPorFora(e: MouseEvent<HTMLDialogElement>) {
  const janela = e.currentTarget;
  if (e.target !== janela) return;
  const r = janela.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    janela.close();
}
