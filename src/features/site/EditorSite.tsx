import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Eye,
  ImagePlus,
  PanelsTopLeft,
  PencilLine,
  Plus,
  Store,
  Trash2,
  Users,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { brandCornerClass, brandVariables } from "@/lib/shop/branding";
import { CopyField, DevicePreview, LoadingState } from "@/components/visual";
import { BrandFontFace } from "../shop/BrandFontFace";
import { EscolhasPagina } from "./EscolhasPagina";
import { Apresentacao } from "./Apresentacao";
import {
  dadosIniciais,
  previa,
  type Editor,
  type Dados,
  type Extras,
  type Nivel,
  type Foto,
} from "./modelo";
import "./site.css";

// A imagem só sai do aparelho na gravação privada. Redimensionar também elimina os metadados.
async function comprimir(arquivo: File) {
  if (!/^image\/(png|jpeg|webp)$/.test(arquivo.type) || arquivo.size > 12_000_000) throw Error();
  const imagem = await createImageBitmap(arquivo);
  try {
    const tela = document.createElement("canvas");
    const escala = Math.min(1, 960 / Math.max(imagem.width, imagem.height));
    tela.width = Math.max(1, Math.round(imagem.width * escala));
    tela.height = Math.max(1, Math.round(imagem.height * escala));
    const ctx = tela.getContext("2d");
    if (!ctx) throw Error();
    ctx.drawImage(imagem, 0, 0, tela.width, tela.height);
    for (const qualidade of [0.84, 0.72, 0.6, 0.46]) {
      const valor = tela.toDataURL("image/jpeg", qualidade);
      if (valor.length <= 220000) return valor;
    }
    throw Error();
  } finally {
    imagem.close();
  }
}

function Imagem({
  nome,
  valor,
  mudar,
}: {
  nome: string;
  valor?: string | null;
  mudar: (imagem: string | null) => void;
}) {
  const { t } = useI18n();
  const [ocupado, aguardar] = useState(false),
    [erro, avisar] = useState(false);
  return (
    <div className="site-linha">
      {valor && <img className="site-mini" src={valor} alt={nome} />}
      <label className="min-w-0 flex-1">
        <span className="site-linha">
          <ImagePlus size={18} aria-hidden />
          {nome}
        </span>
        <input
          type="file"
          disabled={ocupado}
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const arquivo = e.target.files?.[0];
            e.target.value = "";
            if (!arquivo) return;
            aguardar(true);
            avisar(false);
            try {
              mudar(await comprimir(arquivo));
            } catch {
              avisar(true);
            } finally {
              aguardar(false);
            }
          }}
        />
      </label>
      {valor && (
        <button type="button" onClick={() => mudar(null)}>
          <Trash2 size={16} aria-hidden />
          {t("brand.common.remove")}
        </button>
      )}
      {erro && <p role="alert">{t("site.fotoErro")}</p>}
    </div>
  );
}

type DadosLoja = {
  cadastro: Editor["cadastro"];
  alterado: boolean;
  campos: (abrirEquipe: () => void) => ReactNode;
  previaAgenda: ReactNode;
  link: ReactNode;
  fontes?: unknown;
  marcarSite: (alterado: boolean) => void;
};

