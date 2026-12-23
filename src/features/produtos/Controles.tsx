import {
  ArrowDown,
  ArrowUp,
  Check,
  Save,
  ShoppingBag,
  ArrowRight,
  CalendarPlus,
  CircleDollarSign,
  Minus,
  Plus,
  ReceiptText,
  Tag,
  Store,
  UserRound,
  Boxes,
  Wallet,
  UsersRound,
  PackageOpen,
  ImagePlus,
} from "lucide-react";

import { PersonAvatar } from "@/components/visual/PersonAvatar";

import { SettingRow } from "@/components/visual/SettingRow";
import { ServiceIcon } from "@/components/ui/service-icon";

import { FotoProduto } from "./FotoProduto";
import { useState, useId, useEffect, type ReactNode } from "react";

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
const simbolos = {
  compartilhado: Boxes,
  individual: UserRound,
  balcao: Store,
  ofertas: CalendarPlus,
  comissoes: CircleDollarSign,
};
function Marcador({
  id,
  valor,
  mudar,
}: {
  id: string;
  valor: boolean;
  mudar: (ativo: boolean) => void;
}) {
  return (
    <span className="relative grid size-6 place-items-center">
      <input
        id={id}
        type="checkbox"
        className="peer absolute size-11 cursor-pointer opacity-0"
        checked={valor}
        onChange={(ev) => mudar(ev.target.checked)}
      />
      <span
        aria-hidden
        className="pointer-events-none grid size-6 place-items-center rounded-[var(--detail-radius)] border border-muted-foreground text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2"
      >
        <Check className="size-4" strokeWidth={3} />
      </span>
    </span>
  );
}
function Opcao({
  texto,
  valor,
  mudar,
  imagem,
}: {
  texto: string;
  valor: boolean;
  mudar: (ativo: boolean) => void;
  imagem?: ReactNode;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3 pr-2 text-sm font-semibold [overflow-wrap:anywhere]"
    >
      {imagem}
      <span className="min-w-0 flex-1">{texto}</span>
      <Marcador id={id} valor={valor} mudar={mudar} />
    </label>
  );
}
function Previa({ nome, foto, marca }: { nome: string; foto: string; marca: string }) {
  const { t } = useI18n();
  const [link, mostrar] = useState("");
  const [erro, falhou] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      const novaFoto = foto.startsWith("https://") ? foto : "";
      if (link !== novaFoto) {
        falhou("");
        mostrar(novaFoto);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [foto, link]);
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-[var(--radius)] bg-muted p-3">
      <FotoProduto
        key={link === foto ? link : ""}
        produto={{ nome, foto: link === foto ? link : "" }}
        aoFalhar={falhou}
      />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <ImagePlus aria-hidden className="size-4" />
          {t("prod.previa")}
        </span>
        {nome && <strong className="mt-1 block">{nome}</strong>}
        {marca && <span className="block text-sm">{marca}</span>}
        {foto && erro === foto && (
          <span role="alert" className="mt-1 block text-sm font-semibold text-destructive">
            {t("prod.semFoto")}
          </span>
        )}
      </div>
    </div>
  );
}
function Quantidade({
  valor,
  maximo,
  mudar,
}: {
  valor: number;
  maximo: number;
  mudar: (v: number) => void;
}) {
  const id = useId();
  const { t } = useI18n();
  return (
    <div className="grid min-w-0 gap-1.5">
      <label className="text-sm font-semibold" htmlFor={id}>
        {t("prod.qtd")}
      </label>
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          className="action-button action-neutral"
          aria-label={t("prod.menos")}
          disabled={valor <= 1}
          onClick={() => mudar(Math.max(1, valor - 1))}
        >
          <Minus aria-hidden />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={maximo}
          step={1}
          className={campo + " text-center font-bold tabular-nums"}
          value={valor || ""}
          onChange={(ev) => mudar(Number(ev.target.value))}
          required
        />
        <button
          type="button"
          className="action-button action-neutral"
          aria-label={t("prod.mais")}
          disabled={valor >= maximo}
          onClick={() => mudar(Math.min(maximo, valor + 1))}
        >
          <Plus aria-hidden />
        </button>
      </div>
    </div>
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
  foto,
  comissoes,
  salvar,
}: {
  pessoa: Vendedor;
  foto?: string | null;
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
      <Opcao
        imagem={
          <PersonAvatar
            profissional
            name={pessoa.nome}
            src={foto}
            seed={pessoa.profissional}
            size="md"
          />
        }
        texto={pessoa.nome}
        valor={ativa}
        mudar={ativar}
      />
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
export function Configuracao({
  dados,
  salvar,
  equipe,
}: {
  dados: Painel;
  salvar: Salvar;
  equipe: readonly { id: string; avatar_url?: string | null }[];
}) {
  const { t } = useI18n();
  const [opcoes, ajustar] = useState(dados.opcoes);
  const base = useId();
  const opcao = (nome: keyof Opcoes) => {
    const id = base + nome;
    return (
      <SettingRow
        className="pr-2"
        title={t(`prod.${nome}`)}
        icon={simbolos[nome]}
        tone={opcoes[nome] ? "selected" : "muted"}
        controlId={id}
        control={
          <Marcador
            id={id}
            valor={opcoes[nome]}
            mudar={(novo) => ajustar({ ...opcoes, [nome]: novo })}
          />
        }
      />
    );
  };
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
            <p className="mb-1 pb-3 pl-12 text-sm text-muted-foreground">
              {t("prod.individualHint")}
            </p>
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
          <h3 className="brand-content-title mt-1 flex items-center gap-2 font-bold">
            <UsersRound aria-hidden className="size-5 shrink-0" />
            {t("prod.autorizacao")}
          </h3>
          <p className="text-sm text-muted-foreground">{t("prod.ajudaEquipe")}</p>
          {dados.equipe.map((p) => (
            <RegraIndividual
              key={JSON.stringify(p)}
              pessoa={p}
              foto={equipe.find((x) => x.id === p.profissional)?.avatar_url}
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
  catalogo,
}: {
  tela: Tela;
  catalogo: readonly { id: string; icon?: string | null }[];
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
  const [previa, atualizar] = useState({
    nome: p?.nome ?? "",
    foto: p?.foto ?? "",
    marca: p?.marca ?? "",
  });
  const maximo =
    tipo === "vender"
      ? Math.min(999, p?.disponivel ?? 0)
      : saida
        ? (p?.disponivel ?? 0)
        : 1000000 - (p?.fisico ?? 0);
  const validos = Number.isInteger(qtd) && qtd >= 1 && qtd <= maximo;
  const depois = (p?.disponivel ?? 0) + (tipo === "vender" || saida ? -qtd : qtd);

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
        onChange={(ev) => {
          if (nome === "nome" || nome === "marca" || nome === "foto")
            atualizar({ ...previa, [nome]: ev.target.value.trim() });
        }}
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
      {tipo === "salvar" ? (
        <h3 className="brand-content-title text-lg font-bold [overflow-wrap:anywhere]">
          {t(novo ? "prod.novo" : "prod.editar")}
        </h3>
      ) : (
        p && (
          <div className="flex min-w-0 items-center gap-3">
            <FotoProduto produto={p} tamanho="grande" />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              {p.marca && <span className="text-sm text-muted-foreground">{p.marca}</span>}
              <h3 className="brand-content-title text-lg font-bold">{p.nome}</h3>
              <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums">
                <Tag aria-hidden className="size-4 shrink-0" />
                {reais(p.preco, intlLocale)}
              </span>
            </div>
          </div>
        )
      )}
      {tipo === "salvar" ? (
        <>
          <Previa {...previa} />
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
                  imagem={
                    <span
                      aria-hidden
                      className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-[var(--detail-radius)] bg-muted"
                    >
                      <ServiceIcon
                        icon={catalogo.find((x) => x.id === s.id)?.icon}
                        className="size-5"
                        imageClassName="size-10"
                      />
                    </span>
                  }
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
          <Quantidade valor={qtd} mudar={quantidade} maximo={maximo} />
          {p && (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-[var(--detail-radius)] bg-muted p-3 text-sm">
              <span className="flex items-center gap-2">
                <Boxes aria-hidden className="size-4 shrink-0" />
                {t("prod.apos")}
              </span>
              <span
                aria-live="polite"
                className="inline-flex items-center gap-2 font-bold tabular-nums"
              >
                <span className="text-muted-foreground">{p.disponivel}</span>
                <ArrowRight aria-hidden className="size-4" />
                {validos ? depois : "—"}
              </span>
            </div>
          )}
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
              <strong className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <ReceiptText className="size-5" aria-hidden />
                  {t("prod.total")}
                </span>
                <span className="text-xl tabular-nums" aria-live="polite">
                  {validos ? reais((p?.preco ?? 0) * qtd, intlLocale) : "—"}
                </span>
              </strong>
              <small className="flex items-center gap-2 text-muted-foreground">
                <Wallet className="size-4 shrink-0" aria-hidden />
                {t("prod.balcaoHint")}
              </small>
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
