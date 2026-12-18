import type { Json } from "@/integrations/supabase/types";

export type LandingConfig = {
  enabled: boolean;
  headline: string;
  about: string;
  address: string;
  instagram: string;
  whatsapp: string;
  show_staff: boolean;
  show_services: boolean;
  show_today: boolean;
  show_hours: boolean;
};

export const DEFAULT_LANDING: LandingConfig = {
  enabled: true,
  headline: "",
  about: "",
  address: "",
  instagram: "",
  whatsapp: "",
  show_staff: true,
  show_services: true,
  show_today: true,
  show_hours: true,
};

export const LANDING_LIMITS = { headline: 80, about: 600, address: 160 } as const;

export type LandingShop = {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  display_name: string | null;
  tagline: string | null;
  logo_url: string | null;
  logo_background_color: string | null;
  font_family: string | null;
  custom_font_url: string | null;
  header_font_weight: number | null;
  header_font_style: string | null;
  corner_style: string | null;
  primary_color: string | null;
  accent_color: string | null;
  hero_image_url: string | null;
};

export type LandingStaff = {
  name: string;
  bio: string;
  avatar_url: string | null;
  booking_slug: string | null;
  free_today: string[];
  /** Falso quando o profissional não faz nenhum serviço agendável: sem horários na página. */
  offers_services: boolean;
  /** Duração do serviço mais curto dele; os horários livres valem para esse serviço. */
  min_duration_minutes: number | null;
};

export type LandingService = {
  id?: string;
  name: string;
  description: string;
  duration_minutes: number;
  price_cents: number;
  /** Nome do ícone do catálogo ou endereço da foto do serviço. */
  icon: string | null;
};

export type LandingHours = {
  weekday: number;
  is_open: boolean;
  opens_at: string;
  closes_at: string;
};

export type LandingData = {
  shop: LandingShop;
  landing: LandingConfig;
  hours: LandingHours[];
  today: {
    date: string;
    weekday: number;
    is_open: boolean;
    opens_at: string | null;
    closes_at: string | null;
  };
  staff: LandingStaff[];
  services: LandingService[];
};

type Row = Record<string, unknown>;

const str = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);
const strOrNull = (value: unknown) => (typeof value === "string" && value ? value : null);
const num = (value: unknown, fallback = 0) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;
const rows = (value: unknown): Row[] =>
  Array.isArray(value)
    ? value.filter((item): item is Row => !!item && typeof item === "object")
    : [];

export function parseLandingConfig(raw: unknown): LandingConfig {
  const data = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Row) : {};
  const bool = (key: keyof LandingConfig) =>
    typeof data[key] === "boolean" ? (data[key] as boolean) : (DEFAULT_LANDING[key] as boolean);
  return {
    enabled: bool("enabled"),
    headline: str(data.headline),
    about: str(data.about),
    address: str(data.address),
    instagram: str(data.instagram),
    whatsapp: str(data.whatsapp),
    show_staff: bool("show_staff"),
    show_services: bool("show_services"),
    show_today: bool("show_today"),
    show_hours: bool("show_hours"),
  };
}

export function parseLandingData(raw: Json | null | undefined): LandingData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as Row;
  const shop = (data.shop ?? null) as Row | null;
  if (!shop || typeof shop.id !== "string") return null;
  const today = (data.today ?? {}) as Row;
  return {
    shop: {
      id: shop.id,
      name: str(shop.name),
      slug: str(shop.slug),
      timezone: str(shop.timezone, "America/Sao_Paulo"),
      display_name: strOrNull(shop.display_name),
      tagline: strOrNull(shop.tagline),
      logo_url: strOrNull(shop.logo_url),
      logo_background_color: strOrNull(shop.logo_background_color),
      font_family: strOrNull(shop.font_family),
      custom_font_url: strOrNull(shop.custom_font_url),
      header_font_weight:
        typeof shop.header_font_weight === "number" ? shop.header_font_weight : null,
      header_font_style: strOrNull(shop.header_font_style),
      corner_style: strOrNull(shop.corner_style),
      primary_color: strOrNull(shop.primary_color),
      accent_color: strOrNull(shop.accent_color),
      hero_image_url: strOrNull(shop.hero_image_url),
    },
    landing: parseLandingConfig(data.landing),
    hours: rows(data.hours).map((row) => ({
      weekday: num(row.weekday),
      is_open: row.is_open === true,
      opens_at: str(row.opens_at),
      closes_at: str(row.closes_at),
    })),
    today: {
      date: str(today.date),
      weekday: num(today.weekday),
      is_open: today.is_open === true,
      opens_at: strOrNull(today.opens_at),
      closes_at: strOrNull(today.closes_at),
    },
    staff: rows(data.staff).map((row) => ({
      name: str(row.name),
      bio: str(row.bio),
      avatar_url: strOrNull(row.avatar_url),
      booking_slug: strOrNull(row.booking_slug),
      free_today: Array.isArray(row.free_today)
        ? row.free_today.filter((item): item is string => typeof item === "string")
        : [],
      offers_services: row.offers_services !== false,
      min_duration_minutes:
        typeof row.min_duration_minutes === "number" && row.min_duration_minutes > 0
          ? row.min_duration_minutes
          : null,
    })),
    services: rows(data.services).map((row) => ({
      ...(typeof row.id === "string" ? { id: row.id } : {}),
      name: str(row.name),
      description: str(row.description),
      duration_minutes: num(row.duration_minutes),
      price_cents: num(row.price_cents),
      icon: strOrNull(row.icon),
    })),
  };
}

