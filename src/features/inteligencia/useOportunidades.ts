import { useQuery } from "@tanstack/react-query";
import { useConsulta, type Config } from "./api";

export function useOportunidades(loja: string | undefined, usuario: string) {
  const { consultar, pronto } = useConsulta(usuario);
  const q = useQuery({
    queryKey: ["intel-config", loja, usuario],
    enabled: pronto && !!loja,
    retry: false,
    gcTime: 0,
    queryFn: () => consultar<Config>("intel_config", loja!),
  });
  if (!pronto || !q.data || q.isError) return null;
  const { opcoes, editar, resultados } = q.data;
  return editar || Object.entries(opcoes).some(([k, v]) => v && (k !== "produtos" || resultados))
    ? q.data
    : null;
}
