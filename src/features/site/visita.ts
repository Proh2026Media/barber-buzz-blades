import { useEffect, useState } from "react";
import { escopoDaFonte, modeloDaEntrada } from "./modelo";
import { useQuery } from "@tanstack/react-query";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { entradaVitrine } from "./aquisicao";
import { isStandalone } from "@/lib/standalone";
type Visita = { id: string; loja: string; referencia: string; vitrine?: boolean };
type Etapa =
  | "iniciar"
  | "profissional"
  | "servico"
  | "dia"
  | "hora"
  | "identificacao"
  | "revisao"
  | "confirmar"
  | "sem_vagas"
  | "perdido"
  | "erro";
type Escolha = "pendente" | "recusada" | Visita;
const sessao = { atual: null as Visita | null, geracao: 0 };
let fila = Promise.resolve();

const prefixo = "aurset:site:";
const chave = (loja: string) => prefixo + loja;
function consultar(loja: string): Escolha | null {
  try {
    return JSON.parse(sessionStorage.getItem(chave(loja)) ?? "null") as Escolha | null;
  } catch {
    return null;
  }
}
function guardar(loja: string, v: Escolha) {
  try {
    sessionStorage.setItem(chave(loja), JSON.stringify(v));
  } catch {
    /* Só durante esta tela. */
  }
}
async function acao(loja: string, tipo: string, visita?: Visita, slug?: string, agenda = false) {
  const pedido = supabase.rpc("site_visita", {
    p_host: location.hostname,
    p_acao: tipo,
    p_visita: visita?.id,
    p_instalado: isStandalone(),
    p_slug: slug,
    p_agenda: agenda,
    p_aceite: tipo === "abrir",
  });
  if (tipo === "abrir") pedido.setHeader("X-Client-Info", entradaVitrine());
  const { data, error } = await pedido;
  if (error) throw error;
  const resposta = data as unknown as Visita | null;
  return resposta?.loja === loja && resposta.id && resposta.referencia ? resposta : null;
}
function interromper(loja: string, v: Visita | null) {
  sessao.geracao++;
  if (sessao.atual?.loja === loja) sessao.atual = null;
  guardar(loja, "recusada");
  if (v) void acao(loja, "retirar", v).catch(() => {});
}
export function retirarAnalise() {
  if (sessao.atual) interromper(sessao.atual.loja, sessao.atual);
  sessao.geracao++;
  try {
    for (const k of Object.keys(sessionStorage))
      if (k.startsWith(prefixo)) guardar(k.slice(prefixo.length), "recusada");
  } catch {
    /* A exclusão dos dados da conta acontece no servidor. */
  }
}
export function medir(loja: string | null | undefined, etapa: Etapa) {
  const visita = sessao.atual;
  if (!loja || !visita || loja !== visita.loja) return;
  const epoca = sessao.geracao;
  fila = fila
    .then(async () => {
      if (epoca !== sessao.geracao || sessao.atual?.id !== visita.id) return;
      const ok = await acao(loja, etapa, visita);
      if (!ok && epoca === sessao.geracao) interromper(loja, visita);
    })
    .catch(() => {
      if (epoca === sessao.geracao) interromper(loja, visita);
    });
}
type Busca = {
  p_loja: string;
  p_visita: string;
  p_slug: string;
  p_servico: string;
  p_dia: string;
  p_resultado: "erro" | "vazia" | "livre" | "escolha";
  p_faixa: "dia" | "manha" | "tarde" | "noite";
};
// O consentimento deve existir no gesto e no envio. Não registrar pré-carga nem a sondagem da grade.
export function visitaParaBusca(loja: string) {
  return sessao.atual?.loja === loja && sessao.atual.vitrine ? sessao.atual.id : null;
}
export function registrarBusca(busca: Busca) {
  if (visitaParaBusca(busca.p_loja) !== busca.p_visita) return;
  const rpc = supabase.rpc.bind(supabase) as unknown as (
    nome: "intel_busca",
    args: Busca,
  ) => PromiseLike<unknown>;
  void Promise.resolve()
    .then(() => {
      if (visitaParaBusca(busca.p_loja) === busca.p_visita) return rpc("intel_busca", busca);
    })
    .catch(() => {
      /* Falhas de análise não interferem na agenda. */
    });
}
export function comVisita<T extends { setHeader: (nome: string, valor: string) => T }>(
  pedido: T,
  loja: string,
  prazo?: string,
) {
  // Somente as novas reservas usam a referência aleatória. A chave da visita permanece privada.
  const referencia = sessao.atual?.loja === loja ? sessao.atual.referencia : "";
  return referencia || prazo
    ? pedido.setHeader("X-Client-Info", "aurset/" + referencia + (prazo ? "/prazo/" + prazo : ""))
    : pedido;
}
const aberturas = new Map<string, Promise<Visita | null>>();
function abrir(loja: string, slug: string | undefined, agenda: boolean, anterior?: Visita) {
  const k = JSON.stringify([loja, anterior?.id ?? "nova", slug, agenda]);
  const pendente = aberturas.get(k);
  if (pendente) return pendente;
  const operacao = acao(loja, anterior ? "retomar" : "abrir", anterior, slug, agenda).finally(() =>
    aberturas.delete(k),
  );
  aberturas.set(k, operacao);
  return operacao;
}

