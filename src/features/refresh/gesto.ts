export const limite = 100;

export function sobreposto() {
  const camada = [
    "dialog[open]",
    "[role=dialog]",
    "[role=alertdialog]",
    "[aria-modal=true]",
    "[role=listbox]",
    "[role=menu]",
    "[data-radix-popper-content-wrapper]",
    "[data-refresh-ignore][data-state=open]",
  ].join(",");

  return [...document.querySelectorAll<HTMLElement>(camada)].some(
    (n) => !n.closest("[hidden],[aria-hidden=true]") && n.getClientRects().length > 0,
  );
}

type Inicio = { x: number; y: number; id: number; el: Element; dist: number };

export function acompanhar(
  mostrar: (dist: number) => void,
  soltou: () => void,
  livre: () => boolean,
) {
  return observar(mostrar, soltou, livre, limite, sobreposto);
}

// Também executado no documento isolado do manual. Só depende dos argumentos e do navegador.
function observar(
  mostrar: (dist: number) => void,
  soltou: () => void,
  livre: () => boolean,
  limite: number,
  sobreposto: () => boolean,
) {
  // Links e botões comuns aceitam o gesto vertical. Campos, seletores e superfícies de
  // desenho continuam donos do toque. O arrasto lateral e as bordas do aparelho são nativos.
  const interativo =
    "input,textarea,select,option,label,video,audio,iframe,canvas,[contenteditable],[draggable=true],[role=slider],[role=combobox],[data-refresh-ignore]";

  function noTopo(el: Element) {
    if (
      !el.isConnected ||
      window.scrollY > 0 ||
      document.documentElement.scrollTop > 0 ||
      document.body.scrollTop > 0 ||
      Math.abs((window.visualViewport?.scale ?? 1) - 1) > 0.01 ||
      sobreposto() ||
      window.getSelection()?.isCollapsed === false
    ) {
      return false;
    }

    for (const main of document.querySelectorAll<HTMLElement>("main, [data-rolagem-pagina]")) {
      if (main.getClientRects().length > 0 && main.scrollTop > 0) return false;
    }

    for (let p: Element | null = el; p; p = p.parentElement) {
      if (p.scrollTop > 0) return false;
      const css = getComputedStyle(p);
      if (css.touchAction === "none" || css.touchAction === "pan-x") return false;
    }

    return true;
  }

  let inicio: Inicio | null = null;

  function cancelar() {
    if (inicio) mostrar(0);
    inicio = null;
  }

  function comecar(e: TouchEvent) {
    cancelar();
    const el = e.composedPath()[0];
    if (
      !livre() ||
      e.defaultPrevented ||
      e.touches.length !== 1 ||
      !(el instanceof Element) ||
      el.closest(interativo) ||
      !noTopo(el)
    ) {
      return;
    }
    const { clientX: x, clientY: y, identifier: id } = e.touches[0];
    if (x < 20 || x > window.innerWidth - 20) return;
    inicio = { x, y, id, el, dist: 0 };
  }

  function mover(e: TouchEvent) {
    if (!inicio) return;
    const t = e.touches[0];
    if (
      !livre() ||
      e.defaultPrevented ||
      !e.cancelable ||
      e.touches.length !== 1 ||
      t.identifier !== inicio.id ||
      !noTopo(inicio.el)
    ) {
      return cancelar();
    }
    const dy = t.clientY - inicio.y;
    const dx = Math.abs(t.clientX - inicio.x);
    if (dy < 0 || dx > Math.max(6, dy * 0.65) || (inicio.dist >= limite && dy < inicio.dist - 10)) {
      return cancelar();
    }
    inicio.dist = dy;
    // No WebKit, deixar o primeiro deslocamento vertical passar pode entregar
    // a sequência ao navegador antes do segundo touchmove.
    if (dy > 0 && dy > dx && e.cancelable) e.preventDefault();
    mostrar(dy < 5 ? 0 : dy);
  }

  function fim(e: TouchEvent) {
    if (!inicio) return;
    const t = e.changedTouches[0];
    const ok =
      !!t &&
      !e.defaultPrevented &&
      e.touches.length === 0 &&
      t.identifier === inicio.id &&
      inicio.dist >= limite &&
      t.clientY - inicio.y >= limite &&
      Math.abs(t.clientX - inicio.x) <= (t.clientY - inicio.y) * 0.65 &&
      noTopo(inicio.el) &&
      livre();
    if (inicio.dist >= 5 && e.cancelable) e.preventDefault();
    cancelar();
    if (ok) soltou();
  }

  const ctl = new AbortController();
  const { signal } = ctl;
  window.addEventListener("touchstart", comecar, { passive: true, signal });
  window.addEventListener("touchmove", mover, { passive: false, signal });
  window.addEventListener("touchend", fim, { passive: false, signal });
  window.addEventListener("touchcancel", cancelar, { signal });
  window.addEventListener("blur", cancelar, { signal });
  window.addEventListener(
    "scroll",
    () => {
      if (inicio && !noTopo(inicio.el)) cancelar();
    },
    { signal, capture: true },
  );
  window.addEventListener("hashchange", cancelar, { signal });
  window.addEventListener("popstate", cancelar, { signal, capture: true });
  document.addEventListener("visibilitychange", cancelar, { signal });

  return {
    cancelar,
    parar: () => {
      cancelar();
      ctl.abort();
    },
  };
}

/** O iframe do manual tem origem opaca. Repasse somente a distância e o fim
 * do gesto, nunca a sessão ou o conteúdo do quadro. */
export function gestoDoManual(origem: string) {
  return `<script>(function(){
    const avisar = (gesto) => parent.postMessage({ tipo:"gesto-manual", gesto }, ${JSON.stringify(origem)});
    (${observar.toString()})(avisar,()=>avisar("atualizar"),()=>true,${limite},${sobreposto.toString()});
  })();</script>`;
}
