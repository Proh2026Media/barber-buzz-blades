import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  CalendarDays,
  Check,
  ChevronRight,
  Link2,
  Lock,
  RefreshCw,
  Unlink,
  UserRound,
} from "lucide-react";
import { ConfirmDialog, LoadingState, Notice, SectionHeader, Tag } from "@/components/visual";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Professional = { id: string; display_name: string };
type Calendar = { id: string; name: string; access_role?: string | null };
type Link = {
  id?: string;
  staff_id: string;
  locked: boolean;
  calendar_id?: string;
  calendar_name?: string;
  copy?: boolean;
  synced_at?: string | null;
  pending?: number;
  failed?: number;
};
export type StaffSnapshot = {
  links: Link[];
  reserved: string[];
  timezone: string;
  imported?: number;
  events: Array<{
    id: string;
    title: string | null;
    starts_at: string;
    ends_at: string;
    all_day: boolean;
  }>;
};
type Props = {
  shopId: string;
  shopName: string;
  staff: Professional[];
  calendars: Calendar[];
  loading: boolean;
  disabled: boolean;
  previous?: string | null;
  reload: () => void;
  request: (args: Record<string, unknown>) => Promise<{ staff?: StaffSnapshot }>;
};
type Selection = { staff: string; calendar: string; copy: boolean };
const empty = { staff: "", calendar: "", copy: false };