/** Dá ao cartão um ID somente quando ele corresponde a um serviço publicado da própria loja. */
export function servicosAgendaveisDaVitrine(
  lojaId: string,
  servicos: LandingService[],
  catalogo:
    | {
        marca: { id: string };
        opcoes: { servico: string; nome: string; descricao: string | null }[];
      }
    | null
    | undefined,
) {
  if (catalogo?.marca.id !== lojaId) return new Map<LandingService, string>();

  const chave = (nome: string, descricao: string | null) =>
    JSON.stringify([nome.trim(), (descricao ?? "").trim()]);
  const ocorrencias = new Map<string, number>();
  for (const servico of servicos) {
    const grupo = chave(servico.name, servico.description);
    ocorrencias.set(grupo, (ocorrencias.get(grupo) ?? 0) + 1);
  }

  const idsPublicados = new Set<string>();
  const porDescricao = new Map<string, Set<string>>();
  for (const opcao of catalogo.opcoes) {
    idsPublicados.add(opcao.servico);
    const grupo = chave(opcao.nome, opcao.descricao);
    const ids = porDescricao.get(grupo) ?? new Set<string>();
    ids.add(opcao.servico);
    porDescricao.set(grupo, ids);
  }

  const resultado = new Map<LandingService, string>();
  for (const servico of servicos) {
    const grupo = chave(servico.name, servico.description);
    const ids = porDescricao.get(grupo);
    // A vitrine antiga não trazia o ID. Dois cartões iguais seguem como informativos.
    const id =
      servico.id ??
      (ocorrencias.get(grupo) === 1 && ids?.size === 1 ? ids.values().next().value : undefined);
    if (id && idsPublicados.has(id)) resultado.set(servico, id);
  }
  return resultado;
}

/** Só descreve vínculos publicados da própria loja. O catálogo já vem ordenado por nome. */
export function resumirServicosDaEquipe(
  loja: string,
  catalogo:
    | { marca: { id: string }; opcoes: { profissional: string; nome: string }[] }
    | null
    | undefined,
  idioma: string,
  limite = 6,
): Map<string, string> {
  const resumos = new Map<string, string>();
  if (catalogo?.marca.id !== loja) return resumos;
  const nomes = new Map<string, Set<string>>();
  for (const { profissional, nome } of catalogo.opcoes) {
    const servico = nome.trim();
    if (!profissional || !servico) continue;
    const lista = nomes.get(profissional) ?? new Set<string>();
    lista.add(servico);
    nomes.set(profissional, lista);
  }
  const formato = new Intl.ListFormat(idioma, { type: "conjunction" });
  for (const [profissional, lista] of nomes) {
    resumos.set(profissional, formato.format([...lista].slice(0, limite)));
  }
  return resumos;
}

export type LandingProblem = "instagram" | "whatsapp" | "length";

/** Mesmas regras do banco (landing_config_valid), para avisar antes de salvar. */
export function validateLandingConfig(config: LandingConfig): LandingProblem | null {
  if (
    config.headline.length > LANDING_LIMITS.headline ||
    config.about.length > LANDING_LIMITS.about ||
    config.address.length > LANDING_LIMITS.address
  )
    return "length";
  if (config.instagram && !/^@?[A-Za-z0-9._]{1,30}$/.test(config.instagram)) return "instagram";
  if (config.whatsapp && !/^\+?[0-9 ()-]{8,20}$/.test(config.whatsapp)) return "whatsapp";
  return null;
}

