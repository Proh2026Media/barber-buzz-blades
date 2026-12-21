import { useEffect, useState } from "react";
import { Bell, Lock, RotateCcw, UserCog } from "lucide-react";
import {
  Hint,
  LoadingState,
  SectionHeader,
  UnsavedBar,
  type ActionState,
} from "@/components/visual";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { TeamMember } from "./team-model";
import { isOwnerRole, roleMeta } from "./roles-model";
import { AgendaPermissions } from "./AgendaPermissions";
import {
  agendaChanges,
  inheritedLevel,
  type AgendaChoices,
  type AgendaConfig,
} from "./agenda/access";
import { PERMISSION } from "./permission-meta";

type Choices = Record<string, boolean>;
type Access = {
  member_id: string;
  role: string;
  minority: boolean;
  defaults: Choices;
  overrides: Choices;
  agenda?: AgendaConfig;
  revision: string | null;
};
const names: Record<string, MessageKey> = {
  receive_admin_notices: "access.notify",
  manage_team: "access.team",
  manage_services: "access.services",
  manage_own_services: "eq.mine.ownServices",
};

export function IndividualPermissions({
  shopId,
  members,
  userId,
}: {
  shopId: string;
  members: TeamMember[];
  userId?: string;
}) {
  const demo = useDemo();
  const { t } = useI18n();
  const people = members.filter((person) => person.active && person.user_id !== userId);
  const [selected, setSelected] = useState("");
  const person = people.find((person) => person.id === selected);
  const [dirty, setDirty] = useState(false);
  if (demo) return null;
  return (
    <section
      className="space-y-3 border-t border-border/60 pt-4"
      aria-labelledby="individual-title"
    >
      <SectionHeader
        id="individual-title"
        as="h3"
        icon={UserCog}
        title={t("access.title")}
        description={t("access.hint")}
      />
      {people.length === 0 ? (
        <Hint icon={Lock} tone="muted">
          {t("access.empty")}
        </Hint>
      ) : (
        <select
          aria-label={t("access.choose")}
          title={person ? person.display_name + " · " + t(roleMeta(person.role).label) : undefined}
          disabled={dirty && !!person}
          value={person?.id ?? ""}
          className="min-h-11 w-full min-w-0 max-w-full truncate rounded-xl border border-input bg-background px-3 text-sm font-semibold"
          onChange={(event) => {
            setDirty(false);
            setSelected(event.target.value);
          }}
        >
          <option value="">{t("access.choose")}</option>
          {people.map((p) => (
            <option value={p.id} key={p.id}>
              {p.display_name} · {t(roleMeta(p.role).label)}
            </option>
          ))}
        </select>
      )}
      {person && (
        <MemberEditor
          shopId={shopId}
          person={person}
          key={[shopId, person.id, person.role, person.ownership_percent].join("/")}
          onDirty={setDirty}
        />
      )}
    </section>
  );
}

