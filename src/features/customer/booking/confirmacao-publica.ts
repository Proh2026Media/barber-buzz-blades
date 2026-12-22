/** Nenhum valor da URL ou do armazenamento local autoriza uma confirmação.
 * Só o cliente autenticado e já vinculado à loja do catálogo pode concluir na vitrine. */
export function acessoDaVitrine(loja: string, slug: string, consulta: unknown, admin: unknown) {
  const vinculo = consulta as {
    found?: boolean;
    shop_id?: string;
    shop_slug?: string;
    is_member?: boolean;
  } | null;
  if (
    !vinculo?.found ||
    vinculo.shop_id !== loja ||
    vinculo.shop_slug !== slug ||
    typeof admin !== "boolean" ||
    typeof vinculo.is_member !== "boolean"
  )
    return "indisponivel";
  return admin || !vinculo.is_member ? "painel" : "confirmar";
}

type Oferta = { profissional: string; servico: string; preco: number; duracao: number };
export function ofertaConferida(
  loja: string,
  escolhida: Oferta,
  catalogo: { marca: { id: string }; opcoes: Oferta[] } | null,
) {
  return (
    catalogo?.marca?.id === loja &&
    Array.isArray(catalogo.opcoes) &&
    catalogo.opcoes.some(
      (o) =>
        o.profissional === escolhida.profissional &&
        o.servico === escolhida.servico &&
        o.preco === escolhida.preco &&
        o.duracao === escolhida.duracao &&
        o.duracao > 0 &&
        o.preco >= 0,
    )
  );
}

export function erroDaConfirmacao(erro: unknown) {
  const { code, message } = (erro ?? {}) as { code?: string; message?: string };
  if (message === "PRAZO_ENCERRADO") return "prazo.fim";
  if (message === "AGENDA_RODADA_ATUALIZADA") return "rodizio.mudou";
  if (code === "23P01" || code === "23505") return "booking.errorTaken";
  if (code === "42501") return "booking.errorShopUnavailable";
  if (code === "22023") return "booking.errorUnavailable";
  // Uma conexão que caiu depois da gravação não autoriza repetir o pedido.
  return "booking.uncertainTitle";
}