/** Limpa espaços antes de salvar; o banco recusa qualquer chave fora desta lista. */
export function cleanLandingConfig(config: LandingConfig): LandingConfig {
  return {
    ...config,
    headline: config.headline.trim(),
    about: config.about.trim(),
    address: config.address.trim(),
    instagram: config.instagram.trim(),
    whatsapp: config.whatsapp.trim(),
  };
}

export type OpenState =
  | { kind: "open"; until: string }
  | { kind: "later"; opens: string }
  | { kind: "closed" };

/** Situação de agora no fuso da loja, a partir do expediente de hoje. */
export function openStateAt(today: LandingData["today"], nowHHMM: string): OpenState {
  if (!today.is_open || !today.opens_at || !today.closes_at) return { kind: "closed" };
  if (nowHHMM < today.opens_at) return { kind: "later", opens: today.opens_at };
  if (nowHHMM < today.closes_at) return { kind: "open", until: today.closes_at };
  return { kind: "closed" };
}

export type NextOpening = { inDays: number; weekday: number; opens: string };

/**
 * Próxima abertura depois de hoje (amanhã = `inDays: 1`), pela tabela da semana. Serve para o
 * selo "Fechado agora · abre amanhã às 09:00". Sem nenhum dia aberto, devolve `null`.
 */
export function nextOpeningAfterToday(
  hours: LandingHours[],
  todayWeekday: number,
): NextOpening | null {
  for (let inDays = 1; inDays <= 7; inDays += 1) {
    const weekday = (todayWeekday + inDays) % 7;
    const row = hours.find((item) => item.weekday === weekday);
    if (row?.is_open && row.opens_at && row.closes_at) {
      return { inDays, weekday, opens: row.opens_at };
    }
  }
  return null;
}

/** O expediente de hoje já terminou (houve atendimento, mas acabou). */
export function endedToday(today: LandingData["today"], nowHHMM: string) {
  return !!(today.is_open && today.closes_at && nowHHMM >= today.closes_at);
}

export type HoursGroup = {
  /** Dias com o mesmo horário, em ordem de segunda a domingo. */
  days: number[];
  is_open: boolean;
  opens_at: string;
  closes_at: string;
};

/** Semana começando na segunda, como a pessoa lê. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** Expedientes primeiro. Em cada conjunto, vale o primeiro dia da linha. */
function sortWeekHours(groups: HoursGroup[]): HoursGroup[] {
  return groups.sort(
    (a, b) =>
      Number(b.is_open) - Number(a.is_open) ||
      WEEK_ORDER.findIndex((day) => day === a.days[0]) -
        WEEK_ORDER.findIndex((day) => day === b.days[0]),
  );
}

/** Junta horários idênticos, mesmo quando os dias não são consecutivos. */
export function groupHours(hours: LandingHours[]): HoursGroup[] {
  const groups: HoursGroup[] = [];
  for (const weekday of WEEK_ORDER) {
    const row = hours.find((item) => item.weekday === weekday);
    const is_open = !!row?.is_open;
    const opens_at = is_open ? (row?.opens_at ?? "") : "";
    const closes_at = is_open ? (row?.closes_at ?? "") : "";
    const same = groups.find(
      (group) =>
        group.is_open === is_open && group.opens_at === opens_at && group.closes_at === closes_at,
    );
    if (same) {
      same.days.push(weekday);
    } else {
      groups.push({ days: [weekday], is_open, opens_at, closes_at });
    }
  }
  return sortWeekHours(groups);
}

/** Um fechamento excepcional ganha uma linha própria. O restante conserva o horário em comum. */
export function splitClosedToday(
  groups: HoursGroup[],
  todayWeekday: number,
  todayOpen: boolean,
): HoursGroup[] {
  if (todayOpen) return groups;
  const regular = groups.find((group) => group.is_open && group.days.includes(todayWeekday));
  if (!regular) return groups;

  const restantes = regular.days.filter((day) => day !== todayWeekday);
  const corrigidos = groups.flatMap((group) =>
    group !== regular ? [group] : restantes.length ? [{ ...group, days: restantes }] : [],
  );
  corrigidos.push({ days: [todayWeekday], is_open: false, opens_at: "", closes_at: "" });
  return sortWeekHours(corrigidos);
}

/** Forma intervalos somente entre dias que realmente estão no grupo. */
export function weekDayRanges(days: number[]): [number, number][] {
  const ranges: [number, number][] = [];
  for (const [index, day] of WEEK_ORDER.entries()) {
    if (!days.includes(day)) continue;
    const last = ranges[ranges.length - 1];
    if (last && last[1] === WEEK_ORDER[index - 1]) {
      last[1] = day;
    } else {
      ranges.push([day, day]);
    }
  }
  return ranges;
}

