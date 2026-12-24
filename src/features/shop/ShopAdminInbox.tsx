import { Bell, CheckCheck, ChevronDown, Pencil } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type MessageKey } from "@/lib/i18n";

const areas = {
  inteligencia: "intel.aviso",
  hours: "access.area.hours",
  team: "access.area.team",
  services: "access.area.services",
  produtos: "access.area.produtos",
  settings: "access.area.settings",
  brand: "access.area.brand",
  members: "access.area.members",
  permissions: "access.area.permissions",
  shop: "access.area.shop",
  calendar: "access.area.calendar",
  loyalty: "access.area.loyalty",
  access: "access.area.access",
} as const satisfies Record<string, MessageKey>;
type Area = keyof typeof areas;
type Item = { id: string; area: Area; actor: string | null; created_at: string; unread: boolean };

export function ShopAdminInbox({
  shopId,
  timeZone,
  actions,
  ownActions,
  showHistory,
}: {
  shopId: string;
  timeZone: string;
  actions: Partial<Record<Area, () => void>>;
  ownActions?: Partial<Record<Area, { label: MessageKey; open: () => void }>>;
  showHistory: boolean;
}) {
  const demo = useDemo();
  const { t, intlLocale } = useI18n();
  const [items, setItems] = useState<Item[]>([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const seq = useRef(0);
  const marking = useRef(false);
  const load = useCallback(
    async (ids: string[] = []) => {
      if (demo) return;
      const current = ++seq.current;
      const { data, error } = await supabase.rpc("shop_admin_inbox", {
        p_shop_id: shopId,
        p_read_ids: ids,
      });
      if (current !== seq.current) return;
      setFailed(!!error || !Array.isArray(data));
      if (error || !Array.isArray(data)) setItems([]);
      if (!error && Array.isArray(data))
        setItems((data as unknown as Item[]).filter((item) => Object.hasOwn(areas, item.area)));
    },
    [shopId, demo],
  );
  useEffect(() => {
    if (demo) return;
    const generation = seq;
    const refresh = () => {
      if (!document.hidden && !marking.current) void load();
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      // Descarta a resposta da loja anterior, sem reaproveitar os avisos.
      generation.current++;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [load, demo]);
  if (demo) return null;
  const unread = items.filter((i) => i.unread);
  if (!unread.length && !showHistory && !failed) return null;
  if (!items.length && !failed) return null;
  return (
    <details className="app-action-card group px-4 py-1.5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <Bell className="size-5 shrink-0 text-gold" aria-hidden />
        <span className="min-w-0 flex-1">{t("access.inbox")}</span>
        {!!unread.length && (
          <span
            role="status"
            className="rounded-xl bg-primary px-2 py-1 text-xs text-primary-foreground"
          >
            {t("access.unread", { count: unread.length })}
          </span>
        )}
        <ChevronDown
          aria-hidden
          className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      {failed && (
        <button type="button" className="action-button min-h-11" onClick={() => void load()}>
          {t("eq.common.retry")}
        </button>
      )}
      <ul className="divide-y divide-border/60">
        {items.map((item) => {
          const own = ownActions?.[item.area];
          const review = actions[item.area] ?? own?.open;
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1 basis-44">
                <p className="break-words text-sm font-semibold">
                  {item.unread && (
                    <span
                      aria-hidden
                      className="me-1 inline-block size-2 rounded-full bg-primary"
                    />
                  )}
                  {t(areas[item.area])}
                </p>
                <p className="break-words text-xs text-muted-foreground">
                  {item.actor || t("access.manager")} ·{" "}
                  <time dateTime={item.created_at}>
                    {new Date(item.created_at).toLocaleString(intlLocale, {
                      timeZone,
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </time>
                </p>
              </div>
              {review && (
                <button type="button" className="action-button min-h-11" onClick={review}>
                  <Pencil className="size-4" aria-hidden />
                  {t(actions[item.area] ? "access.review" : (own?.label ?? "access.review"))}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!!unread.length && (
        <button
          type="button"
          disabled={saving}
          className="action-button mb-2 min-h-11"
          onClick={async () => {
            marking.current = true;
            setSaving(true);
            try {
              await load(unread.map((i) => i.id));
            } finally {
              marking.current = false;
              setSaving(false);
            }
          }}
        >
          <CheckCheck aria-hidden className="size-4" />
          {t("access.read")}
        </button>
      )}
    </details>
  );
}
