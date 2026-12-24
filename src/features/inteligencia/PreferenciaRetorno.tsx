import { useMutation, useQuery } from "@tanstack/react-query";
import { BellOff, Mail } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useConsulta } from "./api";

type Preferencia = { ativo: boolean; ligado: boolean; permitido: boolean };
export function PreferenciaRetorno({
  loja,
  usuario,
  marketing,
}: {
  loja: string;
  usuario: string;
  marketing: boolean;
}) {
  const { consultar, pronto } = useConsulta(usuario);
  const { t } = useI18n();
  const consulta = useQuery({
    enabled: pronto,
    queryKey: ["intel-preferencia", loja, usuario, marketing],
    gcTime: 0,
    retry: false,
    queryFn: () => consultar<Preferencia>("intel_preferencia", loja),
  });
  const gravar = useMutation({
    mutationFn: (permitir: boolean) =>
      consultar<Preferencia>("intel_preferencia", loja, { p_permitir: permitir }),
    onSettled: async () => {
      await consulta.refetch();
    },
  });
  const info = pronto ? consulta.data : undefined;
  if (!info || (!info.ativo && !info.ligado)) return null;
  return (
    <section className="space-y-2 rounded-2xl bg-muted/60 p-4 text-sm">
      <h3 className="flex items-center gap-2 font-semibold">
        <Mail className="size-5 shrink-0" aria-hidden />
        {t("intel.pedir")}
      </h3>
      <p>{t("intel.privado")}</p>
      {info.ligado || (info.permitido && marketing) ? (
        <button
          type="button"
          className="action-button action-confirm"
          disabled={gravar.isPending || consulta.isFetching}
          onClick={() => gravar.mutate(!info.ligado)}
        >
          {info.ligado ? (
            <BellOff className="size-4" aria-hidden />
          ) : (
            <Mail className="size-4" aria-hidden />
          )}
          {t(info.ligado ? "intel.desligar" : "intel.ligar")}
        </button>
      ) : (
        <p className="text-muted-foreground">{t("intel.permissao")}</p>
      )}
      {gravar.isError && <p role="alert">{t("intel.erro")}</p>}
      {gravar.isSuccess && <p role="status">{t("intel.pronto")}</p>}
    </section>
  );
}
