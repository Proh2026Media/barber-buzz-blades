import {
  Building2,
  CalendarDays,
  CalendarPlus,
  Globe2,
  Images,
  PanelsTopLeft,
  Smartphone,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { CompactChoiceTiles } from "../shop/settings/CompactChoiceTiles";
import { formatos, modelosSite, type Dados, type Editor, type ModeloSite } from "./modelo";

/** Cada miniatura representa a composição do modelo com a capa da página em edição. */
function Amostra({ modelo, capa }: { modelo: ModeloSite; capa?: string | null }) {
  return (
    <span className="pagina-amostra" data-modelo={modelo}>
      <span>{capa ? <img src={capa} alt="" /> : <Images size={20} />}</span>
      <span />
      <span />
      <span />
    </span>
  );
}

export function EscolhasPagina({
  base,
  d,
  alterar,
  capa,
}: {
  base: Editor;
  d: Dados;
  alterar: (valor: Partial<Dados>) => void;
  capa?: string | null;
}) {
  const { t } = useI18n();
  const pessoa = Boolean(base.pessoa);
  const icones = { agenda: CalendarDays, site: Globe2, integrado: CalendarPlus };
  const notas = {
    agenda: t("site.formaAgenda"),
    site: t("site.formaSite"),
    integrado: t("site.formaIntegrado"),
  };
  const padrao = (note: string) => ({
    value: "herdar" as const,
    label: t("site.herdar"),
    note,
    media: <Building2 aria-hidden size={22} />,
  });
  const agenda = (d.formato ?? base.padrao) === "agenda";
  return (
    <>
      <CompactChoiceTiles
        className="pagina-escolhas"
        showLegend
        legend={t("site.paginaInicial")}
        value={d.formato ?? "herdar"}
        onChange={(valor) => alterar({ formato: valor === "herdar" ? null : valor })}
        options={[
          ...(pessoa ? [padrao(t(`site.${base.padrao}`))] : []),
          ...formatos.map((value) => {
            const Icone = icones[value];
            return {
              value,
              label: t(`site.${value}`),
              media: <Icone aria-hidden size={22} />,
              note: notas[value],
            };
          }),
        ]}
      />
      <CompactChoiceTiles
        className="pagina-escolhas pagina-modelos"
        columns={2}
        showLegend
        legend={t("site.modelo")}
        value={d.modelo ?? "herdar"}
        onChange={(valor) => alterar({ modelo: valor === "herdar" ? null : valor })}
        options={[
          ...(pessoa ? [padrao(t(`site.modelo.${base.modeloPadrao ?? "continua"}`))] : []),
          ...modelosSite.map((value) => ({
            value,
            label: t(`site.modelo.${value}`),
            media: <Amostra modelo={value} capa={capa} />,
          })),
        ]}
      />
      {agenda && <p className="text-sm text-muted-foreground">{t("site.modeloAjuda")}</p>}
      <CompactChoiceTiles
        className="pagina-escolhas"
        showLegend
        legend={t("site.icone")}
        value={d.abertura ?? "herdar"}
        onChange={(valor) => alterar({ abertura: valor === "herdar" ? null : valor })}
        options={[
          ...(pessoa
            ? [padrao(t(base.aberturaPadrao === "link" ? "site.seguir" : "site.direto"))]
            : []),
          {
            value: "agenda" as const,
            label: t("site.direto"),
            media: <Smartphone aria-hidden size={22} />,
          },
          {
            value: "link" as const,
            label: t("site.seguir"),
            media: <PanelsTopLeft aria-hidden size={22} />,
          },
        ]}
      />
    </>
  );
}
