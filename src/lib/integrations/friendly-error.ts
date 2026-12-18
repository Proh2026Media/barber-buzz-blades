import { t } from "../i18n/use-i18n.ts";
import type { MessageKey } from "../i18n/translate.ts";

/** Mensagens de integração (Google, WhatsApp) em linguagem cotidiana, no idioma escolhido. */

function rawText(raw: unknown): string {
  if (raw instanceof Error) return raw.message;
  if (typeof raw === "string") return raw;
  if (raw && typeof raw === "object" && "message" in raw) {
    return String((raw as { message: unknown }).message);
  }
  return "";
}

const PATTERNS: Array<{ test: RegExp; message: MessageKey }> = [
  { test: /GOOGLE_CALENDAR_IN_USE/, message: "gstaff.inUse" },
  { test: /GOOGLE_ACCOUNT_IN_USE/, message: "gstaff.accountInUse" },
  { test: /GOOGLE_READ_FAILED|GOOGLE_INCOMPLETE/, message: "gstaff.googleError" },
  { test: /CHANNEL_RESERVED/, message: "plat.wa.reserved" },
  {
    test: /CHANNEL_IDENTITY_UNCONFIRMED|CHANNEL_STATE_UNSAVED/,
    message: "errors.integration.unavailable",
  },
  { test: /WA_PERSONAL_NUMBER/, message: "waOrg.personalNumber" },
  // Antes de "sessão": o token do Google venceu ou foi revogado — reconectar o Google, não entrar no app de novo.
  {
    test: /invalid_grant|has been expired or revoked|Invalid Credentials|Conexão Google expirada/i,
    message: "errors.integration.googleReconnect",
  },
  {
    test: /session|expirad|expired|entre novamente|invalid session|missing authorization/i,
    message: "errors.integration.session",
  },
  {
    test: /entrypoint|InvalidWorkerCreation|BOOT_ERROR|edge function|fora do ar|indisponível no servidor/i,
    message: "errors.integration.unavailable",
  },
  {
    test: /Missing GOOGLE_OAUTH|oauth.*config|client.?id/i,
    message: "errors.integration.googleNotReady",
  },
  {
    test: /Escolha qual agenda|calendar_id|informe a agenda/i,
    message: "errors.integration.chooseCalendar",
  },
  // Erros do Google em inglês: o que a pessoa (ou o técnico) precisa fazer em cada caso.
  // Vêm antes de "agenda indisponível", que antes capturava qualquer "calendar … not".
  {
    test: /has not been used in project|accessNotConfigured|SERVICE_DISABLED|API.*is disabled/i,
    message: "errors.integration.googleApiDisabled",
  },
  {
    test: /insufficient authentication scopes|insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i,
    message: "errors.integration.googleScopeMissing",
  },
  {
    test: /não está disponível nesta conta Google/i,
    message: "errors.integration.calendarUnavailable",
  },
  {
    test: /qr|desconect|logout|instance/i,
    message: "errors.integration.whatsappDisconnected",
  },
  {
    test: /network|fetch failed|failed to fetch|timeout|502|503|504/i,
    message: "errors.network",
  },
];

/**
 * Qual mensagem amigável corresponde ao erro (ou `null`). Reconhece também um texto que já é a
 * mensagem amigável no idioma atual, para nunca traduzir duas vezes — o "Toque em Desconectar"
 * do Google casava com o padrão do WhatsApp e virava a mensagem errada.
 */
export function integrationErrorKind(raw: unknown): MessageKey | null {
  const text = rawText(raw).trim();
  if (!text) return null;
  for (const entry of PATTERNS) {
    if (t(entry.message) === text) return entry.message;
  }
  for (const entry of PATTERNS) {
    if (entry.test.test(text)) return entry.message;
  }
  return null;
}

export function friendlyIntegrationError(raw: unknown, fallback: string): string {
  const text = rawText(raw).trim();
  if (!text) return fallback;
  // Já traduzido antes (ex.: pelo callGoogle): devolve como está.
  if (PATTERNS.some((entry) => t(entry.message) === text)) return text;
  for (const entry of PATTERNS) {
    if (entry.test.test(text)) return t(entry.message);
  }
  if (/supabase|postgres|rpc|http\s*\d+|stack|trace|deno/i.test(text)) {
    return fallback;
  }
  return text.length > 140 ? fallback : text;
}

export function friendlyChannelLastError(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  return friendlyIntegrationError(raw, t("errors.integration.lastError"));
}
