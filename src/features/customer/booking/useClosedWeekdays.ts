import { useEffect, useMemo, useState } from "react";
import {
  parseLandingData,
  type LandingData,
  type LandingHours,
} from "@/features/marketing/shop-landing";
import { supabase } from "@/integrations/supabase/client";
import { demoBookingTerms } from "@/features/demo/catalog";
import { demoStaffSlots } from "@/features/demo/slots";
import type { DemoState } from "@/features/demo/model";
import { formatSlotLabel, shopDateKey, weekdayForDateKey } from "@/lib/shop/appointments";

function closedFrom(rows?: LandingHours[]) {
  if (!rows?.length) return null;
  return new Set(rows.filter((row) => !row.is_open).map((row) => row.weekday));
}

// Na demonstração, a prévia usa o expediente e os bloqueios do próprio cenário.
// Assim como na vitrine, o horário geral considera o menor serviço de cada profissional.
function agendaDemo(demo: DemoState, fuso: string) {
  const date = shopDateKey(demo.now, fuso);
  const weekday = weekdayForDateKey(date);
  const terms = demoBookingTerms(demo).sort((a, b) => a.duration_minutes - b.duration_minutes);
  const hours = demo.businessHours.map(({ weekday, is_open, opens_at, closes_at }) => ({
    weekday,
    is_open,
    opens_at: opens_at.slice(0, 5),
    closes_at: closes_at.slice(0, 5),
  }));
  const today = hours.find((h) => h.weekday === weekday);
  const staff = demo.staff
    .filter((m) => m.active && m.booking_slug)
    .map((m) => {
      const menor = terms.find((t) => t.staff_id === m.id);
      const livre = menor ? demoStaffSlots(demo, m.id, date, menor.service_id, fuso) : [];
      return {
        booking_slug: m.booking_slug,
        offers_services: !!menor,
        free_today: livre.map((slot) => formatSlotLabel(slot, fuso)),
      };
    });
  return parseLandingData({
    shop: { id: demo.shop.id, timezone: fuso },
    landing: { enabled: true, show_hours: true, show_today: true },
    today: { ...today, date, weekday },
    hours,
    staff,
  });
}

/** Reaproveita a consulta de expediente para o atalho de hoje. Uma falha não bloqueia a grade. */
export function useClosedWeekdays(
  shopId: string | null,
  demo: DemoState | null,
  fuso: string,
  revisao: number,
) {
  const [result, setResult] = useState<LandingData | null>(null);
  const local = useMemo(() => (demo ? agendaDemo(demo, fuso) : null), [demo, fuso]);
  const demoHours = demo?.businessHours;

  useEffect(() => {
    if (demoHours) {
      setResult(null);
      return;
    }
    if (!shopId) {
      setResult(null);
      return;
    }
    let cancelled = false;
    void supabase.rpc("get_public_shop_landing", { p_shop_ref: shopId }).then(({ data, error }) => {
      if (cancelled) return;
      const vitrine = error ? null : parseLandingData(data);
      setResult(vitrine?.shop.id === shopId ? vitrine : null);
    });
    return () => {
      cancelled = true;
    };
  }, [shopId, demoHours, revisao]);
  const vitrine = demo ? local : result?.shop.id === shopId ? result : null;
  const days = useMemo(() => closedFrom(vitrine?.hours), [vitrine]);
  return { days, vitrine };
}
