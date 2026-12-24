import { comVisita } from "@/features/site/visita";
import { isDemoGuardArmed, DemoNetworkBlockedError } from "@/lib/demo-guard";
import { supabase } from "@/integrations/supabase/client";
import { limiteLocal, mesmoHorario, type Prazo } from "./prazo";
function operar(
  args: import("@/integrations/supabase/types").Database["public"]["Functions"]["reserva_temporaria"]["Args"],
) {
  if (isDemoGuardArmed()) throw new DemoNetworkBlockedError("/rest/v1/rpc/reserva_temporaria");
  return comVisita(supabase.rpc("reserva_temporaria", args), args.p_loja);
}
type Pedido = {
  loja: string;
  servico: string;
  inicio: string;
  profissional?: string;
  slug?: string;
  host?: string;
  preferido?: string;
};
const nome = (loja: string) => "aurset:prazo:" + loja;
const memoria = new Map<string, Prazo>();
export function consultarPrazo(loja: string): Prazo | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(nome(loja)) || "null");
    if (
      p?.loja === loja &&
      typeof p.chave === "string" &&
      typeof p.id === "string" &&
      Number.isFinite(p.limite)
    )
      return p as Prazo;
  } catch {
    /* A mesma aba ainda pode continuar na memória. */
  }
  return memoria.get(loja) ?? null;
}
export function esquecerPrazo(p: Prazo) {
  if (consultarPrazo(p.loja)?.chave !== p.chave) return;
  memoria.delete(p.loja);
  try {
    sessionStorage.removeItem(nome(p.loja));
  } catch {
    /* Sem armazenamento. */
  }
}
export async function liberarPrazo(p: Prazo) {
  esquecerPrazo(p);
  await operar({ p_acao: "liberar", p_loja: p.loja, p_chave: p.chave });
}
function chaveDaAba() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (v, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + v.toString(16).padStart(2, "0"),
  ).join("");
}
export function motivoPrazo(e: unknown) {
  const err = e as { message?: string; code?: string };
  if (err?.message === "LIMITE_RESERVAS") return "prazo.limite";
  if (err?.message === "PRAZO_ENCERRADO") return "prazo.fim";
  return err?.code === "23P01" || err?.code === "22023" ? "prazo.ocupado" : "prazo.erro";
}
async function solicitar(p: Pedido, anterior?: Prazo) {
  const chave = anterior?.chave ?? chaveDaAba();
  const envio = Date.now();
  const { data, error } = await operar({
    p_loja: p.loja,
    p_chave: chave,
    p_acao: anterior ? "retomar" : "iniciar",
    p_servico: p.servico,
    p_inicio: p.inicio,
    p_profissional: p.profissional,
    p_host: p.host,
    p_slug: p.slug,
    p_preferido: p.preferido,
  });
  if (error) throw error;
  if (!data) throw Error("PRAZO_ENCERRADO");
  const retorno = data as {
    agora: string;
    ate: string;
    id: string;
    servico: string;
    inicio: string;
    profissional: string | null;
  };
  if (
    !retorno.id ||
    retorno.servico !== p.servico ||
    Date.parse(retorno.inicio) !== Date.parse(p.inicio)
  )
    throw Error("PRAZO_ENCERRADO");
  const prazo: Prazo = {
    loja: p.loja,
    servico: p.servico,
    inicio: p.inicio,
    id: retorno.id,
    chave,
    slug: p.slug ?? anterior?.slug,
    profissional: retorno.profissional ?? undefined,
    limite: limiteLocal(retorno.ate, retorno.agora, envio),
  };
  if (prazo.limite <= Date.now()) throw Error("PRAZO_ENCERRADO");
  memoria.set(p.loja, prazo);
  try {
    sessionStorage.setItem(nome(p.loja), JSON.stringify(prazo));
  } catch {
    /* Navegação interna. */
  }
  return prazo;
}
// Não renova no duplo toque, na remontagem do React ou ao retornar do login.
const pendentes = new Map<string, Promise<Prazo>>();
export function garantirPrazo(p: Pedido, retomar = false) {
  const identificador = JSON.stringify([
    p.loja,
    p.servico,
    p.inicio,
    p.profissional,
    p.slug,
    retomar,
  ]);
  const pendente = pendentes.get(identificador);
  if (pendente) return pendente;
  const chamada = (async () => {
    const anterior = consultarPrazo(p.loja);
    if (anterior) {
      if (
        mesmoHorario(anterior, p.loja, p.servico, p.inicio, p.profissional) &&
        (!p.slug || anterior.slug === p.slug)
      ) {
        if (retomar) return solicitar(p, anterior);
        if (anterior.limite > Date.now()) return anterior;
      }
      await liberarPrazo(anterior);
    }
    return solicitar(p);
  })().finally(() => pendentes.delete(identificador));
  pendentes.set(identificador, chamada);
  return chamada;
}
export async function assumirAntesDaGrade(loja: string, inicio: string, servico: string) {
  const anterior = consultarPrazo(loja);
  if (!anterior || !mesmoHorario(anterior, loja, servico, inicio)) return null;
  try {
    return await garantirPrazo({ loja, servico, inicio }, true);
  } catch (e) {
    if (motivoPrazo(e) === "prazo.fim") esquecerPrazo(anterior);
    throw e;
  }
}
