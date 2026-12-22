import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHost } from "@tanstack/react-start/server";
import { Abertura } from "@/components/Abertura";
import { useEffect, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { resolvePostAuthPath } from "@/lib/auth/session";
import {
  currentHostname,
  isPlatformApexHost,
  maybeRedirectToCanonical,
  resolveShopFromCurrentHost,
} from "@/lib/shop/host";
import { isStandalone } from "@/lib/standalone";
import { readPendingRelay } from "@/lib/auth/google-relay";
import { PlatformLanding } from "@/features/marketing/PlatformLanding";
import { ShopLanding } from "@/features/marketing/ShopLanding";
import { SignedInBar } from "@/features/marketing/SignedInBar";

type PanelHome = "/app" | "/shop" | "/platform" | "/gerencia/estabelecimentos";

type DestinoInicial = { to: PanelHome } | { to: "/auth"; search: { next: string; shop?: string } };

/** No domínio da loja, a vitrine também é o início de quem já entrou pelo ícone. */
async function destinoInicial(): Promise<DestinoInicial | null> {
  const pendente = isStandalone() ? readPendingRelay() : null;
  if (pendente) {
    return {
      to: "/auth",
      search: { next: pendente.next ?? "", ...(pendente.shop ? { shop: pendente.shop } : {}) },
    };
  }
  if (!isPlatformApexHost()) return null;
  try {
    const home = await resolvePostAuthPath();
    return home === "/auth" ? null : { to: home as PanelHome };
  } catch {
    return null;
  }
}

const dominioInicial = createIsomorphicFn()
  .server(
    () => getRequestHost({ xForwardedHost: true }).split(",")[0].trim().toLowerCase().split(":")[0],
  )
  .client(currentHostname);

export const Route = createFileRoute("/")({
  // SSR ligado para crawlers (verificação OAuth Google) lerem a landing e os links legais.
  beforeLoad: async () => {
    // A sessão fica no navegador: no servidor nunca há perfil (o IndexPage confere depois).
    if (typeof window === "undefined") return;
    const destino = await destinoInicial();
    if (destino) throw redirect({ ...destino, replace: true });
  },
  loader: () => dominioInicial(),
  component: IndexPage,
});

function IndexPage() {
  const dominioDoDocumento = Route.useLoaderData();
  const [destinoResolvido, setDestinoResolvido] = useState(false);
  // A primeira renderização precisa coincidir com o HTML. Depois, vale o endereço
  // aberto no navegador, mesmo se o proxy tiver repassado o domínio principal.
  const host = destinoResolvido ? currentHostname() : dominioDoDocumento;
  const shopHost = host && !isPlatformApexHost(host) ? host : null;
  const navigate = useNavigate();

  // Primeira carga vinda do servidor (ex.: app instalado abrindo "/"): o beforeLoad rodou sem
  // sessão e não roda de novo na hidratação. Aplica a mesma regra aqui.
  useEffect(() => {
    let active = true;
    void destinoInicial().then((destino) => {
      if (!active) return;
      if (destino) void navigate({ ...destino, replace: true });
      else setDestinoResolvido(true);
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  useEffect(() => {
    if (!shopHost) return;
    let atual = true;
    void resolveShopFromCurrentHost().then((loja) => {
      if (atual) maybeRedirectToCanonical(loja);
    });
    return () => {
      atual = false;
    };
  }, [shopHost]);

  return (
    <div className={destinoResolvido ? undefined : "entrada-pendente"}>
      <div className="entrada-espera">
        <Abertura />
      </div>
      <div className="entrada-publica">
        {shopHost ? (
          <ShopLanding key={shopHost} host={shopHost} topBar={<SignedInBar />} />
        ) : (
          <PlatformLanding />
        )}
      </div>
    </div>
  );
}
