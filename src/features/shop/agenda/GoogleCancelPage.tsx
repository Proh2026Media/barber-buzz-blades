import { useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  CircleAlert,
  Loader2,
  Scissors,
  Store,
  UserRound,
} from "lucide-react";
import { guardedFetch } from "@/lib/demo-guard";
import { useI18n } from "@/lib/i18n";

type Details = {
  status: "ready";
  shop: string;
  service: string;
  professional: string;
  start: string;
  timezone: string;
};
type View = Details | { status: "unavailable" | "cancelled" | "kept" | "error" | "loading" };

// A autorização é exclusiva desta reserva. Nunca anexar a sessão de quem abriu o evento.
async function lookup(access: string, confirm: boolean, signal?: AbortSignal): Promise<View> {
  if (!/^[a-f0-9]{64}$/.test(access)) return { status: "unavailable" };
  const api = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const res = await guardedFetch(new URL("/rest/v1/rpc/google_cancel_via_link", api), {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    redirect: "error",
    signal,
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(!key.startsWith("sb_") ? { Authorization: "Bearer " + key } : {}),
    },
    body: JSON.stringify({ p_key: access, p_confirm: confirm }),
  });
  if (!res.ok) throw new Error("GOOGLE_CANCEL_UNAVAILABLE");
  const data = await res.json();
  if (data?.status === "unavailable" || (confirm && data?.status === "cancelled"))
    return { status: data.status };
  if (!confirm && data?.status === "ready" && data.start) return data;
  throw new Error("GOOGLE_CANCEL_UNAVAILABLE");
}

export function GoogleCancelPage({ access }: { access: string }) {
  const { t, intlLocale } = useI18n();
  const [view, setView] = useState<View>({ status: "loading" });
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    lookup(access, false, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setView(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setView({ status: "error" });
      });
    return () => controller.abort();
  }, [access, refresh]);

  async function confirm() {
    if (view.status !== "ready" || submitted.current) return;
    submitted.current = true;
    setBusy(true);
    try {
      setView(await lookup(access, true));
    } catch {
      setView({ status: "error" });
    } finally {
      submitted.current = false;
      setBusy(false);
    }
  }

  const state = view.status;
  const Icon =
    state === "ready"
      ? CalendarX2
      : state === "loading"
        ? Loader2
        : state === "cancelled" || state === "kept"
          ? CheckCircle2
          : CircleAlert;
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-12 text-foreground">
      <section
        aria-labelledby="cancel-title"
        className="w-full max-w-md space-y-5 rounded-2xl bg-card p-5 text-card-foreground shadow-sm sm:p-7"
      >
        <header className="space-y-3" aria-live="polite">
          <span className="flex size-12 items-center justify-center rounded-xl bg-muted">
            <Icon className={state === "loading" ? "size-6 animate-spin" : "size-6"} aria-hidden />
          </span>
          <h1 id="cancel-title" className="text-2xl font-bold tracking-tight">
            {t(state === "ready" ? "cal.cancel.title" : (`cal.cancel.${state}` as const))}
          </h1>
        </header>
        {view.status === "ready" ? (
          <>
            <div className="space-y-3 rounded-xl bg-muted/60 p-4 text-sm">
              <p className="flex items-center gap-3 text-base font-bold">
                <CalendarClock className="size-5 shrink-0" aria-hidden />
                <time dateTime={view.start}>
                  {new Intl.DateTimeFormat(intlLocale, {
                    timeZone: view.timezone,
                    dateStyle: "long",
                  }).format(new Date(view.start))}
                  <span className="block text-sm font-semibold text-muted-foreground">
                    {new Intl.DateTimeFormat(intlLocale, {
                      timeZone: view.timezone,
                      weekday: "long",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(new Date(view.start))}
                  </span>
                </time>
              </p>
              {(
                [
                  [Store, view.shop],
                  [UserRound, view.professional],
                  [Scissors, view.service],
                ] as const
              ).map(([Symbol, label], index) => (
                <p key={index} className="flex items-center gap-3 break-words">
                  <Symbol className="size-5 shrink-0" aria-hidden />
                  <span className="min-w-0">{label}</span>
                </p>
              ))}
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("cal.cancel.caution")}
            </p>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                className="action-button action-confirm min-h-12 justify-center"
                disabled={busy}
                onClick={() => setView({ status: "kept" })}
              >
                {t("cal.cancel.no")}
              </button>
              <button
                type="button"
                className="action-button action-danger min-h-12 justify-center"
                disabled={busy}
                onClick={() => void confirm()}
              >
                {busy ? t("cal.cancel.busy") : t("cal.cancel.yes")}
              </button>
            </div>
          </>
        ) : state === "error" ? (
          <button
            type="button"
            className="action-button min-h-12 w-full justify-center"
            onClick={() => {
              setView({ status: "loading" });
              setRefresh((x) => x + 1);
            }}
          >
            {t("cal.cancel.retry")}
          </button>
        ) : state !== "loading" ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t(state === "unavailable" ? "cal.cancel.check" : "cal.cancel.done")}
          </p>
        ) : null}
      </section>
    </main>
  );
}
