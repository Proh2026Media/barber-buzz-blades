import type { SelecaoProduto } from "@/features/produtos/useOfertas";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { DemoNetworkBlockedError, isDemoGuardArmed } from "@/lib/demo-guard";
import { comVisita } from "../../site/visita";

export type DadosDaReserva = {
  barbershop_id: string;
  customer_id: string;
  service_id: string;
  staff_id: string;
  starts_at: string;
  ends_at: string;
  status: "confirmed";
  booked_price_cents: number;
};

type Origem =
  | { tipo: "equipe" }
  | { tipo: "serie"; serie: "weekday" | "interval_days"; intervalo?: number }
  | { tipo: "direto"; loja: string; profissional: string }
  | {
      tipo: "rodizio";
      turno: string;
      direto: boolean;
      serie?: "weekday" | "interval_days";
      intervalo?: number;
    };

/** Um único caminho de gravação para a revisão pública e a do aplicativo.
 * O banco valida e consome o prazo junto com a reserva, inclusive nos links e no rodízio. */
export function useGravarReserva() {
  const demo = useDemo();
  return async (
    dados: DadosDaReserva,
    prazo: string | undefined,
    origem: Origem,
    itens: SelecaoProduto[] = [],
  ) => {
    if (demo || isDemoGuardArmed()) throw new DemoNetworkBlockedError("/rest/v1/appointments");
    if (!prazo) throw new Error("PRAZO_ENCERRADO");
    const loja = dados.barbershop_id;
    if (itens.length) {
      const { error } = await comVisita(
        supabase.rpc("agendar_com_produtos", { p_dados: dados, p_origem: origem, p_itens: itens }),
        loja,
        prazo,
      );
      if (error) throw error;
    } else if (origem.tipo === "serie") {
      const { error } = await comVisita(
        supabase.rpc("create_booking_series", {
          p_shop_id: loja,
          p_service_id: dados.service_id,
          p_staff_id: dados.staff_id,
          p_starts_at: dados.starts_at,
          p_kind: origem.serie,
          p_interval_days: origem.intervalo ?? null,
        }),
        loja,
        prazo,
      );
      if (error) throw error;
    } else if (origem.tipo === "rodizio") {
      const { error } = await comVisita(
        supabase.rpc("reservar_sugestao_agenda", {
          p_loja: loja,
          p_servico: dados.service_id,
          p_profissional: dados.staff_id,
          p_inicio: dados.starts_at,
          p_turno: origem.turno,
          p_direto: origem.direto,
          ...(origem.serie ? { p_serie: origem.serie, p_intervalo: origem.intervalo } : {}),
        }),
        loja,
        prazo,
      );
      if (error) throw error;
    } else if (origem.tipo === "direto") {
      const { error } = await comVisita(
        supabase.rpc("create_direct_appointment", {
          p_shop_slug: origem.loja,
          p_staff_slug: origem.profissional,
          p_service_id: dados.service_id,
          p_starts_at: dados.starts_at,
          p_ends_at: dados.ends_at,
        }),
        loja,
        prazo,
      );
      if (error) throw error;
    } else {
      const { error } = await comVisita(supabase.from("appointments").insert(dados), loja, prazo);
      if (error) throw error;
    }
  };
}