export function AreaSite({
  loja,
  pessoa,
  equipe = false,
  antigo = null,
  linkOrigin,
  dadosLoja,
  aoAlterar,
  aoSalvar,
  fotoBloqueada = false,
}: {
  loja: string;
  pessoa?: string;
  equipe?: boolean;
  antigo?: ReactNode;
  linkOrigin?: string | null;
  dadosLoja?: DadosLoja;
  aoAlterar?: (alterado: boolean) => void;
  aoSalvar?: () => void;
  fotoBloqueada?: boolean;
}) {
  const demo = useDemo();
  const { t } = useI18n();
  const cache = useQueryClient();
  const [revisao, reler] = useState(0);
  const [estado, definir] = useState<{ chave: string; base: Editor | null; erro?: boolean }>();
  const [alvo, selecionar] = useState("");
  const [editandoPessoa, marcarPessoa] = useState(false);
  const chave = loja + "." + (pessoa ?? "") + "." + revisao;
  useEffect(() => {
    if (demo) return;
    const abortar = new AbortController();
    void (async () => {
      try {
        const { data, error } = await supabase
          .rpc("site_editor", { p_loja: loja, p_pessoa: pessoa })
          .abortSignal(abortar.signal);
        if (error && !["PGRST202", "42883"].includes(error.code)) throw error;
        const base = data as unknown as Editor | null;
        if (!abortar.signal.aborted)
          definir({
            chave,
            base: base?.loja === loja && (base.pessoa ?? undefined) === pessoa ? base : null,
          });
      } catch {
        if (!abortar.signal.aborted) definir({ chave, base: null, erro: true });
      }
    })();
    return () => abortar.abort();
  }, [chave, loja, pessoa, demo]);
  if (demo) return antigo;
  if (estado?.chave !== chave)
    return dadosLoja || pessoa ? (
      <LoadingState variant="cards" count={2} label={t("landingEditor.previewLoading")} />
    ) : null;
  if (estado.erro)
    return (
      <>
        <button type="button" className="action-button" onClick={() => reler((x) => x + 1)}>
          {t("visual.retry")}
        </button>
        {dadosLoja && antigo}
      </>
    );
  const base = estado.base;
  if (!base) return antigo;
  if (equipe) {
    if (!base.gestao || !base.opcoes?.length) return null;
    const pendentes = base.opcoes.filter((o) => o.estado === "pendente").length;
    return (
      <section className="site-equipe">
        <h3 className="flex flex-wrap items-center gap-2 font-bold">
          <Users size={18} aria-hidden />
          {t("site.paginas")}
          {pendentes > 0 && (
            <span className="text-sm">{t("site.pendentes", { n: pendentes })}</span>
          )}
        </h3>
        <label className="site-seletor">
          {t("site.profissional")}
          <select
            value={alvo}
            onChange={(e) => {
              if (editandoPessoa && !window.confirm(t("site.trocarPessoa"))) return;
              marcarPessoa(false);
              selecionar(e.target.value);
            }}
          >
            <option value="">{t("site.escolher")}</option>
            {base.opcoes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
                {o.estado === "pendente" ? " · " + t("site.pendente") : ""}
              </option>
            ))}
          </select>
        </label>
        {alvo && (
          <AreaSite
            key={alvo}
            loja={loja}
            pessoa={alvo}
            aoAlterar={marcarPessoa}
            aoSalvar={() => {
              marcarPessoa(false);
              aoSalvar?.();
              reler((x) => x + 1);
            }}
          />
        )}
      </section>
    );
  }
  if ((!pessoa && !base.configura) || !base.marca || !base.cadastro) return antigo;
  const link = linkOrigin && base.slug ? linkOrigin + "/" + encodeURIComponent(base.slug) : null;
  return (
    <>
      {link && (
        <CopyField
          label={t("myProfile.link")}
          value={link}
          href={link}
          openLabel={t("perfil.abrir")}
          shareTitle={base.perfil?.nome}
        />
      )}
      <Formulario
        key={chave}
        base={base}
        dadosLoja={dadosLoja}
        aoAlterar={dadosLoja?.marcarSite ?? aoAlterar}
        atualizar={() => {
          aoAlterar?.(false);
          dadosLoja?.marcarSite(false);
          reler((x) => x + 1);
        }}
        fotoBloqueada={fotoBloqueada}
        salvar={(novo) => {
          definir({ chave, base: novo });
          if (!pessoa && novo.loja === loja)
            cache.setQueryData(["modelo-entrada", loja], novo.modelo ?? "continua");
          void cache.invalidateQueries({ queryKey: ["site-cliente", loja] });
          aoSalvar?.();
        }}
      />
    </>
  );
}