/**
 * Ordem dos cartões da equipe: quem tem horário hoje primeiro (pelo mais cedo), depois quem
 * está sem vaga e, por último, quem não tem agenda online. Mantém a ordem da loja no empate.
 */
export function sortStaffByAvailability(staff: LandingStaff[]): LandingStaff[] {
  const rank = (member: LandingStaff) =>
    !member.offers_services ? 2 : member.free_today.length > 0 ? 0 : 1;
  return staff
    .map((member, index) => ({ member, index }))
    .sort((a, b) => {
      const byRank = rank(a.member) - rank(b.member);
      if (byRank) return byRank;
      if (rank(a.member) === 0) {
        const byTime = (a.member.free_today[0] ?? "").localeCompare(b.member.free_today[0] ?? "");
        if (byTime) return byTime;
      }
      return a.index - b.index;
    })
    .map(({ member }) => member);
}

/** O cadastro do profissional é independente do telefone da conta e do endereço da loja. */
export function instagramPublico(valor: string) {
  const texto = valor.trim();
  const link = texto.match(
    /^https?:\/\/(?:www\.)?instagram\.com\/([a-z0-9._]{1,30})\/?(?:[?#].*)?$/i,
  );
  const usuario = link ? link[1] : texto.replace(/^@/, "");
  if (!/^[a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?$/i.test(usuario) || usuario.includes(".."))
    return null;
  return usuario.toLowerCase();
}

export function whatsappPublico(valor: string) {
  const texto = valor.trim();
  if (!/^\+?[\d ()-]+$/.test(texto)) return null;
  let digitos = texto.replace(/\D/g, "");
  if (!texto.startsWith("+") && digitos.length <= 11) {
    if (!/^[1-9]\d{9,10}$/.test(digitos)) return null;
    digitos = "55" + digitos;
  }
  if (!/^[1-9]\d{7,14}$/.test(digitos)) return null;
  if (digitos.startsWith("55") && !/^55[1-9]\d{9,10}$/.test(digitos)) return null;
  return "+" + digitos;
}

export function instagramUrl(handle: string) {
  const clean = handle.trim().replace(/^@/, "");
  return clean ? `https://instagram.com/${encodeURIComponent(clean)}` : null;
}

export function whatsappUrl(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  if (!phone.trim().startsWith("+") && digits.length <= 11) digits = `55${digits}`;
  return `https://wa.me/${digits}`;
}

type ContatoDoPerfil = {
  loja: { id: string };
  profissional: { slug: string; nome: string; instagram?: string | null; whatsapp?: string | null };
};

/** O contato acompanha a escolha explícita no domínio atual. Um retorno antigo nunca
 * substitui o contato do profissional selecionado depois, mesmo entre lojas homônimas. */
export function contatosDaVitrine(
  { shop, landing }: Pick<LandingData, "shop" | "landing">,
  slug: string | null,
  perfil?: ContatoDoPerfil | null,
) {
  const instagram: { nome: string; usuario: string; href: string }[] = [];
  const whatsapp: { nome: string; href: string }[] = [];
  if (!landing.enabled) return { instagram, whatsapp };
  function adicionar(nome: string, rede: string, telefone: string) {
    const usuario = instagramPublico(rede);
    const href = usuario && instagramUrl(usuario);
    if (href && !instagram.some((item) => item.href === href)) {
      instagram.push({ nome, usuario, href });
    }
    const link = whatsappUrl(telefone);
    if (link && !whatsapp.some((item) => item.href === link)) {
      whatsapp.push({ nome, href: link });
    }
  }
  if (
    landing.show_staff &&
    slug &&
    perfil?.loja.id === shop.id &&
    perfil.profissional.slug === slug
  ) {
    const pessoa = perfil.profissional;
    adicionar(pessoa.nome, pessoa.instagram ?? "", whatsappPublico(pessoa.whatsapp ?? "") ?? "");
  }
  adicionar(shop.display_name || shop.name, landing.instagram, landing.whatsapp);
  return { instagram, whatsapp };
}

export function mapsUrl(address: string) {
  const clean = address.trim();
  return clean
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clean)}`
    : null;
}

/** Mostra um "HH:MM" da loja no formato de hora do idioma (ex.: 02:30 PM em en-US). */
export function formatClock(value: string | null | undefined, locale: string) {
  if (!value) return value ?? "";
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return value;
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(2024, 0, 1, Number(match[1]), Number(match[2]))));
  } catch {
    return value;
  }
}
