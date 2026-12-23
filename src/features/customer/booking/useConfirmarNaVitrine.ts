import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { mustChangePassword } from "@/lib/auth/password-change";
import type { useAuthSession } from "@/lib/auth/use-auth-session";
import { medir } from "../../site/visita";
import { acessoDaVitrine, erroDaConfirmacao, ofertaConferida } from "./confirmacao-publica";
import type { Catalogo } from "./catalogo-publico";
import { useGravarReserva, type DadosDaReserva } from "./gravar-reserva";
import {
  consultarPrazo,
  esquecerPrazo,
  garantirPrazo,
  liberarPrazo,
  motivoPrazo,
} from "./reserva-temporaria";

type Contexto = {
  host: string;
  loja: string;
  slug: string;
  conta: ReturnType<typeof useAuthSession>;
  revisando: boolean;
};
export type FalhaPublica =
  | ReturnType<typeof motivoPrazo>
  | ReturnType<typeof erroDaConfirmacao>
  | "prod.revisar"
  | "booking.offerChanged"
  | "cust.sessionInvalid";

export function useConfirmarNaVitrine({ host, loja, slug, conta, revisando }: Contexto) {
  const demo = useDemo();
  const cache = useQueryClient();
  const gravar = useGravarReserva();
  const cliente = conta.session?.user.id;
  const vinculo = useQuery({
    queryKey: ["vinculo-reserva", host, loja, slug, cliente],
    enabled: Boolean(!demo && cliente && revisando),
    staleTime: 30_000,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      if (demo || !cliente) throw Error("SEM_SESSAO");
      if (mustChangePassword(conta.session?.user)) return { acao: "painel" as const };
      const [previa, admin] = await Promise.all([
        supabase.rpc("get_shop_join_preview", { p_shop_ref: slug }).abortSignal(signal),
        supabase.rpc("is_platform_admin", {}).abortSignal(signal),
      ]);
      if (previa.error || admin.error) throw Error("SEM_ACESSO");
      const acao = acessoDaVitrine(loja, slug, previa.data, admin.data);
      if (acao === "indisponivel") throw Error("LOJA_INVALIDA");
      if (acao === "painel") return { acao };
      const ajustes = await supabase
        .from("barbershop_settings")
        .select("booking_instructions")
        .eq("barbershop_id", loja)
        .abortSignal(signal)
        .maybeSingle();
      if (ajustes.error) throw ajustes.error;
      return { acao, recado: ajustes.data?.booking_instructions };
    },
  });

  function mesmaConta() {
    const usuario = conta.currentSession.current?.user;
    return !!cliente && usuario?.id === cliente && !mustChangePassword(usuario);
  }
  function registrar(evento: string) {
    if (typeof crypto.randomUUID !== "function") return;
    void supabase
      .rpc("record_customer_usage", { p_id: crypto.randomUUID(), p_shop_id: loja, p_event: evento })
      .then(
        () => {},
        () => {},
      );
  }
  async function confirmar(
    oferta: Catalogo["opcoes"][number],
    inicio: string,
    direto: boolean,
    turno?: string,
    itens?: import("@/features/produtos/useOfertas").SelecaoProduto[],
  ): Promise<{ falha: FalhaPublica } | { reserva: DadosDaReserva }> {
    if (demo || !cliente || !mesmaConta() || vinculo.data?.acao !== "confirmar")
      return { falha: "cust.sessionInvalid" };
    const servico = oferta.servico;
    // Consultar novamente os termos exibidos, sem gravar uma oferta alterada.
    const { data, error } = await supabase.rpc("consultar_agenda_publica", { p_host: host });
    if (error) throw error;
    const catalogo = data as unknown as Catalogo | null;
    if (!ofertaConferida(loja, oferta, catalogo)) {
      void cache.invalidateQueries({ queryKey: ["agenda-publica", host, slug] });
      return { falha: "booking.offerChanged" };
    }
    if (!mesmaConta()) return { falha: "cust.sessionInvalid" };
    // Apenas um prazo ainda ativo, por exemplo ao voltar de uma identificação,
    // pode ser retomado neste clique. Um registro local vencido não vale como reserva.
    const prazo = await garantirPrazo(
      { loja, slug: oferta.profissional, servico, host, inicio },
      (consultarPrazo(loja)?.limite ?? 0) > Date.now(),
    );
    // Somente o servidor autenticado devolve o identificador interno do profissional.
    const id = prazo.profissional;
    const atual = await supabase.auth.getSession();
    if (
      atual.error ||
      atual.data.session?.user.id !== cliente ||
      mustChangePassword(atual.data.session.user) ||
      !id ||
      !mesmaConta() ||
      prazo.limite <= Date.now()
    ) {
      await liberarPrazo(prazo).catch(() => {});
      return { falha: prazo.limite <= Date.now() ? "prazo.fim" : "cust.sessionInvalid" };
    }
    const reserva: DadosDaReserva = {
      barbershop_id: loja,
      customer_id: cliente,
      staff_id: id,
      service_id: servico,
      starts_at: inicio,
      ends_at: new Date(Date.parse(inicio) + oferta.duracao * 60000).toISOString(),
      status: "confirmed",
      booked_price_cents: oferta.preco,
    };
    medir(loja, "confirmar");
    registrar("booking_started");
    try {
      await gravar(
        reserva,
        prazo.id,
        turno
          ? { tipo: "rodizio", turno, direto: true }
          : direto
            ? { tipo: "direto", loja: slug, profissional: oferta.profissional }
            : { tipo: "equipe" },
        itens,
      );
    } catch (e) {
      if ((e as { message?: string })?.message === "PRODUTO_INDISPONIVEL")
        return { falha: "prod.revisar" };
      const falha = erroDaConfirmacao(e);
      const incerto = falha === "booking.uncertainTitle";
      // Se a resposta se perdeu, só reconheça uma reserva do próprio cliente,
      // na mesma loja e com todas as características da tentativa.
      const existente =
        mesmaConta() &&
        (incerto || falha === "booking.errorTaken") &&
        (await supabase
          .from("appointments")
          .select("id")
          .eq("barbershop_id", loja)
          .eq("customer_id", cliente)
          .eq("staff_id", id)
          .eq("service_id", servico)
          .eq("starts_at", inicio)
          .in("status", ["pending", "confirmed"])
          .limit(1)
          .then(
            (r) => !r.error && !!r.data?.length,
            () => false,
          ));
      if (!existente) {
        if (!incerto) await liberarPrazo(prazo).catch(() => {});
        if (falha === "rodizio.mudou")
          void cache.invalidateQueries({ queryKey: ["regras-sugestao-agenda", loja] });
        registrar("booking_failed");
        medir(loja, falha === "booking.errorTaken" ? "perdido" : "erro");
        return { falha };
      }
    }
    esquecerPrazo(prazo);
    registrar("booking_succeeded");
    void cache.invalidateQueries({ queryKey: ["rodizio-agenda", loja] });
    void cache.invalidateQueries({ queryKey: ["horarios-publicos", host] });
    return { reserva };
  }
  return { vinculo, confirmar };
}
