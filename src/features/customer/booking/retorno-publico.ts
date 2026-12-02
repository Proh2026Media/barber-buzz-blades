export type RetornoAgendaPublica = {
  lojaId: string;
  endereco: string;
  profissional: { slug: string; turno?: string } | null;
  servico?: string;
  porServico?: boolean;
  dia: string;
  hora?: string;
};

type CatalogoAtual = {
  inicio: string;
  fim: string;
  opcoes: { profissional: string; servico: string }[];
};

/** Recupera a escolha desta visita. A grade ainda precisa confirmar o horário. */
export function retomarAgendaPublica(
  salvo: RetornoAgendaPublica | undefined,
  lojaId: string,
  endereco: string,
  catalogo: CatalogoAtual,
) {
  if (!salvo || salvo.lojaId !== lojaId || salvo.endereco !== endereco) return undefined;

  const { opcoes, inicio, fim } = catalogo;
  const profissional = opcoes.some(
    (o) =>
      o.profissional === salvo.profissional?.slug &&
      (!salvo.porServico || o.servico === salvo.servico),
  )
    ? salvo.profissional
    : null;
  const servico = opcoes.some(
    (o) => o.servico === salvo.servico && (!profissional || o.profissional === profissional.slug),
  )
    ? salvo.servico
    : undefined;
  const diaValido = salvo.dia >= inicio && salvo.dia <= fim;
  return {
    profissional,
    servico,
    ...(salvo.porServico && servico ? { porServico: true } : {}),
    dia: diaValido ? salvo.dia : inicio,
    hora: diaValido && profissional && servico ? salvo.hora : undefined,
  };
}