export function GoogleStaffCalendars({
  shopId,
  shopName,
  staff,
  calendars,
  loading,
  disabled,
  previous,
  reload,
  request,
}: Props) {
  const { t, intlLocale } = useI18n();
  const [data, setData] = useState<StaffSnapshot>();
  const [selection, setSelection] = useState<Selection>(empty);
  const [busy, setBusy] = useState(false);
  const [agora, setAgora] = useState(Date.now);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<"unlink" | "change" | null>(null);
  const sequence = useRef(0);
  const person = staff.find((item) => item.id === selection.staff);
  const link = data?.links.find((item) => item.staff_id === person?.id);
  const calendar = calendars.find((item) => item.id === selection.calendar);
  const writable = calendar?.access_role === "owner" || calendar?.access_role === "writer";
  const blocked = disabled || busy || loading;
  const reserved = (id: string) =>
    data?.reserved.includes(id) ||
    data?.links.some((row) => row.staff_id !== selection.staff && row.calendar_id === id);
  const changed = selection.calendar !== link?.calendar_id || selection.copy !== link?.copy;
  const send = useCallback(
    async (args: Record<string, unknown>) => {
      const result = await request({ action: "staff_calendar", shop_id: shopId, ...args });
      if (!result.staff) throw new Error("GOOGLE_STAFF_FAILED");
      return result.staff;
    },
    [request, shopId],
  );
  function message(e: unknown) {
    switch (e instanceof Error ? e.message : "") {
      case "GOOGLE_READ_ONLY":
        return t("gstaff.readonly");
      case "GOOGLE_CALENDAR_IN_USE":
        return t("gstaff.inUse");
      case "GOOGLE_FORBIDDEN":
        return t("gstaff.denied");
      case "GOOGLE_STALE_BINDING":
        return t("gstaff.stale");
      case "GOOGLE_READ_FAILED":
      case "GOOGLE_INCOMPLETE":
        return t("gstaff.googleError");
      default:
        return t("gstaff.error");
    }
  }
  const load = useCallback(
    async (staffId = "", linkId?: string) => {
      const seq = ++sequence.current;
      setError("");
      setNotice("");
      setBusy(true);
      setSelection({ ...empty, staff: staffId });
      setData((old) => (old ? { ...old, events: [] } : old));
      try {
        const result = await send({ operation: "list", link_id: linkId ?? null });
        if (seq !== sequence.current) return;
        const saved = result.links.find((row) => row.staff_id === staffId);
        if (saved?.id && saved.id !== linkId) {
          setData(result);
          setSelection(empty);
          setError(t("gstaff.stale"));
          return;
        }
        setData(result);
        setSelection({ staff: staffId, calendar: saved?.calendar_id ?? "", copy: !!saved?.copy });
      } catch {
        if (seq === sequence.current) {
          setSelection(empty);
          setData(undefined);
          setError(t("gstaff.error"));
        }
      } finally {
        if (seq === sequence.current) setBusy(false);
      }
    },
    [send, t],
  );
  const cancelLoading = useCallback(() => {
    sequence.current++;
  }, []);
  useEffect(() => {
    void load();
    return cancelLoading;
  }, [load, cancelLoading]);

  // Atualiza apenas a cópia local. Nunca refaz uma escolha que está sendo editada.
  const temVinculo = data?.links.some((item) => !!item.id);
  useEffect(() => {
    if (!temVinculo || blocked) return;
    let vigente = true;
    let buscando = false;
    const atualizar = async () => {
      if (document.hidden || buscando) return;
      setAgora(Date.now());
      if (person && changed) return;
      const seq = sequence.current;
      buscando = true;
      try {
        const proximo = await send({ operation: "list", link_id: link?.id ?? null });
        if (vigente && seq === sequence.current) setData(proximo);
      } catch {
        // Preserva a última leitura e deixa o relógio indicar que ela venceu.
      } finally {
        buscando = false;
      }
    };
    const timer = window.setInterval(atualizar, 60_000);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      vigente = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, [temVinculo, blocked, person, changed, link?.id, send]);
  const atrasada = (item?: Link) =>
    !!item?.id && (!item.synced_at || !(Date.parse(item.synced_at) >= agora - 15 * 60_000));

  async function update(operation: "save" | "sync" | "unlink") {
    if (!person || blocked || link?.locked) return;
    const seq = ++sequence.current;
    setConfirm(null);
    setBusy(true);
    setNotice("");
    setError("");
    let saved = false;
    try {
      let id = link?.id;
      if (operation !== "sync") {
        const next = await send({
          operation,
          staff_id: person.id,
          link_id: id ?? null,
          calendar_id: selection.calendar,
          copy: selection.copy && writable,
        });
        if (seq !== sequence.current) return;
        setData(next);
        if (operation === "unlink") {
          setSelection(empty);
          setNotice(t("gstaff.removed"));
          return;
        }
        saved = true;
        const row = next.links.find((x) => x.staff_id === person.id);
        id = row?.id;
        setSelection({ staff: person.id, calendar: row?.calendar_id ?? "", copy: !!row?.copy });
      }
      if (!id) throw new Error("GOOGLE_STALE_BINDING");
      const result = await send({ operation: "sync", staff_id: person.id, link_id: id });
      if (seq !== sequence.current) return;
      setData(result);
      setNotice(t("gstaff.synced", { name: person.display_name, count: result.imported ?? 0 }));
    } catch (err) {
      if (seq === sequence.current) setError(saved ? t("gstaff.partial") : message(err));
    } finally {
      if (seq === sequence.current) setBusy(false);
    }
  }

  return (
    <section className="space-y-4" aria-busy={busy} aria-label={t("gstaff.title")}>
      <SectionHeader
        icon={CalendarDays}
        title={t("gstaff.title")}
        description={t("gstaff.intro", { shop: shopName })}
      />
      {error && (
        <Notice
          tone="danger"
          title={error}
          action={{ label: t("integr.checkAgain"), icon: RefreshCw, onClick: () => void load() }}
        />
      )}
      {notice && <Notice tone="success" title={notice} role="status" />}
      {!data && busy && (
        <LoadingState variant="list" count={2} label={t("integr.google.loadingCalendars")} />
      )}
      {data?.links.some(atrasada) && <Notice tone="warning" title={t("gstaff.overdue")} />}
      {data && staff.length === 0 && <Notice tone="info" title={t("gstaff.empty")} />}
      {data && (
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          {staff.map((item) => {
            const row = data.links.find((x) => x.staff_id === item.id);
            const active = selection.staff === item.id;
            const Icon = row?.locked ? Lock : active ? Check : ChevronRight;
            return (
              <button
                key={item.id}
                type="button"
                disabled={blocked || row?.locked}
                aria-pressed={active}
                onClick={() => {
                  if (!active) void load(item.id, row?.id);
                }}
                className={cn(
                  "flex min-h-14 min-w-0 items-center gap-3 rounded-[var(--control-radius)] border px-3 py-3 text-left disabled:opacity-60",
                  active ? "border-primary bg-primary/10" : "border-border bg-background/60",
                )}
              >
                <UserRound aria-hidden className="size-5 shrink-0 text-gold" />
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-bold">{item.display_name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {row?.locked ? t("gstaff.locked") : row?.calendar_name || t("gstaff.free")}
                  </span>
                </span>
                {atrasada(row) ? (
                  <RefreshCw
                    className="size-4 shrink-0 text-gold"
                    aria-label={t("gstaff.overdue")}
                  />
                ) : (
                  <Icon className="size-4 shrink-0" aria-hidden />
                )}
              </button>
            );
          })}
        </div>
      )}
      {person && data && !link?.locked && (
        <div className="space-y-3 rounded-[var(--panel-radius)] bg-background/60 p-3 sm:p-4">
          <label className="block space-y-2">
            <span className="block text-sm font-bold">
              {t("gstaff.choose", { name: person.display_name })}
            </span>
            <select
              className="block min-h-12 w-full min-w-0 max-w-full rounded-[var(--control-radius)] border border-border bg-card px-3 text-base"
              disabled={blocked}
              value={selection.calendar}
              onChange={(e) => {
                setSelection({ ...selection, calendar: e.target.value, copy: false });
                setError("");
                setNotice("");
              }}
            >
              <option value="" disabled>
                {t("integr.google.selectPlaceholder")}
              </option>
              {link?.calendar_id && !calendars.some((c) => c.id === link.calendar_id) && (
                <option disabled value={link.calendar_id}>
                  {link.calendar_name}
                </option>
              )}
              {calendars.map((c) => (
                <option key={c.id} value={c.id} disabled={reserved(c.id)}>
                  {c.name}
                  {reserved(c.id)
                    ? " · " + t("gstaff.busy")
                    : c.id === previous && !link
                      ? " · " + t("gstaff.previous")
                      : ""}
                </option>
              ))}
            </select>
          </label>
          {(!calendars.length || (selection.calendar && !calendar)) && !loading && (
            <button type="button" className="action-button" disabled={blocked} onClick={reload}>
              <RefreshCw aria-hidden className="size-4" />
              {t("integr.google.reloadCalendars")}
            </button>
          )}
          {calendar &&
            (!writable ? (
              <Tag icon={Lock}>{t("gstaff.readonly")}</Tag>
            ) : (
              <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1">
                <input
                  className="size-5 shrink-0 accent-current"
                  type="checkbox"
                  checked={selection.copy}
                  disabled={blocked}
                  onChange={(e) => {
                    setSelection({ ...selection, copy: e.target.checked });
                    setError("");
                    setNotice("");
                  }}
                />
                <span className="text-sm font-semibold">
                  {t("gstaff.copy", { name: person.display_name })}
                </span>
              </label>
            ))}
          {selection.copy && writable && (
            <p className="text-xs text-muted-foreground">{t("gstaff.hint")}</p>
          )}
          {(changed || !!link?.failed) && calendar && (
            <button
              className="action-button action-confirm w-full"
              type="button"
              disabled={blocked || !!reserved(calendar.id)}
              onClick={() => (link?.id ? setConfirm("change") : void update("save"))}
            >
              <Link2 className="size-4" aria-hidden />
              {t("gstaff.save")}
            </button>
          )}
          {link?.id && (
            <>
              <div className="space-y-1 text-sm">
                <p className="break-words font-bold">
                  {t("integr.google.calendarSelected", { name: link.calendar_name ?? "" })}
                </p>
                <p className="text-muted-foreground">
                  {link.copy ? t("gstaff.enabled") : t("integr.google.readOnly")}
                </p>
                <p className="text-xs text-muted-foreground">{t("gstaff.automatic")}</p>
                {link.synced_at && (
                  <p className="text-xs">
                    {t("integr.google.lastSync", {
                      when: new Date(link.synced_at).toLocaleString(intlLocale, {
                        timeZone: data.timezone,
                        dateStyle: "short",
                        timeStyle: "short",
                      }),
                    })}
                  </p>
                )}
                {!!link.pending && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag icon={RefreshCw}>{t("gstaff.pending", { count: link.pending })}</Tag>
                    {!changed && (
                      <button
                        type="button"
                        className="min-h-11 text-sm font-semibold underline"
                        disabled={blocked}
                        onClick={() => void load(person.id, link.id)}
                      >
                        {t("integr.checkAgain")}
                      </button>
                    )}
                  </div>
                )}
                {!!link.failed && <Notice tone="warning" title={t("gstaff.failed")} />}
              </div>
              {!changed && (
                <button
                  type="button"
                  disabled={blocked}
                  className="action-button action-confirm w-full"
                  onClick={() => void update("sync")}
                >
                  <ArrowDownToLine className="size-4" aria-hidden />
                  {t("integr.google.sync")}
                </button>
              )}
              {!changed && !!data.events.length && (
                <ul className="divide-y divide-border" aria-label={t("fix3.google.eventsTitle")}>
                  {data.events.map((e) => (
                    <li key={e.id} className="py-2 text-sm">
                      <p className="text-xs text-muted-foreground">
                        {new Date(e.starts_at).toLocaleString(intlLocale, {
                          dateStyle: "short",
                          timeStyle: e.all_day ? undefined : "short",
                          timeZone: e.all_day ? "UTC" : data.timezone,
                        })}
                        {" · "}
                        {e.all_day
                          ? t("fix3.google.eventAllDay")
                          : new Date(e.ends_at).toLocaleTimeString(intlLocale, {
                              timeZone: data.timezone,
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                      </p>
                      <p className="break-words font-semibold">
                        {e.title || t("fix3.google.eventUntitled")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {!changed && !busy && link.synced_at && !data.events.length && (
                <p className="text-sm text-muted-foreground">{t("fix3.google.eventsEmpty")}</p>
              )}
              <button
                type="button"
                disabled={blocked}
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-destructive"
                onClick={() => setConfirm("unlink")}
              >
                <Unlink className="size-4" aria-hidden />
                {t("gstaff.unlink")}
              </button>
              <ConfirmDialog
                open={!!confirm}
                onOpenChange={(open) => {
                  if (!open) setConfirm(null);
                }}
                title={confirm === "unlink" ? t("gstaff.unlink") : t("gstaff.change")}
                description={t("gstaff.review", {
                  name: person.display_name,
                  calendar:
                    confirm === "unlink" ? (link.calendar_name ?? "") : (calendar?.name ?? ""),
                })}
                tone={confirm === "unlink" ? "danger" : "warning"}
                consequences={[
                  {
                    icon: CalendarDays,
                    tone: "muted",
                    text:
                      link.copy &&
                      (!selection.copy ||
                        confirm === "unlink" ||
                        selection.calendar !== link.calendar_id)
                        ? t("gstaff.removeCopies")
                        : t("gstaff.keepOthers"),
                  },
                ]}
                confirmLabel={confirm === "unlink" ? t("gstaff.unlink") : t("gstaff.save")}
                cancelLabel={t("integr.google.notNow")}
                onConfirm={() => update(confirm === "unlink" ? "unlink" : "save")}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
}
