import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { requireRole } from "@/lib/auth/guards";
import { isPlatformApexHost } from "@/lib/shop/host";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/kit-da-marca")({
  ssr: false,
  beforeLoad: async () => {
    if (!isPlatformApexHost()) throw redirect({ to: "/", replace: true });
    await requireRole("/kit-da-marca", ["platform_admin"]);
  },
  component: KitDaMarca,
});

function KitDaMarca() {
  const { t } = useI18n();
  const quadro = useRef<HTMLIFrameElement>(null);
  const [capitulo, selecionar] = useState("identidade");
  const [html, carregar] = useState("");
  const [falha, sinalizar] = useState(false);
  const [tentativa, repetir] = useState(0);

  useEffect(() => {
    let ativo = true;
    carregar("");
    sinalizar(false);
    void supabase.rpc("ler_manual_da_marca", { p_capitulo: capitulo }).then(({ data, error }) => {
      if (!ativo) return;
      if (error || !data) sinalizar(true);
      else carregar(data);
    });
    function navegar(evento: MessageEvent) {
      if (evento.source !== quadro.current?.contentWindow) return;
      if (evento.data === "cantos" || evento.data === "identidade") selecionar(evento.data);
    }
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_OUT") window.location.replace("/platform");
    });
    window.addEventListener("message", navegar);
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
      window.removeEventListener("message", navegar);
    };
  }, [capitulo, tentativa]);

  if (falha) return <button onClick={() => repetir(tentativa + 1)}>{t("common.retry")}</button>;
  return (
    <iframe
      ref={quadro}
      title="Brand Kit Aurset"
      className="block h-dvh w-full border-0"
      sandbox="allow-scripts allow-popups"
      referrerPolicy="no-referrer"
      srcDoc={html}
    />
  );
}
