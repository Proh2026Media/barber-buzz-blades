import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Save, ShoppingBag } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import {
  reais,
  type Opcoes,
  type Painel,
  type Produto,
  type Pedido,
  type Regra,
  type Vendedor,
} from "./dados";

export type Salvar = (acao: string, dados: Pedido) => void;
export type Tela = { tipo: "salvar" | "ajustar" | "vender"; produto?: Produto };
const campo =
  "min-h-11 w-full min-w-0 rounded-[var(--button-radius)] border border-input bg-background px-4 py-2 text-base text-foreground";
export const bloco =
  "grid min-w-0 gap-3 rounded-[var(--radius)] bg-card p-4 text-card-foreground shadow-sm";
const grade = "grid min-w-0 gap-3 sm:grid-cols-2";
const centavos = (s: string) => Math.round(Number(s.trim().replace(",", ".")) * 100);
const valor = (n: number) => (n / 100).toFixed(2).replace(".", ",");
function Campo({ titulo, children }: { titulo: MessageKey; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <label className="grid min-w-0 content-start gap-1 text-sm font-medium">
      {t(titulo)}
      {children}
    </label>
  );
}
function Opcao({
  texto,
  valor,
  mudar,
}: {
  texto: string;
  valor: boolean;
  mudar: (ativo: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 min-w-0 cursor-pointer items-center justify-between gap-3 text-sm font-semibold [overflow-wrap:anywhere]">
      {texto}
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-primary"
        checked={valor}
        onChange={(ev) => mudar(ev.target.checked)}
      />
    </label>
  );
}
function BotaoSalvar({ texto = "prod.salvar" }: { texto?: MessageKey }) {
  const { t } = useI18n();
  return (
    <button type="submit" className="action-button">
      <Save aria-hidden />
      {t(texto)}
    </button>
  );
}
function RegraIndividual({
  pessoa,
  comissoes,
  salvar,
}: {
  pessoa: Vendedor;
  comissoes: boolean;
  salvar: Salvar;
}) {
  const { t } = useI18n();
  const [ativa, ativar] = useState(pessoa.habilitado);
  const [regra, definir] = useState(pessoa.regra);
  const [taxa, atualizar] = useState(valor(pessoa.taxa));
  return (
    <form
      className={bloco}
      onSubmit={(ev) => {
        ev.preventDefault();
        salvar("autorizar", {
          profissional: pessoa.profissional,
          habilitado: ativa,
          regra,
          taxa: regra === "nenhuma" ? 0 : centavos(taxa),
        });
      }}
    >
      <Opcao texto={pessoa.nome} valor={ativa} mudar={ativar} />
      {ativa && comissoes && (
        <>
          <div className={grade}>
            <Campo titulo="prod.regra">
              <select
                className={campo}
                value={regra}
                onChange={(ev) => {
                  definir(ev.target.value as Regra);
                  atualizar("0,00");
                }}
              >
                {(["nenhuma", "fixa", "percentual", "margem"] as const).map((item) => (
                  <option key={item} value={item}>
                    {t(`prod.${item}`)}
                  </option>
                ))}
              </select>
            </Campo>
            {regra !== "nenhuma" && (
              <Campo titulo={regra === "fixa" ? "prod.reais" : "prod.taxa"}>
                <input
                  required
                  className={campo}
                  inputMode="decimal"
                  pattern={
                    regra === "fixa"
                      ? "[0-9]{1,5}([.,][0-9]{1,2})?"
                      : "([0-9]{1,2}([.,][0-9]{1,2})?|100([.,]0{1,2})?)"
                  }
                  value={taxa}
                  onChange={(ev) => atualizar(ev.target.value)}
                />
              </Campo>
            )}
          </div>
          {regra === "margem" && (
            <p className="text-xs text-muted-foreground">{t("prod.margemHint")}</p>
          )}
        </>
      )}
      {(ativa !== pessoa.habilitado ||
        regra !== pessoa.regra ||
        centavos(taxa) !== pessoa.taxa) && <BotaoSalvar />}
    </form>
  );
}
export function Configuracao({ dados, salvar }: { dados: Painel; salvar: Salvar }) {
  const { t } = useI18n();
  const [opcoes, ajustar] = useState(dados.opcoes);
  const opcao = (nome: keyof Opcoes) => (
    <Opcao
      texto={t(`prod.${nome}`)}
      valor={opcoes[nome]}
      mudar={(novo) => ajustar({ ...opcoes, [nome]: novo })}
    />
  );
  return (
    <>
      <form
        className={bloco}
        onSubmit={(ev) => {
          ev.preventDefault();
          const algum = opcoes.compartilhado || opcoes.individual;
          salvar("opcoes", {
            ...opcoes,
            balcao: algum && opcoes.balcao,
            ofertas: algum && opcoes.ofertas,
            comissoes: opcoes.compartilhado && opcoes.comissoes,
          });
        }}
      >
        <p className="text-sm text-muted-foreground">{t("prod.entradaHint")}</p>
        <div className="divide-y divide-border">
          {opcao("compartilhado")}
          {opcao("individual")}
          {opcoes.individual && (
            <p className="pb-3 text-sm text-muted-foreground">{t("prod.individualHint")}</p>
          )}
          {(opcoes.individual || opcoes.compartilhado) && (
            <>
              {opcao("balcao")}
              {opcao("ofertas")}
            </>
          )}
          {opcoes.compartilhado && opcao("comissoes")}
        </div>
        <BotaoSalvar />
      </form>
      {dados.autoriza && dados.opcoes.compartilhado && (
        <>
          <h3 className="font-bold">{t("prod.autorizacao")}</h3>
          <p className="text-sm text-muted-foreground">{t("prod.ajudaEquipe")}</p>
          {dados.equipe.map((p) => (
            <RegraIndividual
              key={JSON.stringify(p)}
              pessoa={p}
              salvar={salvar}
              comissoes={dados.opcoes.comissoes}
            />
          ))}
        </>
      )}
    </>
  );
}

export function Formulario({
  tela,
  dados,
  salvar,
  voltar,
}: {
  tela: Tela;
  dados: Painel;
  salvar: Salvar;
  voltar: () => void;
}) {
  const { t, intlLocale } = useI18n();
  const { produto: p, tipo } = tela;
  const [qtd, quantidade] = useState(1);
  const [saida, retirar] = useState(false);
  const [ativo, ativar] = useState(p?.ativo ?? true);
  const [servicos, ligar] = useState(() =>
    dados.servicos.filter((s) => p?.servicos?.includes(s.id)).map((s) => s.id),
  );
  const novo = !p;
  function enviar(form: HTMLFormElement) {
    const f = new FormData(form);
    const txt = (nome: string) => String(f.get(nome) ?? "").trim();
    if (tipo === "salvar")
      salvar(tipo, {
        id: p?.id,
        individual: p?.individual ?? dados.proprio,
        nome: txt("nome"),
        sku: txt("codigo"),
        marca: txt("marca"),
        descricao: txt("descricao"),
        foto: txt("foto"),
        preco: centavos(txt("preco")),
        custo: centavos(txt("custo")),
        minimo: Number(txt("minimo")),
        quantidade: Number(txt("inicial")),
        servicos,
        ativo,
      });
    if (tipo === "ajustar")
      salvar(tipo, { id: p?.id, quantidade: saida ? -qtd : qtd, motivo: txt("motivo") });
    if (tipo === "vender")
      salvar(tipo, {
        id: p?.id,
        quantidade: qtd,
        preco: p?.preco,
        profissional: txt("profissional") || null,
      });
  }
  const texto = (
    nome: "nome" | "marca" | "codigo" | "descricao" | "foto",
    padrao: string | undefined | null,
    max: number,
  ) => (
    <Campo titulo={`prod.${nome}`}>
      <input
        className={campo}
        name={nome}
        type={nome === "foto" ? "url" : "text"}
        pattern={nome === "foto" ? "https://.*" : undefined}
        defaultValue={padrao ?? ""}
        required={nome === "nome"}
        maxLength={max}
      />
    </Campo>
  );
  return (
    <form
      className={bloco}
      onSubmit={(ev) => {
        ev.preventDefault();
        enviar(ev.currentTarget);
      }}
    >
      <h3 className="text-lg font-bold [overflow-wrap:anywhere]">
        {tipo === "salvar" ? t(novo ? "prod.novo" : "prod.editar") : p?.nome}
      </h3>
      {tipo === "salvar" ? (
        <>
          {texto("nome", p?.nome, 90)}
          <div className={grade}>
            {texto("marca", p?.marca, 70)}
            {texto("codigo", p?.sku, 50)}
          </div>
          {texto("descricao", p?.descricao, 300)}
          {texto("foto", p?.foto, 1500)}
          <div className={grade}>
            <Campo titulo="prod.preco">
              <input
                name="preco"
                className={campo}
                inputMode="decimal"
                required
                pattern="[0-9]{1,5}([.,][0-9]{1,2})?"
                defaultValue={p ? valor(p.preco) : ""}
              />
            </Campo>
            <Campo titulo="prod.custo">
              <input
                name="custo"
                className={campo}
                inputMode="decimal"
                required
                pattern="[0-9]{1,5}([.,][0-9]{1,2})?"
                defaultValue={valor(p?.custo ?? 0)}
              />
            </Campo>
            {novo && (
              <Campo titulo="prod.inicial">
                <input
                  className={campo}
                  name="inicial"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="1000000"
                  defaultValue={0}
                  required
                />
              </Campo>
            )}
            <Campo titulo="prod.minimo">
              <input
                className={campo}
                name="minimo"
                type="number"
                inputMode="numeric"
                min="0"
                max="1000000"
                defaultValue={p?.minimo ?? 0}
                required
              />
            </Campo>
          </div>
          {dados.opcoes.ofertas && (
            <fieldset className="grid min-w-0 gap-1">
              <legend className="font-semibold">{t("prod.servicos")}</legend>
              {dados.servicos.map((s) => (
                <Opcao
                  key={s.id}
                  texto={s.nome}
                  valor={servicos.includes(s.id)}
                  mudar={(sim) =>
                    ligar(sim ? [...servicos, s.id] : servicos.filter((i) => i !== s.id))
                  }
                />
              ))}
            </fieldset>
          )}
          {!novo && <Opcao texto={t("prod.ativo")} valor={ativo} mudar={ativar} />}
          <BotaoSalvar texto="prod.salvarProduto" />
        </>
      ) : (
        <>
          {tipo === "ajustar" && (
            <div className="grid grid-cols-2 gap-2">
              {[false, true].map((v) => {
                const Icone = v ? ArrowUp : ArrowDown;
                return (
                  <button
                    key={String(v)}
                    type="button"
                    aria-pressed={saida === v}
                    onClick={() => retirar(v)}
                    className={saida === v ? "action-button" : "action-button action-neutral"}
                  >
                    <Icone aria-hidden />
                    {t(v ? "prod.saida" : "prod.entrada")}
                  </button>
                );
              })}
            </div>
          )}
          <Campo titulo="prod.qtd">
            <input
              className={campo}
              type="number"
              inputMode="numeric"
              min={1}
              max={
                tipo === "vender"
                  ? Math.min(999, p?.disponivel ?? 0)
                  : saida
                    ? p?.disponivel
                    : 1000000
              }
              defaultValue={1}
              onChange={(ev) => quantidade(Number(ev.target.value))}
              required
            />
          </Campo>
          {tipo === "ajustar" ? (
            <>
              <Campo titulo="prod.motivo">
                <input name="motivo" className={campo} maxLength={130} required />
              </Campo>
              <BotaoSalvar texto="prod.registrar" />
            </>
          ) : (
            <>
              {dados.gerente && !p?.individual && (
                <Campo titulo="prod.vendedor">
                  <select name="profissional" className={campo}>
                    <option value="">{t("prod.direta")}</option>
                    {dados.equipe
                      .filter((e) => e.habilitado)
                      .map((e) => (
                        <option key={e.profissional} value={e.profissional}>
                          {e.nome}
                        </option>
                      ))}
                  </select>
                </Campo>
              )}
              <strong className="flex flex-wrap justify-between gap-2">
                {t("prod.total")} <span>{reais((p?.preco ?? 0) * qtd, intlLocale)}</span>
              </strong>
              <small>{t("prod.balcaoHint")}</small>
              <button type="submit" className="action-button">
                <ShoppingBag aria-hidden />
                {t("prod.confirmar")}
              </button>
            </>
          )}
        </>
      )}
      <button type="button" className="action-button action-neutral" onClick={voltar}>
        {t("prod.cancelar")}
      </button>
    </form>
  );
}
