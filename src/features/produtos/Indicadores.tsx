import {
  Boxes,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  PackageOpen,
  ReceiptText,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { SegmentBar } from "@/components/visual/SegmentBar";
import { StatusBadge } from "@/components/visual/StatusBadge";
import { IconTile } from "@/components/visual/SectionHeader";
import { useI18n } from "@/lib/i18n";
import type { Produto, Painel } from "./dados";
import { reais } from "./dados";

export function Vazio({
  tipo,
  texto,
}: {
  tipo: "estoque" | "reservas" | "historico";
  texto: string;
}) {
  const icone = { estoque: PackageOpen, reservas: CalendarClock, historico: ReceiptText }[tipo];
  return (
    <div className="grid justify-items-center gap-3 rounded-[var(--radius)] bg-card px-4 py-7 text-center text-card-foreground shadow-sm">
      <IconTile icon={icone} size="lg" tone="muted" className="size-16 [&_svg]:size-8" />
      <p className="max-w-60 text-sm font-semibold">{texto}</p>
    </div>
  );
}

export function Saldo({ p }: { p: Produto }) {
  const { t } = useI18n();
  const partes = [
    {
      label: t("prod.disponivel"),
      icon: CheckCircle2,
      value: p.disponivel,
      tone: "success" as const,
    },
    {
      label: t("prod.reservado"),
      icon: CalendarClock,
      value: p.reservado ?? 0,
      tone: "info" as const,
    },
  ];
  const veSaldo = p.fisico !== undefined && p.reservado !== undefined;
  return (
    <>
      <div className="grid min-w-0 gap-3 rounded-[var(--detail-radius)] bg-muted/50 p-3">
        <dl className="flex flex-wrap justify-between gap-2">
          {veSaldo && (
            <div>
              <dt className="text-xs text-muted-foreground">{t("prod.fisico")}</dt>
              <dd className="flex items-center gap-1.5 text-lg font-bold tabular-nums">
                <Boxes className="size-4 text-muted-foreground" aria-hidden />
                {p.fisico}
              </dd>
            </div>
          )}
          {partes
            .filter((_, i) => veSaldo || i === 0)
            .map(({ icon: Icone, label, value, tone }) => (
              <div key={tone}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="flex items-center gap-1.5 text-lg font-bold tabular-nums">
                  <Icone
                    className={
                      tone === "success"
                        ? "size-4 text-[color:var(--tone-success-ink)]"
                        : "size-4 text-[color:var(--tone-info-ink)]"
                    }
                    aria-hidden
                  />
                  {value}
                </dd>
              </div>
            ))}
        </dl>
        {veSaldo && !!p.fisico && (
          <SegmentBar
            segments={partes}
            size="sm"
            legend={false}
            summary={partes.map((a) => a.label + " " + a.value).join(", ")}
          />
        )}
      </div>
      {!p.ativo ? (
        <StatusBadge className="justify-self-start" tone="neutral" label={t("prod.inativo")} />
      ) : p.disponivel === 0 ? (
        <StatusBadge className="justify-self-start" tone="warning" label={t("prod.esgotado")} />
      ) : (
        p.minimo !== undefined &&
        p.disponivel <= p.minimo && (
          <StatusBadge className="justify-self-start" tone="warning" label={t("prod.baixo")} />
        )
      )}
    </>
  );
}

function Medida({ titulo, valor, icone }: { titulo: string; valor: number; icone: LucideIcon }) {
  const { intlLocale } = useI18n();
  return (
    <div className="relative grid min-w-0 content-center pl-10">
      <dt className="text-xs text-muted-foreground">
        <IconTile
          icon={icone}
          tone="muted"
          size="sm"
          className="absolute left-0 top-1/2 -translate-y-1/2"
        />
        {titulo}
      </dt>
      <dd className="text-sm font-bold tabular-nums">{reais(valor, intlLocale)}</dd>
    </div>
  );
}

export function Valores({ venda }: { venda: Painel["totais"][number] }) {
  const { t } = useI18n();
  return (
    <dl className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
      <Medida icone={Wallet} titulo={t("prod.receita")} valor={venda.total} />
      {!venda.individual && (
        <Medida icone={CircleDollarSign} titulo={t("prod.comissao")} valor={venda.comissao} />
      )}
      {venda.margem != null && (
        <Medida icone={TrendingUp} titulo={t("prod.resultado")} valor={venda.margem} />
      )}
    </dl>
  );
}