export function useMedicao({
  loja,
  slug,
  agenda = false,
  ativa,
}: {
  loja: string;
  slug?: string;
  agenda?: boolean;
  ativa?: boolean;
}) {
  const demo = useDemo();
  const { session, loading } = useAuthSession(Boolean(demo));

  const usuario = session?.user.id;
  const [estado, mudar] = useState<"oculto" | "opcoes" | "pendente" | "recusada" | "aceita">(
    "oculto",
  );
  const disponivel = useSiteCliente(ativa === undefined ? loja : null, slug);
  const habilitado = ativa ?? disponivel;
  useEffect(() => {
    if (demo || !habilitado || loading) return;
    const anterior = consultar(loja);
    const visita = typeof anterior === "object" && anterior?.loja === loja ? anterior : undefined;
    let saiu = false;
    function fechar() {
      saiu = true;
      sessao.geracao++;
      if (sessao.atual?.loja === loja) sessao.atual = null;
    }
    if (!usuario && !visita) {
      if (!anterior) guardar(loja, "pendente");
      mudar(anterior === "recusada" ? "recusada" : "opcoes");
      return fechar;
    }
    if (usuario && !visita && anterior) return fechar;
    const epoca = sessao.geracao;
    void (async () => {
      try {
        if (usuario) {
          const { data, error } = await supabase.rpc("get_my_privacy");
          if (
            error ||
            (data as { preferences?: { analytics?: boolean } } | null)?.preferences?.analytics !==
              true
          ) {
            if (!saiu && visita) interromper(loja, visita);
            return;
          }
        }
        if (saiu || epoca !== sessao.geracao) return;
        const v = await abrir(loja, slug, agenda, visita);
        if (saiu || epoca !== sessao.geracao) return;
        if (v) {
          sessao.atual = v;
          guardar(loja, v);
          mudar("aceita");
        } else if (visita) interromper(loja, visita);
      } catch {
        if (!saiu && visita) interromper(loja, visita);
      }
    })();
    return fechar;
  }, [usuario, loading, loja, slug, agenda, habilitado, demo]);
  async function permitir() {
    mudar("pendente");
    const epoca = sessao.geracao;
    const v = await abrir(loja, slug, agenda).catch(() => null);
    if (sessao.geracao !== epoca) {
      if (v) void acao(loja, "retirar", v).catch(() => {});
      return;
    }
    if (!v) {
      mudar("opcoes");
      return;
    }
    sessao.atual = v;
    guardar(loja, v);
    mudar("aceita");
  }
  const visivel = !usuario && !loading && !demo && habilitado && estado !== "oculto";
  function recusar() {
    interromper(loja, sessao.atual);
    mudar("recusada");
  }
  function opcoes() {
    if (estado === "aceita") interromper(loja, sessao.atual);
    mudar("opcoes");
  }
  return { visivel, estado, permitir, recusar, opcoes };
}
export function useModeloCliente(loja: string | null, slug?: string) {
  const demo = useDemo();
  const ativo = Boolean(loja && !demo);
  const consulta = useQuery({
    queryKey: ["site-cliente", loja, slug],
    enabled: ativo,
    staleTime: 30000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!loja || demo) return null;
      // Não deixar uma consulta decorativa interromper a entrada quando a conexão está lenta.
      const limite = new AbortController();
      const cancelar = () => limite.abort();
      signal.addEventListener("abort", cancelar);
      const prazo = setTimeout(cancelar, 2500);
      try {
        const { data, error } = await supabase
          .rpc("site_publico", { p_host: location.hostname, p_slug: slug, p_agenda: true })
          .abortSignal(limite.signal);
        return error
          ? null
          : ({ modelo: modeloDaEntrada(data, loja), escopo: escopoDaFonte(data, loja) } as const);
      } finally {
        clearTimeout(prazo);
        signal.removeEventListener("abort", cancelar);
      }
    },
  });
  return {
    modelo: ativo ? (consulta.data?.modelo ?? null) : null,
    escopo: ativo && consulta.data?.modelo ? consulta.data.escopo : ("header" as const),
    carregando: ativo && consulta.isLoading,
  };
}

export function useSiteCliente(loja: string | null, slug?: string) {
  return Boolean(useModeloCliente(loja, slug).modelo);
}

// O painel pode estar no domínio da plataforma. Só a consulta autorizada da loja editada
// fornece o modelo correto aqui. O cache guarda unicamente o nome do modelo.
export function useModeloDaPrevia(loja?: string) {
  const demo = useDemo();
  const { data } = useQuery({
    queryKey: ["modelo-entrada", loja],
    enabled: Boolean(loja && !demo),
    retry: false,
    staleTime: 30000,
    queryFn: async ({ signal }) => {
      if (!loja || demo) return null;
      const { data, error } = await supabase
        .rpc("site_editor", { p_loja: loja })
        .abortSignal(signal);
      return error ? null : modeloDaEntrada(data, loja);
    },
  });
  return loja && !demo ? (data ?? undefined) : undefined;
}
