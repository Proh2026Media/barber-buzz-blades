import { ServiceIcon } from "@/components/ui/service-icon";
import { StaffPhoto } from "@/components/ui/staff-photo";
import { ilustracaoDoServico } from "@/lib/shop/modelos-servico";
import { UserRound } from "lucide-react";
import type { Oferta, Pessoa } from "./modelo";
export function FotoServico({ s, classe }: { s: Oferta; classe?: string }) {
  return (
    <ServiceIcon
      icon={ilustracaoDoServico(s.nome, s.icone)}
      className="simbolo-servico"
      imageClassName={classe ?? "imagem-modelo"}
    />
  );
}
export function Retrato({ p }: { p: Pessoa }) {
  return <StaffPhoto src={p.foto || p.capa} fallback={<UserRound className="simbolo-servico" />} />;
}
