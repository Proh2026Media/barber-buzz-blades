import { lazy, Suspense, useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Package, PauseCircle, Settings2, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Dialog, DialogContent, DialogBody, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { SettingRow, ConfirmDialog } from "@/components/visual";
import {
  chaveProduto,
  consultar,
  invalidarProdutos,
  usePainelProdutos,
  type Opcoes,
} from "../produtos/dados";

const Produtos = lazy(async () => ({ default: (await import("../produtos/Produtos")).Produtos }));

// O estado vem dos estoques da unidade. A loja e a plataforma usam a mesma operação
// e a mesma proteção contra desativação com retiradas pendentes.
export function ModuloEstoque({
  loja,
  nome,
  fuso,
  usuario,
  ativa,
}: {
  loja: string;
  nome: string;
  fuso: string;
  usuario: string;
  ativa: boolean;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const painel = usePainelProdutos(loja, usuario, ativa);
  const id = useId();
  const [aberto, abrir] = useState(false);
  const [chave, confirmar] = useState<string | null>(null);
  const [pendente, avisar] = useState(false);
  const opcoes = painel.data?.opcoes;
  const disponivel = ativa && !painel.isError && painel.data?.gerente && opcoes;
  const ativo = !!(opcoes?.compartilhado || opcoes?.individual);
  if (!disponivel) {
    const indisponivel =
      !ativa || (painel.error as { code?: string } | null)?.code === "42501" || painel.isSuccess;
    return (
      <SettingRow
        icon={Package}
        title={t("prod.estoque")}
        description={t(
          indisponivel
            ? "plat.shop.estoqueIndisponivel"
            : painel.isError
              ? "prod.erro"
              : "prod.carregando",
        )}
        onClick={painel.isError && !indisponivel ? () => void painel.refetch() : undefined}
      />
    );
  }
  const tipos = [
    opcoes.compartilhado && t("prod.compartilhado"),
    opcoes.individual && t("prod.individual"),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div>
      <SettingRow
        icon={Package}
        title={t("prod.estoque")}
        controlId={id}
        description={ativo ? tipos : t("plat.shop.estoqueDica")}
        control={
          <Switch
            id={id}
            checked={ativo}
            onCheckedChange={(ativar) => {
              if (ativar) abrir(true);
              else {
                avisar(false);
                confirmar(chaveProduto());
              }
            }}
          />
        }
      />
      {ativo && (
        <button
          type="button"
          className="action-button action-edit mb-2 w-full"
          onClick={() => abrir(true)}
        >
          <Settings2 aria-hidden className="size-4" />
          {t("plat.shop.estoqueGerir")}
        </button>
      )}
      <Dialog open={aberto} onOpenChange={abrir}>
        <DialogContent
          size="page"
          aria-describedby={undefined}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogTitle className="flex items-center gap-2 pe-10 text-lg [overflow-wrap:anywhere]">
            <Package className="size-5 shrink-0" aria-hidden />
            {t("prod.estoque")} · {nome}
          </DialogTitle>
          <DialogBody>
            <Suspense fallback={<p role="status">{t("prod.carregando")}</p>}>
              <Produtos loja={loja} usuario={usuario} fuso={fuso} />
            </Suspense>
          </DialogBody>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!chave}
        onOpenChange={(aberta) => {
          if (!aberta) confirmar(null);
        }}
        icon={Package}
        tone="warning"
        title={t("plat.shop.estoqueDesligar", { name: nome })}
        consequences={[
          {
            key: "operacao",
            icon: PauseCircle,
            tone: "neutral",
            text: t("plat.shop.estoquePausa"),
          },
          { key: "dados", icon: ShieldCheck, tone: "success", text: t("plat.shop.estoqueMantem") },
        ]}
        confirmLabel={t("plat.shop.estoqueDesativar")}
        cancelLabel={t("common.cancel")}
        errorText={t(pendente ? "prod.pendente" : "prod.erro")}
        onConfirm={async () => {
          if (!chave) return;
          const desligado: Opcoes = {
            compartilhado: false,
            individual: false,
            balcao: false,
            ofertas: false,
            comissoes: false,
          };
          try {
            await consultar(loja, "opcoes", { ...desligado, chave });
          } catch (erro) {
            avisar((erro as { message?: string })?.message === "RETIRADAS_PENDENTES");
            throw erro;
          }
          await invalidarProdutos(cache, loja);
        }}
      />
    </div>
  );
}
