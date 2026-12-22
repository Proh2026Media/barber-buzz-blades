export type Prazo = {
  loja: string;
  chave: string;
  id: string;
  servico: string;
  inicio: string;
  profissional?: string;
  slug?: string;
  limite: number;
};
// O bloqueio do servidor já está ativo. A tela só acorda quando o texto muda.
export function etapaDoPrazo(limite: number, agora: number) {
  const restante = limite - agora;
  if (restante <= 0) return { etapa: "fim", esperar: 0 } as const;
  if (restante > 60_000) {
    return {
      etapa: "aviso",
      minutos: Math.ceil(restante / 60_000),
      esperar: restante % 60_000 || 60_000,
    } as const;
  }
  // Acorda na virada do segundo, mesmo após o navegador suspender a aba.
  return { etapa: "contagem", esperar: restante % 1000 || 1000 } as const;
}
export function relogio(limite: number, agora: number) {
  const segundos = Math.max(0, Math.ceil((limite - agora) / 1000));
  return (
    String(Math.floor(segundos / 60)).padStart(2, "0") +
    ":" +
    String(segundos % 60).padStart(2, "0")
  );
}
export function limiteLocal(ate: string, agora: string, envio: number) {
  const duracao = Date.parse(ate) - Date.parse(agora);
  // Desconta o percurso completo da chamada. O relógio do banco prevalece.
  if (!Number.isFinite(duracao) || duracao <= 0 || duracao > 480000) throw Error("PRAZO_ENCERRADO");
  return envio + duracao;
}
export function mesmoHorario(
  prazo: Prazo | null,
  loja: string,
  servico: string,
  inicio: string,
  profissional?: string | null,
) {
  return (
    !!prazo &&
    prazo.loja === loja &&
    prazo.servico === servico &&
    prazo.inicio === inicio &&
    (!profissional || prazo.profissional === profissional)
  );
}
