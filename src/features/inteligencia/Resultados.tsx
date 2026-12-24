import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Gift,
  PackageCheck,
  RefreshCw,
  Save,
  ShoppingBag,
  Store,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { reais } from "@/features/produtos/dados";
import { IconTile } from "@/components/visual/SectionHeader";
import { StatusBadge } from "@/components/visual/StatusBadge";

type Origem = "servico" | "produto" | "premio";
type Campos = "recebido" | "desconto" | "repasse" | "estorno" | "extras";
type Valores = Record<Campos, number | null>;
type Linha = Valores & {
  referencia: string;
  data: string;
  origem: Origem;
  nome: string | null;
  vendedor: string | null;
  valor: number | null;
  comissao: number;
  versao: number;
  balcao: boolean;
};
type Produto = {
  id: string;
  nome: string;
  livre: number;
  cobertura: number | null;
  dias: number | null;
  folga: number | null;
  parado: number | null;
  sem_giro: number | null;
};
type Resumo = {
  escopo: "loja" | "proprio";
  editar: boolean;
  zona: string;
  total: number;
  visitas: {
    elegiveis: number;
    vistas: number;
    reservas: number;
    retiradas: number;
    margem100: number | null;
  };
  ofertas: {
    nome: string;
    servico: string | null;
    elegiveis: number;
    vistas: number;
    reservas: number;
    liberadas: number;
    retiradas: number;
    vistas_retiradas: number;
  }[];
  frequencia: { premio: boolean; base: number; retornos: number }[] | null;
  fidelidade: {
    resgates: number;
    pontos: number;
    premios: number | null;
    pendentes: number;
  } | null;
  caixa: Valores & { pendentes: number };
  vendas: {
    balcao: boolean;
    valor: number;
    custo: number;
    comissao: number;
    margem: number;
    liquido: number | null;
    repasse: number | null;
    pendentes: number;
  }[];
  vendedores: {
    vendedor: string | null;
    liquido: number | null;
    valor: number;
    comissao: number;
    repasse: number | null;
  }[];
  estoque: Produto[];
  linhas: Linha[];
};
const rpc = supabase.rpc.bind(supabase) as unknown as (
  nome: "inteligencia_resultados" | "inteligencia_conferir",
  dados: Record<string, unknown>,
) => PromiseLike<{ data: Resumo | null; error: unknown }>;
const rotulos = {
  recebido: "intel.produtos.recebido",
  desconto: "intel.produtos.desconto",
  repasse: "intel.produtos.repasse",
  estorno: "intel.produtos.estorno",
  extras: "intel.produtos.extras",
} as const;
const campos = Object.keys(rotulos) as Campos[];
const grade =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]";
const pequeno = "grid min-w-0 gap-2 rounded-[var(--detail-radius)] bg-muted/60 p-3 text-foreground";
const entrada =
  "w-full min-w-0 min-h-11 rounded-[var(--button-radius)] border border-input bg-background px-3 py-2 text-base text-foreground";
