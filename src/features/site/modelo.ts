import type { LandingConfig, LandingShop, LandingHours } from "../marketing/shop-landing";
import type { PerfilPublico } from "../marketing/PerfilProfissional";

export const formatos = ["agenda", "site", "integrado"] as const;
export type Formato = (typeof formatos)[number];
export const modelosSite = ["continua", "scrooll", "editorial", "galeria"] as const;
export type ModeloSite = (typeof modelosSite)[number];
/** A entrada usa o modelo publicado, inclusive quando o atalho abre diretamente a agenda. */
export function modeloDaEntrada(dados: unknown, loja: string | null): ModeloSite | null {
  if (!loja || !dados || typeof dados !== "object" || !("loja" in dados) || dados.loja !== loja)
    return null;
  const modelo = "modelo" in dados ? dados.modelo : null;
  return modelosSite.find((item) => item === modelo) ?? "continua";
}

/** Só uma resposta antiga da mesma loja com agenda pública permite consultar o catálogo. */
export function escopoDaFonte(dados: unknown, loja: string | null) {
  if (!loja || !dados || typeof dados !== "object" || !("loja" in dados) || dados.loja !== loja)
    return "header";
  if ("font_scope" in dados) return dados.font_scope === "titles" ? "titles" : "header";
  return "agenda" in dados && dados.agenda === true ? undefined : "header";
}

export type Abertura = "agenda" | "link";
export type Nivel = "autonomia" | "aprovacao" | "gestao";
export type Foto = { foto: string; legenda: string; servico?: string; autorizado: boolean };
export type Extras = {
  galeria?: Foto[];
  diferenciais?: string[];
  comodidades?: string[];
  perguntas?: { pergunta: string; resposta: string }[];
  experiencia?: string;
  especialidades?: string[];
  certificacoes?: string[];
  portfolio?: Foto[];
};
export type Perfil = Omit<PerfilPublico["profissional"], "slug">;
export type Pessoa = Perfil & { slug: string; extras: Extras; servicos: PerfilPublico["servicos"] };
export type Oferta = Pessoa["servicos"][number] & { minutos_max?: number; centavos_max?: number };
export type Pagina = {
  font_scope?: "titles" | "header";
  modelo?: ModeloSite;
  abertura?: Abertura;
  catalogo?: Oferta[];
  loja: string;
  formato: Formato;
  agenda: boolean;
  equipe: Pessoa[];
  extras: Extras;
};
export type Dados = {
  modelo?: ModeloSite | null;
  abertura?: Abertura | null;
  perfil?: Perfil;
  atualizado?: string;
  formato: Formato | null;
  extras: Extras;
  equipeAgenda: boolean;
  equipeSite: boolean;
};
export type Editor = Dados & {
  catalogo?: Oferta[];
  loja: string;
  pessoa?: string;
  versao: number;
  padrao: Formato;
  modeloPadrao?: ModeloSite;
  aberturaPadrao?: Abertura;
  configura: boolean;
  gestao: boolean;
  proprio?: boolean;
  permissoes: boolean;
  nivel?: Nivel;
  excecao?: Nivel;
  fixo?: boolean;
  estado?: "rascunho" | "pendente" | "recusado";
  rascunho?: Dados;
  cadastro: LandingConfig;
  marca: LandingShop;
  horas: LandingHours[];
  equipe?: Pessoa[];
  servicos?: Pessoa["servicos"];
  slug?: string;
  complementos?: Extras;
  opcoes?: { id: string; nome: string; estado: Editor["estado"]; servicos: number }[];
};
export function formatoInicial(
  pagina: Pagina | null | undefined,
  loja: string,
  instalada: boolean,
): Formato {
  return (!instalada || pagina?.abertura === "link") &&
    pagina?.loja === loja &&
    formatos.includes(pagina.formato)
    ? pagina.formato
    : "agenda";
}
export type Destino = { barber?: string; service?: string };
export type EscolhaDaAgenda = {
  loja: string;
  profissional: string | null;
  servico?: string;
  opcoes: readonly { profissional: string; servico: string }[];
};

/** O catálogo da agenda decide quem atende. A vitrine só substitui o seletor se
 * puder oferecer todos os profissionais agendáveis da mesma unidade. */
export function equipeParaAgendar(pagina: Pagina, escolha: EscolhaDaAgenda | null, fixo?: string) {
  if (
    fixo ||
    pagina.formato !== "integrado" ||
    !pagina.agenda ||
    !escolha ||
    escolha.loja !== pagina.loja ||
    !escolha.opcoes.length
  )
    return null;
  const perfis = new Set(pagina.equipe.filter((p) => p.servicos.length).map((p) => p.slug));
  if (escolha.opcoes.some((o) => !perfis.has(o.profissional))) return null;
  const filtro = !escolha.profissional && escolha.servico;
  if (!filtro) return pagina.equipe;
  const aptos = new Set(
    escolha.opcoes.filter((o) => o.servico === filtro).map((o) => o.profissional),
  );
  return aptos.size ? pagina.equipe.filter((p) => aptos.has(p.slug)) : null;
}

