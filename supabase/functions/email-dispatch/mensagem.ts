import { arteServico, icone, type Ilustracao } from "./ilustracao.ts";

export type Loja = {
  name: string;
  slug: string;
  custom_domain?: string | null;
  custom_domain_status?: string | null;
  display_name?: string | null;
  corner_style?: string | null;
  primary_color?: string | null;
};

export type Aviso = {
  template_key: string;
  subject: string;
  body: string;
  to_email: string;
};

function escapar(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cabecalho(s: string) {
  return s
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

function endereco(s: string) {
  // A fila contém um único destinatário, nunca uma lista ou cabeçalhos.
  if (!/^[^<>,;@\s\p{Cc}]+@[^<>,;@\s\p{Cc}]+\.[^<>,;@\s\p{Cc}]+$/u.test(s)) {
    throw new Error("Endereço inválido.");
  }
  return s;
}

function cor(s: string | null | undefined, padrao: string) {
  return s && /^#[0-9a-f]{6}$/i.test(s) ? s : padrao;
}

function contraste(fundo: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(fundo.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? "#000000" : "#ffffff";
}

const tipos: Record<string, [string, string]> = {
  "booking.confirmed": ["Horário confirmado", "Ver meu horário"],
  "booking.rescheduled": ["Horário remarcado", "Ver novo horário"],
  "booking.cancelled": ["Horário cancelado", "Ver meus horários"],
  "booking.reminder": ["Lembrete de horário", "Ver meu horário"],
  "notice.confirm_today": ["Confirmação de hoje", "Conferir horário"],
  "notice.reminder_next": ["Seu próximo horário", "Ver meu horário"],
  "notice.slot_open": ["Vaga disponível", "Ver horários"],
  "team.invite": ["Convite para a equipe", "Acessar a equipe"],
};

// Só destacar como ação um link HTTPS da própria loja. O texto do
// estabelecimento permanece legível mesmo com imagens e estilos bloqueados.
function urlDaLoja(texto: string, loja: Loja) {
  if (!/^https:\/\/[^\s<>"']+$/i.test(texto)) return false;
  try {
    const u = new URL(texto);
    const proprio = loja.custom_domain_status === "active" && loja.custom_domain?.toLowerCase();
    return (
      !u.username &&
      !u.password &&
      !u.port &&
      (u.hostname === loja.slug + ".aurset.app" || u.hostname === proprio)
    );
  } catch {
    return false;
  }
}

function conteudo(texto: string, loja: Loja, reserva: boolean, arte?: Ilustracao) {
  const linhas = texto.trim().replace(/\r\n?/g, "\n").split("\n");
  const ultima = linhas.at(-1)?.trim() || "";
  const link = urlDaLoja(ultima, loja) ? linhas.pop()!.trim() : null;
  if (link && linhas.at(-1)?.trim() === "Gerenciar reserva:") linhas.pop();
  let detalhe = "";
  // Datas já vêm no horário local da loja. Não reinterpretar em UTC.
  const corpo = linhas.join("\n").trim();
  const padrao =
    reserva &&
    /^Olá ([^\n]+),\n\n(?:Seu horário (?:está confirmado|foi remarcado|foi cancelado)|Lembrete do seu horário)\.\n(.+?)(?: — |\n(?:Novo horário: )?)(\d{2}\/\d{2}\/\d{4}) às (\d{2}h\d{2})$/.exec(
      corpo,
    );
  if (padrao) {
    const [, cliente, servico, data, hora] = padrao;
    const imagem = arteServico(servico, arte);
    const tamanho = imagem.foto ? 78 : 36;
    const cantos = loja.corner_style === "square" ? 0 : loja.corner_style === "round" ? 24 : 10;
    const trecho = arte && servico.startsWith(arte.nome + " com ") ? arte.nome : "";
    const descricao = trecho
      ? `<strong>${escapar(trecho)}</strong><br><span style="font-size:15px;font-weight:normal;color:#45524d">${escapar(servico.slice(trecho.length + 1))}</span>`
      : escapar(servico);
    detalhe = `<p style="margin:0 0 20px">Olá, ${escapar(cliente)}!</p>
    <table width="100%" role="presentation" cellspacing="0" cellpadding="0"><tr>
      <td width="78" height="78" valign="middle" align="center" style="background:#eff2ef;border-radius:${cantos}px">
        <img src="${escapar(imagem.url)}" alt="" width="${tamanho}" height="${tamanho}" style="display:block;border:0;border-radius:${imagem.foto ? cantos : 0}px">
      </td>
      <td valign="middle" style="padding-left:16px;color:#152522;font-size:18px;font-weight:bold;line-height:1.4;overflow-wrap:anywhere">${descricao}</td>
    </tr></table>
    <table width="100%" role="presentation" cellspacing="0" cellpadding="0" style="margin-top:20px;border-top:1px solid #dce3df;border-bottom:1px solid #dce3df">
     <tr>
      <td width="26" style="padding:16px 0">${icone("data", 19)}</td>
      <td style="padding:16px 5px 16px 0;color:#152522;font-size:16px;line-height:1.4;font-weight:bold">${data}</td>
      <td width="26" style="padding:16px 0">${icone("hora", 19)}</td>
      <td width="54" style="padding:16px 0;color:#152522;font-size:16px;line-height:1.4;font-weight:bold">${hora}</td>
     </tr>
    </table>`;
  } else {
    detalhe = corpo
      .split(/\n{2,}/)
      .map((bloco) => {
        const seguro = bloco
          .split(/(https:\/\/[^\s<>"']+)/gi)
          .map((parte, i) => {
            const valor = escapar(parte);
            return i % 2 && urlDaLoja(parte, loja)
              ? `<a style="color:#205d51;word-break:break-all" href="${valor}">${valor}</a>`
              : valor.replaceAll("\n", "<br>");
          })
          .join("");
        return `<p style="margin:0 0 14px">${seguro}</p>`;
      })
      .join("");
  }
  return { link, detalhe };
}

export function montarEmail(
  aviso: Aviso,
  loja: Loja,
  remetente: string,
  abertura?: { origem: string; token: string },
  arte?: Ilustracao,
) {
  const nome = cabecalho(loja.display_name?.trim() || loja.name)
    .replace(/[<>"\\,;:]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const subject = cabecalho(aviso.subject);
  if (!nome || !subject || !aviso.body.trim() || !/^[a-z0-9-]+$/.test(loja.slug))
    throw new Error("Dados incompletos para envio.");
  const teste = aviso.template_key === "test.booking.confirmed";
  const tipo = teste ? "booking.confirmed" : aviso.template_key;
  const [titulo, acao] = Object.hasOwn(tipos, tipo) ? tipos[tipo] : [subject, "Abrir na loja"];
  const { link, detalhe } = conteudo(aviso.body, loja, tipo.startsWith("booking."), arte);
  const fundo = cor(loja.primary_color, "#142522"),
    tinta = contraste(fundo);
  const [raio, botao] =
    loja.corner_style === "square" ? [0, 0] : loja.corner_style === "round" ? [26, 32] : [14, 9];
  const logo = `https://aurset.app/identidade/icone?dominio=${loja.slug}.aurset.app&amp;tamanho=180`;
  const avisoTeste = "Este e-mail é um teste. Nenhum horário foi reservado.";
  const temRecibo = abertura && !teste && tipo.startsWith("booking.") && abertura.token;
  const nota =
    "Ao carregar imagens, seu aplicativo de e-mail pode registrar um sinal de abertura para a barbearia.";
  const recibo = temRecibo
    ? `<p style="margin:12px 0 0">${nota}</p><img alt="" width="1" height="1" src="${escapar(abertura.origem)}/avisos/abertura/email?t=${encodeURIComponent(abertura.token)}">`
    : "";
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(subject)}</title></head>
<body style="margin:0;background:#f2f4f1;font-family:Arial,Helvetica,sans-serif;color:#142522">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${teste ? avisoTeste : escapar(titulo + " · " + nome)}</div>
<table width="100%" role="presentation" cellspacing="0" cellpadding="0" style="background:#f2f4f1"><tr><td align="center" style="padding:24px 12px">
<table width="100%" role="presentation" cellspacing="0" cellpadding="0" style="max-width:520px;table-layout:fixed;text-align:left">
<tr><td style="background:#ffffff;padding:24px;border-radius:${raio}px;overflow-wrap:anywhere;word-break:break-word">
<table width="100%" role="presentation" cellspacing="0" cellpadding="0"><tr>
<td width="56" valign="middle"><img src="${logo}" alt="" width="44" height="44" style="display:block;border-radius:${Math.min(raio, 12)}px"></td>
<td valign="middle" style="color:#192c28;font-size:18px;line-height:1.3;font-weight:bold;word-break:break-word">${escapar(nome)}</td>
<td width="34" align="right" valign="middle">${icone(tipo, 28)}</td>
</tr></table>
${teste ? `<p style="background:#fff3cd;color:#5b400a;padding:12px;border-radius:${raio}px;font-size:14px;line-height:1.45">${avisoTeste}</p>` : ""}
<h1 style="margin:23px 0 12px;color:#142522;font-size:26px;line-height:1.2;letter-spacing:-0.6px">${escapar(titulo)}</h1>
<div style="font-size:16px;color:#334440;line-height:1.55">${detalhe}</div>
${link ? `<p style="margin:22px 0 0"><a href="${escapar(link)}" style="display:block;background:${fundo};border-radius:${botao}px;color:${tinta};font-size:16px;text-decoration:none;text-align:center;font-weight:bold;line-height:1.4;padding:15px 10px">${teste ? "Ver meus horários" : acao}</a></p>` : ""}
</td></tr><tr><td style="text-align:center;padding:17px 14px 0;color:#495753;font-size:13px;line-height:1.5;overflow-wrap:anywhere">
${escapar(nome)} · Aurset${recibo}</td></tr></table></td></tr></table></body></html>`;
  return {
    from: `${nome} <${endereco(remetente)}>`,
    to: endereco(aviso.to_email),
    subject,
    html,
    content: (teste ? avisoTeste + "\n\n" : "") + aviso.body,
  };
}