function Secao({
  icone,
  titulo,
  children,
}: {
  icone: LucideIcon;
  titulo: MessageKey;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section className="grid min-w-0 content-start gap-3 rounded-[var(--radius)] bg-card p-4 text-card-foreground shadow-sm">
      <h3 className="flex min-w-0 items-center gap-2 text-base font-bold">
        <IconTile icon={icone} size="sm" tone="muted" />
        {t(titulo)}
      </h3>
      {children}
    </section>
  );
}
function Medida({ nome, valor }: { nome: MessageKey; valor: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-sm">
      <span>{t(nome)}</span>
      <strong className="tabular-nums">{valor ?? t("intel.produtos.naoInformado")}</strong>
    </div>
  );
}
type Salvar = (
  origem: Origem | "prazo",
  id: string,
  dados: Record<string, number>,
) => Promise<void>;
function Edicao({ linha, produto, salvar }: { linha?: Linha; produto?: Produto; salvar: Salvar }) {
  const { t } = useI18n();
  const [ocupado, bloquear] = useState(false);
  const [aviso, avisar] = useState<MessageKey | null>(null);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const form = new FormData(e.currentTarget);
    const dados: Record<string, number> = {};
    if (linha) {
      dados.versao = linha.versao;
      for (const campo of campos) {
        const texto = String(form.get(campo) ?? "0").trim();
        if (!/^\d{1,9}([.,]\d{1,2})?$/.test(texto)) return avisar("intel.produtos.dados");
        dados[campo] = Math.round(Number(texto.replace(",", ".")) * 100);
      }
      if (
        dados.estorno > dados.recebido ||
        (linha.origem === "produto" &&
          (dados.desconto + dados.recebido > (linha.valor ?? 0) || dados.repasse > linha.comissao))
      )
        return avisar("intel.produtos.limite");
    } else {
      dados.dias = Number(form.get("dias"));
      dados.folga = Number(form.get("folga"));
    }
    bloquear(true);
    avisar(null);
    try {
      await salvar(linha?.origem ?? "prazo", linha?.referencia ?? produto!.id, dados);
    } catch {
      avisar("intel.produtos.falha");
    } finally {
      bloquear(false);
    }
  }
  return (
    <form onSubmit={enviar} className="grid min-w-0 gap-3">
      <fieldset
        className="grid min-w-0 gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr))]"
        disabled={ocupado}
      >
        {produto
          ? (["dias", "folga"] as const).map((c) => (
              <label className="grid min-w-0 content-end gap-1 text-sm" key={c}>
                {t(c === "dias" ? "intel.produtos.dias" : "intel.produtos.folga")}
                <input
                  type="number"
                  inputMode="numeric"
                  className={entrada}
                  min={0}
                  max={365}
                  required
                  name={c}
                  defaultValue={produto[c] ?? ""}
                />
              </label>
            ))
          : linha &&
            campos.map((c) =>
              linha.origem === "premio" && c !== "extras" ? null : (
                <label className="grid min-w-0 content-end gap-1 text-sm" key={c}>
                  {t(linha.origem === "premio" ? "intel.produtos.premio" : rotulos[c])}
                  <input
                    inputMode="decimal"
                    className={entrada}
                    name={c}
                    maxLength={12}
                    required
                    defaultValue={
                      linha[c] === null && (c === "recebido" || linha.origem === "premio")
                        ? ""
                        : ((linha[c] ?? 0) / 100).toFixed(2).replace(".", ",")
                    }
                  />
                </label>
              ),
            )}
      </fieldset>
      {aviso && (
        <p role="alert" className="text-sm">
          {t(aviso)}
        </p>
      )}
      <button type="submit" className="action-button" disabled={ocupado}>
        <Save aria-hidden />
        {t(
          ocupado
            ? "intel.produtos.processando"
            : produto
              ? "intel.produtos.ajustar"
              : "intel.produtos.registrar",
        )}
      </button>
    </form>
  );
}