export function linkAgenda(entrada: Destino = {}, fixo?: string) {
  const busca = new URLSearchParams({ tab: "agendar" });
  if (fixo || entrada.barber) busca.set("barber", fixo || entrada.barber!);
  if (entrada.service && (!fixo || !entrada.barber || entrada.barber === fixo))
    busca.set("service", entrada.service);
  return "/app?" + busca;
}
export function trabalhos(pessoa: Pessoa) {
  return (pessoa.extras.portfolio ?? []).flatMap((f) => {
    const servico = pessoa.servicos.find((s) => s.id === f.servico);
    return servico && f.foto ? [{ ...f, oferta: servico }] : [];
  });
}
export function dadosIniciais(base: Editor): Dados {
  const { perfil, atualizado, formato, extras, equipeAgenda, equipeSite } = base;
  return {
    perfil,
    atualizado,
    formato,
    extras,
    modelo: base.modelo ?? (base.pessoa ? null : "continua"),
    abertura: base.abertura ?? (base.pessoa ? null : "agenda"),
    ...base.rascunho,
    equipeAgenda,
    equipeSite,
  };
}
export function previa(base: Editor, d: Dados): Pagina {
  const perfil = d.perfil;
  const equipe = perfil
    ? [
        {
          ...perfil,
          slug: base.slug ?? "",
          extras: d.extras,
          servicos: base.cadastro.show_services ? (base.servicos ?? []) : [],
        },
      ]
    : (base.equipe ?? []);
  return {
    loja: base.loja,
    formato: d.formato ?? base.padrao,
    modelo: d.modelo ?? base.modeloPadrao ?? "continua",
    abertura: d.abertura ?? base.aberturaPadrao ?? "agenda",
    agenda:
      d.equipeAgenda &&
      base.cadastro.show_staff &&
      base.cadastro.show_services &&
      base.cadastro.show_today,
    catalogo:
      !perfil &&
      base.cadastro.enabled &&
      base.cadastro.show_services &&
      (!d.equipeSite || !base.cadastro.show_staff || !equipe.length)
        ? base.catalogo
        : undefined,
    equipe: base.cadastro.enabled && base.cadastro.show_staff && d.equipeSite ? equipe : [],
    extras: perfil ? (base.complementos ?? {}) : d.extras,
  };
}
export type Linha = {
  profissional: string;
  link?: string | null;
  ambiente: "pwa" | "web";
  formato: Formato;
  resultado_final: string;
  visitas: number;
  inicios: number;
  reservas: number;
  convertidas: number;
};
export function totais(linhas: Linha[]) {
  const somar = (k: "visitas" | "inicios" | "convertidas" | "reservas") =>
    linhas.reduce((n, l) => n + l[k], 0);
  const visitas = somar("visitas"),
    convertidas = somar("convertidas");
  return {
    visitas,
    inicios: somar("inicios"),
    convertidas,
    reservas: somar("reservas"),
    taxa: visitas ? convertidas / visitas : null,
  };
}

/** Mostra um exemplo por profissional antes do próximo trabalho da mesma pessoa.
 * A ordem não interfere na escolha do profissional pela agenda. */
export function vitrineDeTrabalhos(equipe: Pessoa[]) {
  const colecoes = equipe.map((pessoa) => trabalhos(pessoa).map((item) => ({ ...item, pessoa })));
  return Array.from({ length: Math.max(0, ...colecoes.map((itens) => itens.length)) }, (_, i) =>
    colecoes.flatMap((itens) => (itens[i] ? [itens[i]] : [])),
  ).flat();
}

/** A oferta do link individual é exata. A loja mostra a faixa dos valores em vigor. */
export function menuPublico(pagina: Pagina, fixo?: string): Oferta[] {
  if (!fixo && !pagina.equipe.length) return pagina.catalogo ?? [];
  const menu = new Map<string, Oferta>();
  for (const pessoa of pagina.equipe) {
    if (fixo && pessoa.slug !== fixo) continue;
    for (const atual of pessoa.servicos) {
      const servico = menu.get(atual.id);
      if (!servico) {
        menu.set(atual.id, { ...atual });
        continue;
      }
      servico.centavos_max = Math.max(servico.centavos_max ?? servico.centavos, atual.centavos);
      servico.centavos = Math.min(servico.centavos, atual.centavos);
      servico.minutos_max = Math.max(servico.minutos_max ?? servico.minutos, atual.minutos);
      servico.minutos = Math.min(servico.minutos, atual.minutos);
      if (servico.icone !== atual.icone) servico.icone = null;
      if (servico.descricao !== atual.descricao) servico.descricao = null;
    }
  }
  return [...menu.values()];
}

export function duracao(s: Oferta) {
  return (
    s.minutos + (s.minutos_max && s.minutos_max > s.minutos ? "–" + s.minutos_max : "") + " min"
  );
}

// Uma navegação externa pode mostrar a demonstração novamente. A atualização da aba
// e o histórico conservam a indicação compacta, inclusive com armazenamento bloqueado.
export function mostrarGesto(primeira: boolean, tipo: string, externa: boolean) {
  return tipo === "navigate" && (primeira || externa);
}