function Formulario({
  base,
  dadosLoja,
  aoAlterar,
  atualizar,
  salvar,
  fotoBloqueada,
}: {
  base: Editor;
  dadosLoja?: DadosLoja;
  aoAlterar?: (alterado: boolean) => void;
  atualizar: () => void;
  salvar: (novo: Editor) => void;
  fotoBloqueada: boolean;
}) {
  const { t } = useI18n();
  const [d, mudar] = useState(() => dadosIniciais(base));
  const [nivel, nivelAtual] = useState<Nivel | "">(base.excecao ?? "");
  const [ocupado, aguardar] = useState(false),
    [resultado, avisar] = useState("");
  const pessoa = Boolean(base.pessoa);
  const revisao = pessoa && base.gestao && !base.proprio && base.estado === "pendente";
  const edita = !pessoa || (base.gestao && !base.proprio) || base.nivel !== "gestao";
  const envia = base.proprio && base.nivel === "aprovacao";
  const [etapa, mudarEtapa] = useState<"modelo" | "conteudo" | "dados">("modelo");
  const [ampliada, ampliar] = useState(false);
  const topo = useRef<HTMLDivElement>(null);
  const cadastro = dadosLoja?.cadastro ?? base.cadastro;
  const pagina = previa({ ...base, cadastro }, d);
  // Permissões e conteúdo usam gravações separadas. Uma não deve descartar a outra.
  const mudouPagina = JSON.stringify(d) !== JSON.stringify(dadosIniciais(base));
  const mudouNivel = nivel !== (base.excecao ?? "");
  const alterado = mudouPagina || mudouNivel;
  useEffect(() => {
    aoAlterar?.(alterado);
  }, [alterado, aoAlterar]);
  useEffect(() => {
    if (!alterado) return;
    const proteger = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = true;
    };
    window.addEventListener("beforeunload", proteger);
    return () => window.removeEventListener("beforeunload", proteger);
  }, [alterado]);
  function abrir(proxima: typeof etapa | "previa", equipe = false) {
    // A ficha básica e a publicação de site têm gravações e permissões independentes.
    if (
      proxima !== "previa" &&
      ((proxima === "dados" && alterado) || (proxima !== "dados" && dadosLoja?.alterado))
    ) {
      avisar(t("site.salvarAntes"));
      ampliar(false);
      return;
    }
    avisar("");
    ampliar(proxima === "previa");
    if (proxima !== "previa") mudarEtapa(proxima);
    requestAnimationFrame(() => {
      const el = equipe
        ? topo.current?.querySelector<HTMLElement>("[data-visibilidade]")
        : topo.current;
      el?.focus({ preventScroll: true });
      if (el && (equipe || el.getBoundingClientRect().top < 0))
        el.scrollIntoView({ block: equipe ? "center" : "start" });
    });
  }
  const extra = d.extras;
  const perfil = d.perfil;
  const { marca } = base;
  const cores = brandVariables(
    marca.primary_color,
    marca.accent_color,
    marca.font_family,
    marca.custom_font_url,
    marca.header_font_weight,
    marca.header_font_style,
    marca.corner_style,
  );
  function alterar(v: Partial<Dados>) {
    avisar("");
    mudar((atual) => ({ ...atual, ...v }));
  }
  function complemento(v: Partial<Extras>) {
    alterar({ extras: { ...extra, ...v } });
  }
  function alterarPerfil(v: Partial<NonNullable<Dados["perfil"]>>) {
    if (perfil) alterar({ perfil: { ...perfil, ...v } });
  }
  const tipoFoto = pessoa ? "portfolio" : "galeria";
  const fotos = extra[tipoFoto] ?? [];
  const perguntas = extra.perguntas ?? [];
  const salvarFotos = (lista: Foto[]) => complemento({ [tipoFoto]: lista });
  const niveis = {
    gestao: t("site.gestao"),
    autonomia: t("site.autonomia"),
    aprovacao: t("site.aprovacao"),
  };
  const listas = pessoa
    ? (["especialidades", "certificacoes"] as const)
    : (["diferenciais", "comodidades"] as const);
  const problema = !cadastro.enabled || !cadastro.show_staff;
  async function gravar(acao: string) {
    if (ocupado) return;
    aguardar(true);
    avisar("");
    try {
      const dados =
        acao === "nivel"
          ? { nivel: nivel || null }
          : ["aprovar", "recusar"].includes(acao)
            ? {}
            : d;
      const { data, error } = await supabase.rpc("site_salvar", {
        p_loja: base.loja,
        p_pessoa: base.pessoa ?? null,
        p_acao: acao,
        p_versao: base.versao,
        p_dados: dados as Json,
      });
      if (error || !data) {
        avisar(
          t(
            error?.code === "40001"
              ? "site.desatualizado"
              : error?.code === "42501"
                ? "site.restrito"
                : "site.erro",
          ),
        );
        return;
      }
      const novo = data as unknown as Editor;
      if (novo.loja !== base.loja || (novo.pessoa ?? null) !== (base.pessoa ?? null)) throw Error();
      salvar(novo);
      mudar(dadosIniciais(novo));
      nivelAtual(novo.excecao ?? "");
      avisar(t("site.salvo"));
    } catch {
      avisar(t("site.erro"));
    } finally {
      aguardar(false);
    }
  }
  function botao(acao: string, texto: string, principal = false) {
    return (
      <button
        type="button"
        disabled={ocupado || (acao === "nivel" ? !mudouNivel : mudouNivel)}
        className={principal ? "site-salvar" : ""}
        onClick={() => void gravar(acao)}
      >
        {principal && <Check size={16} aria-hidden />}
        {texto}
      </button>
    );
  }
  const capa = perfil?.capa || perfil?.foto || marca.hero_image_url;
  const previaAgendamento = (
    <section className="site-bloco">
      <strong>{t("site.agendar")}</strong>
      {pagina.agenda &&
        (pagina.formato !== "integrado" || !pagina.equipe.length || !!perfil) &&
        (perfil ? [{ nome: perfil.nome, servicos: base.servicos?.length }] : base.opcoes)?.map(
          (p, i) => (
            <span key={i}>
              {p.nome} · {t("shopLanding.servicesTitle")} ({p.servicos})
            </span>
          ),
        )}
    </section>
  );
  const preview =
    dadosLoja && (pagina.formato === "agenda" || !cadastro.enabled) ? (
      dadosLoja.previaAgenda
    ) : (
      <DevicePreview initialDevice="mobile">
        <div
          data-brand-preview=""
          data-tema-loja={cores["--brand-esquema"]}
          style={cores as CSSProperties}
          className={"site-previa brand-page vitrine-livre " + brandCornerClass(marca.corner_style)}
        >
          <BrandFontFace url={marca.custom_font_url} faces={dadosLoja?.fontes} />
          {pagina.formato === "agenda" && (
            <>
              {capa && <img className="site-capa" alt="" src={capa} />}
              <header>
                {marca.logo_url && <img alt="" src={marca.logo_url} />}
                <strong className="nome-da-barbearia">
                  {perfil?.nome || marca.display_name || marca.name}
                </strong>
              </header>
              <p>{perfil?.bio || cadastro.headline || marca.tagline}</p>
            </>
          )}
          {!cadastro.enabled ? (
            <p>{t("site.oculto")}</p>
          ) : (
            <>
              {pagina.formato !== "agenda" && (
                <div className="va" data-modelo={pagina.formato}>
                  <Apresentacao
                    pagina={pagina}
                    agenda={pagina.formato === "integrado" ? previaAgendamento : null}
                    cadastro={cadastro}
                    fixo={base.slug}
                    marca={marca}
                    assinatura={
                      <>
                        {marca.logo_url && (
                          <span className="va-logo">
                            <img alt="" src={marca.logo_url} />
                          </span>
                        )}
                        <span className="nome-da-barbearia">
                          {marca.display_name || marca.name}
                        </span>
                      </>
                    }
                    previa
                  />
                </div>
              )}
              {pagina.formato === "agenda" && previaAgendamento}
            </>
          )}
        </div>
      </DevicePreview>
    );
  const editor = (
    <div className="pagina-campos">
      {pessoa && <h3 className="font-bold">{t("site.pagina")}</h3>}
      {base.nivel && <strong>{niveis[base.nivel]}</strong>}
      {base.estado && (
        <p role="status">
          {t(
            base.estado === "pendente"
              ? "site.pendente"
              : base.estado === "recusado"
                ? "site.recusado"
                : "site.rascunho",
          )}
        </p>
      )}
      {pessoa && base.permissoes && !base.fixo && !base.proprio && (
        <details className="site-form site-bloco">
          <summary>{t("site.permissao")}</summary>
          <label>
            {t("site.permissao")}
            <select
              disabled={ocupado || mudouPagina}
              value={nivel}
              onChange={(e) => nivelAtual(e.target.value as Nivel | "")}
            >
              <option value="">{t("site.padrao")}</option>
              {(["autonomia", "aprovacao", "gestao"] as const).map((n) => (
                <option key={n} value={n}>
                  {niveis[n]}
                </option>
              ))}
            </select>
          </label>
          {base.estado && <p>{t("site.descarta")}</p>}
          {(mudouPagina || mudouNivel) && <p role="status">{t("site.salvarAntes")}</p>}
          {botao("nivel", t("site.gravarNivel"))}
        </details>
      )}
      {problema && <p role="status">{t("site.oculto")}</p>}
      {!pessoa &&
        base.opcoes
          ?.filter((o) => !o.servicos)
          .map((o) => (
            <p role="status" key={o.id}>
              {t("site.semServico", { nome: o.nome })}
            </p>
          ))}
      {pessoa && !base.servicos?.length && (
        <p role="status">{t("site.semServico", { nome: perfil?.nome ?? "" })}</p>
      )}
      {etapa === "modelo" ? (
        <fieldset
          className="pagina-definicoes"
          disabled={ocupado || !edita || revisao || mudouNivel}
        >
          <EscolhasPagina base={base} d={d} alterar={alterar} capa={capa} />
        </fieldset>
      ) : (
        <fieldset className="site-form" disabled={ocupado || !edita || revisao || mudouNivel}>
          {!pessoa && (
            <fieldset tabIndex={-1} className="site-bloco" data-visibilidade>
              <legend>{t("site.onde")}</legend>
              {(["equipeSite", "equipeAgenda"] as const).map((k) => (
                <label className="site-check" key={k}>
                  <input
                    type="checkbox"
                    checked={d[k]}
                    onChange={(e) => alterar({ [k]: e.target.checked })}
                  />
                  {t(k === "equipeSite" ? "site.site" : "site.agendaEquipe")}
                </label>
              ))}
              {!d.equipeAgenda && <p>{t("site.privada")}</p>}
            </fieldset>
          )}
          {perfil && (
            <>
              {(["nome", "bio", "instagram", "whatsapp"] as const).map((k) => (
                <label key={k}>
                  {t(
                    k === "nome"
                      ? "catalog.staff.name"
                      : k === "bio"
                        ? "catalog.staff.bio"
                        : k === "instagram"
                          ? "catalog.staff.instagram"
                          : "catalog.staff.whatsapp",
                  )}
                  <input
                    value={perfil[k] ?? ""}
                    maxLength={k === "nome" ? 100 : k === "bio" ? 600 : 32}
                    placeholder={k === "whatsapp" ? "+5511999990000" : undefined}
                    onChange={(e) =>
                      alterarPerfil({
                        [k]:
                          k === "instagram"
                            ? e.target.value.replace(/^@/, "").toLowerCase()
                            : k === "whatsapp"
                              ? e.target.value.replace(/[^0-9+]/g, "")
                              : e.target.value,
                      })
                    }
                  />
                </label>
              ))}
              {!fotoBloqueada && (
                <>
                  <Imagem
                    nome={t("perfil.foto")}
                    valor={perfil.foto}
                    mudar={(foto) => alterarPerfil({ foto })}
                  />
                  <Imagem
                    nome={t("perfil.capa")}
                    valor={perfil.capa}
                    mudar={(capa) => alterarPerfil({ capa })}
                  />
                </>
              )}
            </>
          )}
          <h3 className="font-bold">{t("site.complementos")}</h3>
          {pessoa && (
            <label>
              {t("site.experiencia")}
              <textarea
                maxLength={600}
                value={extra.experiencia ?? ""}
                onChange={(e) => complemento({ experiencia: e.target.value })}
              />
            </label>
          )}
          {listas.map((k) => (
            <label key={k}>
              {t(`site.${k}`)} · {t("site.linhas")}
              <textarea
                rows={3}
                value={extra[k]?.join("\n") ?? ""}
                onChange={(e) =>
                  complemento({ [k]: e.target.value ? e.target.value.split("\n") : [] })
                }
              />
            </label>
          ))}
          <strong>{t(pessoa ? "site.portfolio" : "site.galeria")}</strong>
          {fotos.map((foto, i) => {
            function editar(v: Partial<Foto>) {
              salvarFotos(fotos.map((f, j) => (i === j ? { ...f, ...v } : f)));
            }
            return (
              <div className="site-bloco" key={i}>
                <Imagem
                  nome={t("site.imagem")}
                  valor={foto.foto}
                  mudar={(src) =>
                    src
                      ? editar({ foto: src, autorizado: false })
                      : salvarFotos(fotos.filter((_, j) => j !== i))
                  }
                />
                <label>
                  {t("site.legenda")}
                  <input
                    value={foto.legenda}
                    maxLength={120}
                    onChange={(e) => editar({ legenda: e.target.value })}
                  />
                </label>
                {pessoa && (
                  <label>
                    {t("booking.service")}
                    <select
                      value={foto.servico ?? ""}
                      onChange={(e) => editar({ servico: e.target.value })}
                    >
                      <option value="">{t("site.escolher")}</option>
                      {base.servicos?.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="site-check">
                  <input
                    type="checkbox"
                    checked={foto.autorizado}
                    onChange={(e) => editar({ autorizado: e.target.checked })}
                  />
                  {t("site.direitos")}
                </label>
                {!foto.foto && (
                  <button
                    type="button"
                    onClick={() => salvarFotos(fotos.filter((_, j) => j !== i))}
                  >
                    {t("brand.common.remove")}
                  </button>
                )}
              </div>
            );
          })}
          {fotos.length < 6 && (
            <button
              type="button"
              onClick={() => salvarFotos([...fotos, { foto: "", legenda: "", autorizado: false }])}
            >
              <Plus size={16} aria-hidden />
              {t("site.imagem")}
            </button>
          )}
          {!pessoa && (
            <>
              {perguntas.map((pergunta, i) => (
                <div key={i} className="site-bloco">
                  {(["pergunta", "resposta"] as const).map((k) => (
                    <label key={k}>
                      {t(`site.${k}`)}
                      <textarea
                        value={pergunta[k]}
                        maxLength={k === "pergunta" ? 140 : 600}
                        onChange={(e) =>
                          complemento({
                            perguntas: perguntas.map((p, j) =>
                              j === i ? { ...p, [k]: e.target.value } : p,
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => complemento({ perguntas: perguntas.filter((_, j) => j !== i) })}
                  >
                    {t("brand.common.remove")}
                  </button>
                </div>
              ))}
              {perguntas.length < 12 && (
                <button
                  type="button"
                  onClick={() =>
                    complemento({ perguntas: [...perguntas, { pergunta: "", resposta: "" }] })
                  }
                >
                  <Plus size={16} aria-hidden />
                  {t("site.pergunta")}
                </button>
              )}
            </>
          )}
        </fieldset>
      )}
      <div className="site-linha pagina-gravar" data-mudancas={alterado || revisao}>
        {revisao ? (
          <>
            {botao("recusar", t("site.recusar"))}
            {botao("aprovar", t("site.aprovar"), true)}
          </>
        ) : (
          edita && (
            <>
              {pessoa && base.proprio && botao("rascunho", t("site.guardar"))}
              {botao(
                envia ? "enviar" : "publicar",
                t(envia ? "site.enviar" : "site.publicar"),
                true,
              )}
            </>
          )
        )}
        <button type="button" disabled={ocupado} onClick={atualizar}>
          {t("common.cancel")}
        </button>
      </div>
    </div>
  );
  const secoes = [
    { id: "modelo", nome: t("site.passoModelo"), icone: PanelsTopLeft },
    { id: "conteudo", nome: t("site.passoConteudo"), icone: PencilLine },
    ...(dadosLoja ? [{ id: "dados" as const, nome: t("site.passoDados"), icone: Store }] : []),
    { id: "previa", nome: t("site.passoPrevia"), icone: Eye },
  ] as const;
  return (
    <div className="pagina-editor" tabIndex={-1} ref={topo}>
      <nav className="pagina-etapas" aria-label={t("site.pagina")}>
        {secoes.map(({ id, nome, icone: Icone }) => (
          <button
            key={id}
            type="button"
            disabled={ocupado}
            aria-pressed={ampliada ? id === "previa" : etapa === id}
            onClick={() => abrir(id)}
          >
            <Icone size={17} aria-hidden />
            {nome}
          </button>
        ))}
      </nav>
      {resultado && (
        <p className="pagina-retorno" role="status">
          {resultado}
        </p>
      )}
      <div className="pagina-trabalho" data-previa={ampliada}>
        {!ampliada &&
          (etapa === "dados" && dadosLoja
            ? dadosLoja.campos(() => abrir("conteudo", true))
            : editor)}
        <aside className="pagina-resultado" aria-label={t("site.previa")}>
          <div className="site-linha justify-between">
            <strong className="inline-flex items-center gap-2">
              <Eye size={16} aria-hidden />
              {t("site.previa")}
            </strong>
            {ampliada && (
              <button type="button" className="action-button" onClick={() => abrir(etapa)}>
                <ArrowLeft size={16} aria-hidden />
                {t("site.voltarEdicao")}
              </button>
            )}
          </div>
          {dadosLoja?.link}
          {preview}
        </aside>
      </div>
    </div>
  );
}