export function Resultados({ shopId }: { shopId: string }) {
  const demo = useDemo();
  const { session } = useAuthSession(Boolean(demo));
  if (demo || !session?.user.id || !shopId) return null;
  return <Painel key={shopId + session.user.id} loja={shopId} usuario={session.user.id} />;
}
function Painel({ loja, usuario }: { loja: string; usuario: string }) {
  const { t, intlLocale } = useI18n();
  const [dias, periodo] = useState(30);
  const [pagina, mudar] = useState(0);
  const [salvo, confirmar] = useState<string | null>(null);
  const consulta = useQuery({
    queryKey: ["intel-produtos", loja, usuario, dias, pagina],
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const { error, data } = await rpc("inteligencia_resultados", {
        p_loja: loja,
        p_dias: dias,
        p_pagina: pagina,
      });
      if (error) throw error;
      return data;
    },
  });
  const salvar: Salvar = async (origem, id, dados) => {
    confirmar(null);
    const { error } = await rpc("inteligencia_conferir", {
      p_loja: loja,
      p_origem: origem,
      p_id: id,
      p_dados: dados,
    });
    if (error) throw error;
    confirmar(id);
    await consulta.refetch();
  };
  const atualizar = (
    <button
      type="button"
      className="action-button action-neutral"
      disabled={consulta.isFetching}
      onClick={() => void consulta.refetch()}
    >
      <RefreshCw aria-hidden />
      {t("intel.produtos.carregar")}
    </button>
  );
  if (consulta.isError)
    return (
      <div role="alert">
        {t("intel.produtos.erro")} {atualizar}
      </div>
    );
  const r = consulta.data;
  if (!r) return null;
  const v = r.visitas;
  const moeda = (n: number | null) => (n === null ? null : reais(n, intlLocale));
  const sucesso = (id: string) =>
    salvo === id ? (
      <span role="status" className="flex items-center gap-1 text-sm font-medium">
        <Check aria-hidden className="size-4" />
        {t("intel.produtos.salvo")}
      </span>
    ) : null;
  const semDados = <p className="text-sm text-muted-foreground">{t("intel.produtos.vazio")}</p>;
  const data = new Intl.DateTimeFormat(intlLocale, {
    timeZone: r.zona,
    dateStyle: "short",
    timeStyle: "short",
  });
  return (
    <div className="grid min-w-0 gap-4 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Boxes aria-hidden className="size-5" />
          {t("intel.produtos.titulo")} ·{" "}
          {t(r.escopo === "loja" ? "intel.produtos.todos" : "intel.produtos.proprios")}
        </h2>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={t("intel.produtos.filtro")}
            className={entrada + " !w-auto"}
            value={dias}
            onChange={(e) => {
              periodo(Number(e.target.value));
              mudar(0);
              confirmar(null);
            }}
          >
            {[7, 30, 90].map((n) => (
              <option value={n} key={n}>
                {t("intel.produtos.periodo", { dias: n })}
              </option>
            ))}
          </select>
          {atualizar}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{t("intel.produtos.coorte")}</p>
      <div className={grade}>
        <Secao titulo="intel.produtos.ofertas" icone={ShoppingBag}>
          {v.elegiveis ? (
            <>
              {(["elegiveis", "vistas", "reservas", "retiradas"] as const).map((k) => (
                <div key={k}>
                  <Medida
                    nome={`intel.produtos.${k}`}
                    valor={
                      k === "elegiveis"
                        ? v[k]
                        : t("intel.produtos.proporcao", { total: v[k], base: v.elegiveis })
                    }
                  />
                  <div
                    className="mt-1 h-2 overflow-hidden rounded-[var(--detail-radius)] bg-muted"
                    aria-hidden
                  >
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${(v[k] / v.elegiveis) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              <Medida nome="intel.produtos.margem100" valor={moeda(v.margem100)} />
            </>
          ) : (
            semDados
          )}
          <p className="text-xs text-muted-foreground">{t("intel.produtos.base")}</p>
        </Secao>
        <Secao titulo="intel.produtos.caixa" icone={Wallet}>
          {campos.map((k) => (
            <Medida key={k} nome={rotulos[k]} valor={moeda(r.caixa[k])} />
          ))}
          <span className="font-semibold">
            {t("intel.produtos.abertos", { total: r.caixa.pendentes })}
          </span>
          <p className="text-xs text-muted-foreground">{t("intel.produtos.ajudaCaixa")}</p>
        </Secao>
        {r.fidelidade && (
          <Secao titulo="intel.produtos.fidelidade" icone={Gift}>
            <Medida nome="intel.produtos.pontos" valor={r.fidelidade.pontos} />
            <Medida nome="intel.produtos.resgates" valor={r.fidelidade.resgates} />
            <Medida nome="intel.produtos.premios" valor={moeda(r.fidelidade.premios)} />
            <span className="font-semibold">
              {t("intel.produtos.abertos", { total: r.fidelidade.pendentes })}
            </span>
            {r.frequencia?.map((c) => (
              <Medida
                key={String(c.premio)}
                nome={c.premio ? "intel.produtos.comPremio" : "intel.produtos.semPremio"}
                valor={t("intel.produtos.proporcao", { total: c.retornos, base: c.base })}
              />
            ))}
            <p className="text-xs text-muted-foreground">
              {t("intel.produtos.amostra")} {t("intel.produtos.comparar")}
            </p>
          </Secao>
        )}
      </div>
      {!!r.ofertas.length && (
        <Secao titulo="intel.produtos.detalhes" icone={ShoppingBag}>
          <div className={grade}>
            {r.ofertas.map((o, i) => (
              <details className={pequeno + " self-start"} key={i}>
                <summary className="min-h-11 cursor-pointer text-sm">
                  <strong>
                    {o.servico || t("intel.produtos.servico")} · {o.nome}
                  </strong>
                  <span className="block">
                    {t("intel.produtos.retiradas")} ·{" "}
                    {t("intel.produtos.proporcao", { total: o.retiradas, base: o.elegiveis })}
                  </span>
                </summary>
                {(["elegiveis", "vistas", "reservas", "liberadas", "retiradas"] as const).map(
                  (k) => (
                    <Medida key={k} nome={`intel.produtos.${k}`} valor={o[k]} />
                  ),
                )}
                <Medida
                  nome="intel.produtos.taxa"
                  valor={
                    o.vistas
                      ? t("intel.produtos.proporcao", { total: o.vistas_retiradas, base: o.vistas })
                      : null
                  }
                />
              </details>
            ))}
          </div>
        </Secao>
      )}
      <Secao titulo="intel.produtos.vendas" icone={PackageCheck}>
        <div className={grade}>
          {r.vendas.length
            ? r.vendas.map((i) => (
                <div className={pequeno} key={String(i.balcao)}>
                  <h4 className="flex items-center gap-2 font-bold">
                    {i.balcao ? (
                      <Store aria-hidden size={18} />
                    ) : (
                      <ShoppingBag aria-hidden size={18} />
                    )}
                    {t(i.balcao ? "intel.produtos.avulsa" : "intel.produtos.agenda")}
                  </h4>
                  <Medida nome="intel.produtos.faturado" valor={moeda(i.valor)} />
                  <Medida nome="intel.produtos.custo" valor={moeda(i.custo)} />
                  <Medida nome="intel.produtos.comissao" valor={moeda(i.comissao)} />
                  <Medida nome="intel.produtos.margem" valor={moeda(i.margem)} />
                  <Medida nome="intel.produtos.liquido" valor={moeda(i.liquido)} />
                  <Medida nome="intel.produtos.repasse" valor={moeda(i.repasse)} />
                  <span className="text-xs">
                    {t("intel.produtos.abertos", { total: i.pendentes })}
                  </span>
                </div>
              ))
            : semDados}
        </div>
        <p className="text-xs text-muted-foreground">{t("intel.produtos.ajuda")}</p>
      </Secao>
      {!!r.vendedores.length && (
        <Secao titulo="intel.produtos.vendedores" icone={Users}>
          <div className={grade}>
            {r.vendedores.map((i, n) => (
              <div className={pequeno} key={n}>
                <strong>{i.vendedor || t("intel.produtos.semVendedor")}</strong>
                <Medida nome="intel.produtos.liquido" valor={moeda(i.liquido)} />
                <Medida nome="intel.produtos.faturado" valor={moeda(i.valor)} />
                <Medida nome="intel.produtos.comissao" valor={moeda(i.comissao)} />
                <Medida nome="intel.produtos.repasse" valor={moeda(i.repasse)} />
              </div>
            ))}
          </div>
        </Secao>
      )}
      <Secao titulo="intel.produtos.reposicao" icone={Truck}>
        <p className="text-sm text-muted-foreground">
          {t("intel.produtos.apuracao")} {t("intel.produtos.avisoDeCompra")}
        </p>
        <div className={grade}>
          {r.estoque.length
            ? r.estoque.map((p) => (
                <details className={pequeno + " self-start"} key={p.id}>
                  <summary className="min-h-11 cursor-pointer text-sm">
                    <strong>{p.nome}</strong> · {t("intel.produtos.livre", { quantidade: p.livre })}
                    <span className="mt-1 flex flex-wrap items-center gap-1">
                      {p.cobertura == null
                        ? t("intel.produtos.semBase")
                        : t("intel.produtos.previsao", {
                            dias: p.cobertura.toLocaleString(intlLocale),
                          })}
                      {p.cobertura !== null &&
                        p.dias !== null &&
                        p.cobertura <= p.dias + (p.folga ?? 0) && (
                          <StatusBadge tone="warning" label={t("intel.produtos.repor")} />
                        )}
                    </span>
                    {p.parado !== null && p.parado > 0 && p.sem_giro !== null && (
                      <span className="mt-2 block text-xs">
                        {t("intel.produtos.semGiro", { dias: p.sem_giro })} ·{" "}
                        <b>{moeda(p.parado)}</b>
                      </span>
                    )}
                  </summary>
                  {r.editar ? (
                    <Edicao produto={p} salvar={salvar} key={String(p.dias) + ":" + p.folga} />
                  ) : (
                    <>
                      <Medida nome="intel.produtos.dias" valor={p.dias} />
                      <Medida nome="intel.produtos.folga" valor={p.folga} />
                    </>
                  )}
                  {sucesso(p.id)}
                </details>
              ))
            : semDados}
        </div>
      </Secao>
      <Secao titulo="intel.produtos.conferencia" icone={ClipboardCheck}>
        <p className="text-sm text-muted-foreground">
          {t("intel.produtos.aviso")} {r.editar && t("intel.produtos.confirma")}
        </p>
        {!r.linhas.length && semDados}
        {r.linhas.map((l) => (
          <details className={pequeno} key={l.referencia}>
            <summary className="min-h-11 cursor-pointer text-sm">
              <strong>{l.nome || t("intel.produtos.servico")}</strong> ·{" "}
              {data.format(new Date(l.data))} {l.vendedor && " · " + l.vendedor}
              <span className="mt-1 flex flex-wrap items-center gap-2">
                {t(
                  l.origem === "premio"
                    ? "intel.produtos.premio"
                    : l.origem === "servico"
                      ? "intel.produtos.servico"
                      : l.balcao
                        ? "intel.produtos.avulsa"
                        : "intel.produtos.agenda",
                )}
                {l.valor !== null && <b>{moeda(l.valor)}</b>}
                <StatusBadge
                  tone={l.versao ? "success" : "neutral"}
                  label={t(l.versao ? "intel.produtos.conferido" : "intel.produtos.pendente")}
                />
              </span>
            </summary>
            <small>{t("intel.produtos.referencia", { id: l.referencia.slice(0, 8) })}</small>
            {l.origem === "produto" && (
              <Medida nome="intel.produtos.comissao" valor={moeda(l.comissao)} />
            )}
            {r.editar ? (
              <Edicao linha={l} salvar={salvar} key={l.versao} />
            ) : (
              campos.map((k) => <Medida key={k} nome={rotulos[k]} valor={moeda(l[k])} />)
            )}
            {sucesso(l.referencia)}
          </details>
        ))}
        {(pagina > 0 || r.total > 10) && (
          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              className="action-button action-neutral"
              disabled={!pagina}
              onClick={() => mudar(pagina - 1)}
            >
              <ChevronLeft aria-hidden />
              {t("intel.produtos.anterior")}
            </button>
            <button
              type="button"
              className="action-button action-neutral"
              disabled={r.total <= (pagina + 1) * 10}
              onClick={() => mudar(pagina + 1)}
            >
              {t("intel.produtos.proxima")}
              <ChevronRight aria-hidden />
            </button>
          </div>
        )}
      </Secao>
    </div>
  );
}
