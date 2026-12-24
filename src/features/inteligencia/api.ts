import { useDemo } from "@/features/demo/context";
import { isDemoGuardArmed, DemoNetworkBlockedError } from "@/lib/demo-guard";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { supabase } from "@/integrations/supabase/client";

const rpc = supabase.rpc.bind(supabase) as unknown as (
  nome: "intel_retornos" | "intel_config" | "intel_preferencia" | "intel_resumo",
  params: Record<string, unknown>,
) => Promise<{ data: unknown; error: { code: string } | null }>;
export function useConsulta(usuario: string) {
  const demo = useDemo();
  const { session, currentSession } = useAuthSession(Boolean(demo));
  async function consultar<T>(
    nome: Parameters<typeof rpc>[0],
    loja: string,
    params: Record<string, unknown> = {},
  ) {
    if (demo || isDemoGuardArmed()) throw new DemoNetworkBlockedError("/rest/v1/rpc/" + nome);
    if (!usuario || currentSession.current?.user.id !== usuario) throw new Error("Sessão alterada");
    const { data, error } = await rpc(nome, { p_loja: loja, ...params });
    if (error) throw error;
    if (currentSession.current?.user.id !== usuario) throw new Error("Sessão alterada");
    return data as T;
  }
  return { consultar, pronto: Boolean(usuario && session?.user.id === usuario && !demo) };
}
export type Recurso = "diagnostico" | "encaixes" | "retorno" | "vitrine" | "produtos";
export type Config = {
  gestor: boolean;
  resultados: boolean;
  editar: boolean;
  versao: number;
  opcoes: Record<Recurso, boolean>;
};
