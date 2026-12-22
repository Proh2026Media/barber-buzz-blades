import { useI18n } from "@/lib/i18n";
import type { Oferta } from "./modelo";
export function usePreco() {
  const { intlLocale } = useI18n();
  const brl = new Intl.NumberFormat(intlLocale, { style: "currency", currency: "BRL" });
  return (s: Oferta) =>
    brl.format(s.centavos / 100) +
    (s.centavos_max && s.centavos_max > s.centavos ? " – " + brl.format(s.centavos_max / 100) : "");
}
