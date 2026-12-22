import catalogo from "./catalogo.json" with { type: "json" };

type Configuracao = { icon?: string | null; midia_secoes?: { agendamento?: unknown } | null };
export type Ilustracao = { nome: string; opcao?: string; loja: string };
const pasta = "https://aurset.app/email/icones/";
const fotos = new Set(Object.values(catalogo.modelos));
const icones = new Set(catalogo.icones);
const modelos = new Map(Object.entries(catalogo.modelos));
const servicos = "https://aurset.app/images/servicos-modelo/";
function escolha(valor: unknown) {
  return typeof valor === "string" ? valor.trim() || undefined : undefined;
}

export function preferencia(
  loja: string,
  servico: Configuracao & { name: string },
  pessoal?: Configuracao | null,
): Ilustracao {
  // Mesma ordem do agendamento do cliente, inclusive a escolha de ícone em lugar de foto.
  const opcao =
    escolha(pessoal?.midia_secoes?.agendamento) ??
    escolha(servico.midia_secoes?.agendamento) ??
    escolha(pessoal?.icon) ??
    escolha(servico.icon);
  return { loja, nome: servico.name, opcao };
}

// Não repassar imagens externas que possam rastrear o cliente. Só o bucket
// público de serviços da própria loja, sem parâmetros personalizados.
function upload(valor: string, loja: string) {
  try {
    const url = new URL(valor);
    if (
      ![
        "https://supabase-barbearia.proh.media",
        "https://supabasebeauty.contheiner.digital",
      ].includes(url.origin) ||
      url.username ||
      url.password
    )
      return;
    const prefixo = "/storage/v1/object/public/barbershop-services/" + loja + "/";
    if (
      !url.pathname.startsWith(prefixo) ||
      !/^[a-z0-9_-]+\.(?:webp|png|jpe?g)$/i.test(url.pathname.slice(prefixo.length))
    )
      return;
    return "https://supabase-barbearia.proh.media" + url.pathname;
  } catch {
    return;
  }
}

export function arteServico(linha: string, arte?: Ilustracao) {
  const confere = arte && (linha === arte.nome || linha.startsWith(arte.nome + " com "));
  const nome = confere ? arte.nome : linha.split(" com ")[0];
  const opcao = confere ? arte.opcao : undefined;
  const enviada = opcao && confere ? upload(opcao, arte.loja) : undefined;
  if (enviada) return { url: enviada, foto: true };
  const padrao = opcao?.match(/^\/images\/servicos-modelo\/([a-z-]+)\.webp$/)?.[1];
  if (padrao && fotos.has(padrao)) return { url: servicos + padrao + ".webp", foto: true };
  if (opcao && icones.has(opcao))
    return { url: pasta + "servico-" + opcao.replaceAll(":", "-") + ".png", foto: false };
  const normal = nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const modelo = modelos.get(normal);
  if (modelo && !opcao) return { url: servicos + modelo + ".webp", foto: true };
  return { url: pasta + "servico-Scissors.png", foto: false };
}

const sinais = new Map([
  ["booking.confirmed", "confirmado"],
  ["booking.cancelled", "cancelado"],
  ["booking.rescheduled", "remarcado"],
  ["booking.reminder", "lembrete"],
  ["team.invite", "equipe"],
  ["notice.reminder_next", "lembrete"],
  ["notice.confirm_today", "data"],
  ["notice.slot_open", "data"],
  ["data", "data"],
  ["hora", "hora"],
]);

export function icone(tipo: string, tamanho: number) {
  return `<img alt="" src="${pasta}${sinais.get(tipo) ?? "aviso"}.png" width="${tamanho}" height="${tamanho}" style="display:block;border:0">`;
}
