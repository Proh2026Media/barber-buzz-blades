import { AgendamentoPublico } from "@/features/customer/AgendamentoPublico";
import { emDominioDeLoja } from "@/lib/auth/agendamento-rapido";
import { Abertura } from "@/components/Abertura";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { idLojaGerenciada, parseAccessNotice } from "@/lib/auth/destination";
import {
  isPlatformApexHost,
  platformSubdomainUrl,
  maybeRedirectToCanonical,
  resolveShopFromCurrentHost,
} from "@/lib/shop/host";
import { useI18n } from "@/lib/i18n";

const ArenaApp = lazy(() =>
  import("@/features/customer/ArenaApp").then(({ ArenaApp }) => ({ default: ArenaApp })),
);

/** Dia (AAAA-MM-DD) e hora (HH:MM) no fuso da barbearia, como a página pública mostra. */
const DAY_KEY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_KEY = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Abas que podem vir no endereço (com os apelidos em português do link). */
function initialTabFor(tab: string | undefined, hasBooking: boolean) {
  if (tab === "inicio" || tab === "dashboard") return "dashboard";
  if (tab === "reservas") return "reservas";
  if (tab === "conta" || tab === "perfil") return "perfil";
  if (tab === "agendar" || tab === "agenda" || hasBooking) return "agenda";
  return undefined;
}

export const Route = createFileRoute("/app")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search.service === "string" && idLojaGerenciada(search.service)
      ? { service: search.service }
      : {}),
    ...(typeof search.turno === "string" && idLojaGerenciada(search.turno)
      ? { turno: search.turno }
      : {}),
    barber: typeof search.barber === "string" ? search.barber : undefined,
    // Pré-escolha da vitrine. Links pessoais existentes continuam com o profissional fixo.
    ...(search.equipe === "1" || search.equipe === true || search.equipe === "true"
      ? { equipe: true as const }
      : {}),
    shop: typeof search.shop === "string" ? search.shop : undefined,
    join: search.join === "1" || search.join === true || search.join === "true" ? true : undefined,
    tab: typeof search.tab === "string" ? search.tab : undefined,
    reserva: typeof search.reserva === "string" ? search.reserva : undefined,
    // Horário tocado na página pública: o Agendar abre nesse dia com ele pré-escolhido
    // (se ainda estiver livre). Nunca reserva sozinho: a pessoa confirma.
    ...(typeof search.day === "string" && DAY_KEY.test(search.day) ? { day: search.day } : {}),
    ...(typeof search.time === "string" && TIME_KEY.test(search.time) ? { time: search.time } : {}),
    // ?tab=conta&focus=whatsapp: abre a Conta com o cartão do WhatsApp em foco.
    ...(search.focus === "whatsapp" || search.focus === "grupo"
      ? { focus: search.focus as "whatsapp" | "grupo" }
      : {}),
    // Recusa explicada (painel ou plataforma): o app mostra o motivo.
    ...(parseAccessNotice(search.aviso) ? { aviso: parseAccessNotice(search.aviso) } : {}),
  }),
  beforeLoad: async ({ location, search }) => {
    const searchStr =
      typeof location.searchStr === "string" && location.searchStr ? location.searchStr : "";
    if (!(await supabase.auth.getSession()).data.session) {
      if (
        emDominioDeLoja() &&
        (!search.tab || ["agenda", "agendar"].includes(search.tab)) &&
        !search.reserva &&
        !search.focus &&
        !search.aviso
      ) {
        const loja = await resolveShopFromCurrentHost();
        if (loja && !maybeRedirectToCanonical(loja)) return { visitante: loja.shop_slug };
      }
      throw redirect({ to: "/auth", search: { next: `/app${searchStr}` } });
    }
    if (!isPlatformApexHost()) {
      const { data: admin, error } = await supabase.rpc("is_platform_admin", {});
      if (error) throw error;
      if (admin === true) throw redirect({ to: "/shop", replace: true });
    }
    return { visitante: null };
  },
  component: AppRoute,
});

function AppRoute() {
  const { visitante } = Route.useRouteContext();
  const search = Route.useSearch();
  if (visitante) {
    const contexto = !search.shop || search.shop === visitante ? search : undefined;
    return (
      <AgendamentoPublico
        key={visitante + JSON.stringify(contexto ?? {})}
        loja={visitante}
        service={contexto?.service}
        turno={contexto?.turno}
        barber={contexto?.barber}
        equipe={contexto?.equipe}
        day={contexto?.day}
        time={contexto?.time}
      />
    );
  }
  return (
    <Suspense fallback={<Abertura />}>
      <AppAutenticado />
    </Suspense>
  );
}

function AppAutenticado() {
  const {
    barber,
    equipe,
    shop,
    join,
    tab,
    reserva,
    day,
    time,
    focus,
    aviso,
    service,
    turno: searchTurno,
  } = Route.useSearch();
  const { t } = useI18n();
  const [hostShop, setHostShop] = useState<string | undefined>(undefined);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (isPlatformApexHost()) {
        if (
          shop &&
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(shop) &&
          window.location.protocol === "https:"
        ) {
          window.location.replace(
            platformSubdomainUrl(shop, window.location.pathname + window.location.search),
          );
          return;
        }
        setReady(true);
        return;
      }
      const resolved = await resolveShopFromCurrentHost();
      if (cancelled) return;
      if (maybeRedirectToCanonical(resolved)) return;
      if (resolved?.shop_slug) setHostShop(resolved.shop_slug);
      setReady(true);
    })().catch(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [shop]);

  if (!ready) return <Abertura />;
  if (!isPlatformApexHost() && !hostShop) {
    return <Abertura erro={t("shopLanding.errorTitle")} tentar={() => window.location.reload()} />;
  }

  const effectiveShop = hostShop || (isPlatformApexHost() ? shop : undefined);
  const daLoja = !hostShop || !shop || shop === hostShop;

  return (
    <ArenaApp
      key={JSON.stringify([
        effectiveShop,
        daLoja && barber,
        daLoja && equipe,
        daLoja && searchTurno,
        daLoja && service,
        daLoja && day,
        daLoja && time,
      ])}
      directBarberSlug={daLoja && !searchTurno && !equipe ? barber : undefined}
      initialStaffSlug={daLoja && equipe && !searchTurno ? barber : undefined}
      escolhaPublica={daLoja && searchTurno && barber ? { barber, turno: searchTurno } : undefined}
      directShopSlug={effectiveShop}
      promptJoin={Boolean(join)}
      initialTab={initialTabFor(tab, daLoja && Boolean(barber || service || day))}
      initialService={daLoja && emDominioDeLoja() ? service : undefined}
      initialDay={daLoja ? day : undefined}
      initialSlot={daLoja && day && time ? { day, time } : undefined}
      focusWhatsapp={focus === "whatsapp"}
      focusGroup={focus === "grupo"}
      focusReservationToken={daLoja ? reserva : undefined}
      accessNotice={aviso}
    />
  );
}