function MemberEditor({
  shopId,
  person,
  onDirty,
}: {
  shopId: string;
  person: TeamMember;
  onDirty: (dirty: boolean) => void;
}) {
  const demo = useDemo();
  const { t } = useI18n();
  const [data, setData] = useState<Access | null>(null);
  const [choices, setChoices] = useState<Choices>({});
  const [error, setError] = useState<MessageKey | null>(null);
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<ActionState | null>(null);
  const [agenda, setAgenda] = useState<AgendaChoices | null>(null);
  const keys = [
    "receive_admin_notices",
    ...Object.keys(PERMISSION).filter((k) => k !== "manage_permissions"),
  ];
  const changes =
    keys.filter((k) => choices[k] !== data?.overrides[k]).length +
    (data?.agenda && agenda ? agendaChanges(data.agenda, agenda) : 0);
  useEffect(() => {
    onDirty(changes > 0);
  }, [changes, onDirty]);
  useEffect(() => {
    if (demo) return;
    let live = true;
    setData(null);
    setError(null);
    setState(null);
    setChoices({});
    void supabase
      .rpc("get_shop_member_permissions", { p_shop_id: shopId, p_member_id: person.id })
      .then((result) => {
        if (!live) return;
        const value = result.data as unknown as Access | null;
        if (
          result.error ||
          !value?.defaults ||
          !value.overrides ||
          value.member_id !== person.id ||
          value.role !== person.role
        ) {
          setError(result.error?.code === "PGRST202" ? "access.pending" : "team.perm.loadError");
          return;
        }
        setAgenda(value.agenda ?? null);
        setChoices(value.overrides);
        setData(value);
      });
    return () => {
      live = false;
    };
  }, [shopId, person.id, person.role, retry, demo]);
  async function save() {
    if (demo || !data || state === "saving" || !changes) return;
    setState("saving");
    const result = await supabase.rpc("save_shop_member_permissions", {
      p_shop_id: shopId,
      p_member_id: person.id,
      p_overrides: agenda
        ? { ...choices, agenda: { default: agenda.default, levels: agenda.levels } }
        : choices,
      p_expected: data,
    });
    const value = result.data as unknown as Access | null;
    if (result.error?.code === "40001") {
      setState(null);
      setError("access.conflict");
      return;
    }
    if (result.error || !value || value.member_id !== person.id) {
      setState("error");
      return;
    }
    setData(value);
    setAgenda(value.agenda ?? null);
    setChoices(value.overrides);
    setState("saved");
  }
  if (demo) return null;
  if (error)
    return (
      <div className="space-y-2" role="alert">
        <p className="text-sm text-destructive">{t(error)}</p>
        <button
          type="button"
          className="action-button min-h-11"
          onClick={() => setRetry((i) => i + 1)}
        >
          {t("eq.common.retry")}
        </button>
      </div>
    );
  if (!data) return <LoadingState variant="lines" count={3} label={t("eq.perm.loading")} />;
  const mandatory = isOwnerRole(data.role);
  const allows = (k: string) => choices[k] ?? data.defaults[k] ?? false;
  return (
    <div className="space-y-3">
      {data.minority && (
        <Hint tone="muted" icon={Lock}>
          {t("access.minority")}
        </Hint>
      )}
      {data.agenda && agenda && (
        <AgendaPermissions
          name={person.display_name}
          staff={data.agenda.staff}
          choices={agenda}
          inherited={inheritedLevel(
            data.role,
            data.defaults.view_agenda_all,
            choices.view_agenda_all,
            data.minority,
          )}
          minority={data.minority}
          disabled={state === "saving"}
          onChange={(next) => {
            setState(null);
            setAgenda(next);
          }}
        />
      )}
      <ul className="divide-y divide-border/60 rounded-2xl bg-background/70 px-3">
        {keys
          .filter(
            (k) => Object.hasOwn(data.defaults, k) && !(data.agenda && k === "view_agenda_all"),
          )
          .map((k) => {
            const meta = PERMISSION[k];
            const Icon = meta?.icon ?? Bell;
            const name = t(names[k] ?? meta!.label);
            const locked =
              (mandatory && k === "receive_admin_notices") ||
              (data.minority && k.startsWith("manage_"));
            const effective =
              (allows(k) && (k !== "view_financial_all" || allows("view_money"))) ||
              (k === "manage_own_blocks" && allows("manage_operations")) ||
              (k === "manage_own_services" && allows("manage_services"));
            const hint =
              k === "receive_admin_notices"
                ? t("access.notifyHint")
                : k === "manage_team"
                  ? t("access.teamHint")
                  : k === "view_financial_all"
                    ? t("access.moneyHint")
                    : k === "manage_own_services" || k === "manage_services"
                      ? null
                      : t(meta!.hint);
            return (
              <li key={k} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                <div className="flex min-w-0 flex-1 basis-52 items-start gap-2">
                  <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-gold" />
                  <div className="min-w-0">
                    <label
                      className="block text-sm font-bold"
                      htmlFor={locked ? undefined : "individual-" + k}
                    >
                      {name}
                    </label>
                    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
                    <span
                      className={
                        "text-xs font-semibold " +
                        (effective ? "text-foreground" : "text-muted-foreground")
                      }
                    >
                      {t(effective ? "access.on" : "access.off")}
                    </span>
                  </div>
                </div>
                {locked ? (
                  <Lock aria-label={t("access.locked")} className="size-4 text-muted-foreground" />
                ) : (
                  <select
                    id={"individual-" + k}
                    className="min-h-11 min-w-0 grow basis-36 rounded-xl border border-input bg-background px-2 text-sm sm:max-w-52"
                    disabled={state === "saving"}
                    value={choices[k] === undefined ? "default" : String(choices[k])}
                    onChange={(event) => {
                      const next = { ...choices };
                      const v = event.target.value;
                      if (v === "default") delete next[k];
                      else next[k] = v === "true";
                      setState(null);
                      setChoices(next);
                    }}
                  >
                    <option value="default">
                      {t("access.inherit")} · {t(data.defaults[k] ? "access.on" : "access.off")}
                    </option>
                    <option value="true">{t("access.allow")}</option>
                    <option value="false">{t("access.deny")}</option>
                  </select>
                )}
              </li>
            );
          })}
      </ul>
      <button
        type="button"
        className="action-button min-h-11"
        disabled={
          state === "saving" ||
          (!Object.keys(choices).length &&
            !agenda?.default &&
            !Object.keys(agenda?.levels ?? {}).length)
        }
        onClick={() => {
          if (data.agenda) setAgenda({ default: null, levels: {} });
          setChoices({});
          setState(null);
        }}
      >
        <RotateCcw aria-hidden className="size-4" />
        {t("access.reset")}
      </button>
      <UnsavedBar
        dirty={changes > 0}
        count={changes}
        saving={state === "saving"}
        state={state}
        stateText={
          state === "saved"
            ? t("eq.member.saved", { name: person.display_name })
            : state === "error"
              ? t("team.perm.saveError")
              : undefined
        }
        onSave={() => void save()}
        onDiscard={() => {
          setAgenda(data.agenda ?? null);
          setChoices(data.overrides);
          setState(null);
        }}
        saveLabel={t("eq.perm.save")}
      />
    </div>
  );
}
