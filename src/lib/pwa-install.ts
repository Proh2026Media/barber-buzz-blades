import { createContext } from "react";
import { isAppleTouchDevice, isStandalone } from "./standalone.ts";

type Convite = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Acoes = { dispensar: () => void; instalar: () => Promise<void> };
export const ConviteDeInstalacao = createContext<Acoes | null>(null);

type Aplicativo = { platform?: string; id?: string; url?: string };

export function destaOrigem(app: Aplicativo, origem: string) {
  if (app.platform !== "webapp" || (!app.id && !app.url)) return false;
  try {
    if (app.id && new URL(app.id, origem).origin !== origem) return false;
    if (app.url) {
      const manifesto = new URL(app.url, origem);
      if (manifesto.origin !== origem || manifesto.pathname !== "/identidade/manifesto")
        return false;
      const dominio = manifesto.searchParams.get("dominio");
      if (dominio && dominio !== manifesto.hostname) return false;
    }
    return true;
  } catch {
    return false;
  }
}

// O aviso continua dispensado por 30 dias neste navegador e somente no domínio atual.
const chave = "arena:pwa-install-dismissed-until";
const duracao = 30 * 24 * 60 * 60 * 1000;

function dispensado() {
  try {
    return Number(localStorage.getItem(chave)) > Date.now();
  } catch {
    return false;
  }
}

/** Um convite real do navegador é necessário. A falta de um sinal de instalação
 * (em especial no Safari) não significa que a pessoa precise instalar o app. */
export function observarConvite(mostrar: (acoes: Acoes | null) => void) {
  let pedido: Convite | null = null;
  let revisao = 0;
  let encerrado = false;
  const modos = ["standalone", "minimal-ui", "window-controls-overlay"].map((modo) =>
    window.matchMedia?.(`(display-mode: ${modo})`),
  );
  function encerrar() {
    revisao++;
    encerrado = true;
    pedido = null;
    mostrar(null);
  }
  function dispensar() {
    encerrar();
    try {
      localStorage.setItem(chave, String(Date.now() + duracao));
    } catch {
      // Com armazenamento bloqueado, vale até fechar esta página.
    }
  }

  async function conferir() {
    if (encerrado) return;
    if (isStandalone() || modos.some((m) => m?.matches) || isAppleTouchDevice() || dispensado()) {
      encerrar();
      return;
    }
    if (!pedido) return;
    const atual = ++revisao;
    const navegador = navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Aplicativo[]>;
    };
    try {
      const apps = await navegador.getInstalledRelatedApps?.();
      if (atual !== revisao) return;
      if (apps?.some((app) => destaOrigem(app, location.origin))) {
        encerrar();
        return;
      }
    } catch {
      // Sem suporte à consulta, vale a oferta nativa recebida nesta página.
    }
    if (atual === revisao) mostrar(acoes);
  }

  function receber(evento: Event) {
    evento.preventDefault();
    if (encerrado) return;
    pedido = evento as Convite;
    void conferir();
  }
  function outraAba(e: StorageEvent) {
    if (e.key === chave && Number(e.newValue) > Date.now()) encerrar();
  }
  function aoVoltar() {
    if (document.visibilityState === "visible") void conferir();
  }
  const acoes = {
    dispensar,
    async instalar() {
      const atual = pedido;
      if (!atual || encerrado) return;
      encerrar();
      try {
        await atual.prompt();
        if ((await atual.userChoice).outcome === "accepted") dispensar();
      } catch {
        // O navegador pode ter descartado a oferta ou instalado em outra aba.
      }
    },
  };
  window.addEventListener("beforeinstallprompt", receber);
  window.addEventListener("appinstalled", dispensar);
  window.addEventListener("storage", outraAba);
  window.addEventListener("pageshow", conferir);
  document.addEventListener("visibilitychange", aoVoltar);
  for (const modo of modos) modo?.addEventListener?.("change", conferir);
  void conferir();
  return () => {
    revisao++;
    encerrado = true;
    window.removeEventListener("beforeinstallprompt", receber);
    window.removeEventListener("appinstalled", dispensar);
    window.removeEventListener("storage", outraAba);
    window.removeEventListener("pageshow", conferir);
    document.removeEventListener("visibilitychange", aoVoltar);
    for (const modo of modos) modo?.removeEventListener?.("change", conferir);
  };
}
