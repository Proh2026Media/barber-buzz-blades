import { createContext, useContext, useEffect, useLayoutEffect, useRef } from "react";
import type { QueryClient } from "@tanstack/react-query";

const useClientEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export const GestoDoQuadro = createContext<(gesto: number | "atualizar") => void>(() => {});
export const LimparLeitura = createContext<() => void>(() => {});
export function useLimparResultadoDeLeitura() {
  return useContext(LimparLeitura);
}

export const Reinicio = createContext(0);
export function useReinicio() {
  return useContext(Reinicio);
}

export const EmAviso = createContext(false);
export function useEmAviso() {
  return useContext(EmAviso);
}

export type Aplicar = (() => void) & { vigente?: () => boolean };

// Registro opcional para componentes (ex.: UnsavedBar) sinalizarem edição suja,
// operação em curso ou limpeza própria. Salvamento pelo gesto é sempre desativado.
export type Area = {
  contexto?: string;
  edicao?: boolean;
  agenda?: boolean;
  ocupado?: boolean;
  vigente?: () => boolean;
  revisao?: number;
  descartar?: Aplicar;
  ler?: (signal: AbortSignal) => Promise<Aplicar>;
};

type Item = { current: Area };
export type Registro = Set<Item>;
export const Contexto = createContext<Registro | null>(null);

export function useAtualizacao(area: Area, observar = true) {
  const registro = useContext(Contexto);
  const item = useRef(area);
  useClientEffect(() => {
    item.current = area;
  });
  useClientEffect(() => {
    if (!observar) return;
    registro?.add(item);
    return () => {
      registro?.delete(item);
    };
  }, [registro, observar]);
}

export function fotografia(registro: Registro) {
  const itens = [...registro].map((item) => ({
    item,
    ...item.current,
  }));
  const alterados = itens.filter((a) => !!a.edicao);
  return {
    itens,
    alterados,
    mesmoContexto: () =>
      itens.length === registro.size &&
      itens.every(
        (a) =>
          registro.has(a.item) &&
          a.item.current.vigente?.() !== false &&
          a.contexto === a.item.current.contexto,
      ),
    mesmaEdicao: () =>
      itens.every(
        (a) => a.revisao === a.item.current.revisao && !!a.edicao === !!a.item.current.edicao,
      ),
    ocupado: () => [...registro].some((a) => a.current.ocupado),
  };
}

// Reconsulta todas as queries de leitura ativas no TanStack Query (atuais e futuras),
// sem acionar mutações nem sobrescrever atualizações mais recentes.
export function leiturasAtivas(client: QueryClient) {
  return client
    .getQueryCache()
    .findAll({ type: "active" })
    .filter((q) => typeof q.options.queryFn === "function" && q.state.fetchStatus === "idle")
    .map((q) => async (signal: AbortSignal): Promise<Aplicar> => {
      const anterior = q.state.dataUpdateCount;
      const fn = q.options.queryFn;
      if (typeof fn !== "function" || q.state.fetchStatus !== "idle") {
        return () => {};
      }
      const data = await fn({ client, queryKey: q.queryKey, signal, meta: q.meta });
      if (
        signal.aborted ||
        !q.isActive() ||
        client.getQueryCache().get(q.queryHash) !== q ||
        q.state.dataUpdateCount !== anterior ||
        q.state.fetchStatus !== "idle"
      ) {
        return () => {};
      }
      if (data === undefined) return () => {};
      return Object.assign(
        () => {
          client.setQueryData(q.queryKey, data);
        },
        {
          vigente: () =>
            q.state.dataUpdateCount === anterior &&
            q.state.fetchStatus === "idle" &&
            q.isActive() &&
            client.getQueryCache().get(q.queryHash) === q,
        },
      );
    });
}
