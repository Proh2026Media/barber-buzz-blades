import { CalendarDays, CalendarCheck, Eye, Lock, Users } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import {
  agendaLevels,
  type AgendaLevel,
  type AgendaConfig,
  type AgendaChoices,
} from "./agenda/access";

const labels = {
  private: ["agendaAccess.private", "agendaAccess.privateHint", Lock],
  availability: ["agendaAccess.availability", "agendaAccess.availabilityHint", CalendarDays],
  shared: ["agendaAccess.shared", "agendaAccess.sharedHint", Eye],
  manage: ["agendaAccess.manage", "agendaAccess.manageHint", CalendarCheck],
} as const satisfies Record<AgendaLevel, readonly [MessageKey, MessageKey, typeof Lock]>;

export function AgendaPermissions({
  name,
  staff,
  choices,
  inherited,
  minority,
  disabled,
  onChange,
}: {
  name: string;
  staff: AgendaConfig["staff"];
  choices: AgendaChoices;
  inherited: AgendaLevel;
  minority: boolean;
  disabled: boolean;
  onChange: (choices: AgendaChoices) => void;
}) {
  const { t } = useI18n();
  const fallback = choices.default ?? inherited;
  function levelControl(label: string, id?: string) {
    const value = id ? choices.levels[id] : choices.default;
    const current = value ?? (id ? fallback : inherited);
    const [, hint, Icon] = labels[current];
    return (
      <label key={id ?? "base"} className="flex min-w-0 flex-wrap items-center gap-2 py-3">
        <span className="flex min-w-0 flex-1 basis-44 items-start gap-2">
          <Icon className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
          <span className="min-w-0 break-words">
            <span className="block text-sm font-semibold">{label}</span>
            <span className="block text-xs text-muted-foreground">{t(hint)}</span>
          </span>
        </span>
        <select
          aria-label={label}
          className="w-full min-h-11 min-w-0 max-w-full grow basis-52 rounded-xl border border-input bg-background px-2 text-sm sm:max-w-64"
          value={value ?? ""}
          disabled={disabled}
          onChange={(event) => {
            const level = event.target.value as AgendaLevel | "";
            if (!id) {
              onChange({ ...choices, default: level || null });
              return;
            }
            const levels = { ...choices.levels };
            if (level) levels[id] = level;
            else delete levels[id];
            onChange({ ...choices, levels });
          }}
        >
          <option value="">
            {t(id ? "agendaAccess.default" : "access.inherit")} ·{" "}
            {t(labels[id ? fallback : inherited][0])}
          </option>
          {agendaLevels
            .filter((v) => v !== "manage" || !minority)
            .map((v) => (
              <option key={v} value={v}>
                {t(labels[v][0])}
              </option>
            ))}
        </select>
      </label>
    );
  }
  return (
    <fieldset className="min-w-0 rounded-2xl bg-background/70 px-3 pb-1 pt-3">
      <legend className="sr-only">{t("agendaAccess.title", { name })}</legend>
      <div className="flex items-start gap-2">
        <Users aria-hidden className="mt-0.5 size-5 shrink-0 text-gold" />
        <div className="min-w-0 break-words">
          <h4 className="font-bold">{t("agendaAccess.title", { name })}</h4>
          <p className="pt-1 text-xs text-muted-foreground">{t("agendaAccess.direction")}</p>
        </div>
      </div>
      <div className="mt-2 divide-y divide-border/60">
        {levelControl(t("agendaAccess.others"))}
        {staff.map((p) => levelControl(t("agendaAccess.of", { name: p.name }), p.id))}
      </div>
    </fieldset>
  );
}
