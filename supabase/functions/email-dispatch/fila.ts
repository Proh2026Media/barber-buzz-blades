import type { Aviso } from "./mensagem.ts";

export type Pendente = Aviso & {
  id: string;
  barbershop_id: string;
  attempts: number;
  payload?: { appointment_id?: string } | null;
};
export type Resultado = "antes_smtp" | "incerto" | "aceito";
export type Tentativa = { p_id: string; p_attempt: number };

type Servicos<T> = {
  reservar: () => Promise<Pendente | null>;
  preparar: (item: Pendente) => Promise<T>;
  iniciar: (alvo: Tentativa) => Promise<boolean>;
  enviar: (email: T) => Promise<void>;
  concluir: (alvo: Tentativa, estado: Resultado) => Promise<boolean>;
};

// Somente o despachante que reservou a linha e obteve a transição
// exclusiva de início pode enviar. Repetir a baixa nunca repete o SMTP.
export async function despachar<T>(s: Servicos<T>, agora = () => Date.now()) {
  const limite = agora() + 30000;
  let sent = 0,
    failed = 0,
    pendentesDeConferencia = 0;
  for (let i = 0; i < 20 && agora() < limite; i++) {
    const item = await s.reservar();
    if (!item) break;
    const alvo = { p_id: item.id, p_attempt: item.attempts };
    let estado: Resultado = "antes_smtp";
    try {
      const email = await s.preparar(item);
      if (!(await s.iniciar(alvo))) {
        // A tentativa mudou. Não concluir nem liberar uma linha de outro processo.
        pendentesDeConferencia++;
        break;
      }
      estado = "incerto";
      await s.enviar(email);
      estado = "aceito";
    } catch {
      // Só uma preparação sem envio pode voltar à fila automaticamente.
    }
    let gravado = false;
    const tentativas = estado === "aceito" ? 2 : 1;
    for (let n = 0; n < tentativas && !gravado; n++) {
      try {
        gravado = await s.concluir(alvo, estado);
      } catch {
        /* O banco recupera tentativas interrompidas. */
      }
    }
    if (!gravado || estado === "incerto") pendentesDeConferencia++;
    else if (estado === "antes_smtp") failed++;
    else sent++;
    if (!gravado || estado !== "aceito") {
      console.warn("Conferir tentativa de e-mail", item.id, item.attempts, estado, { gravado });
      break;
    }
  }
  return { ok: failed === 0 && pendentesDeConferencia === 0, sent, failed, pendentesDeConferencia };
}
