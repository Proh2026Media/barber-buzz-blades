export const limite = 100;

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

export function sobreposto() {
  return [...document.querySelectorAll<HTMLElement>(camada)].some(
    (n) => !n.closest("[hidden],[aria-hidden=true]") && n.getClientRects().length > 0,
  );
}

const interativo =
  "input,textarea,select,option,label,button,a,video,audio,iframe,canvas,[contenteditable],[draggable=true],[role=button],[role=slider],[role=combobox],[aria-roledescription=carousel],[data-refresh-ignore],[data-radix-scroll-area-viewport]";

function noTopo(el: Element) {
  if (
    !el.isConnected ||
    window.scrollY > 0 ||
    document.documentElement.scrollTop > 0 ||
    document.body.scrollTop > 0 ||
    (window.visualViewport?.scale ?? 1) !== 1 ||
    sobreposto() ||
    window.getSelection()?.isCollapsed === false
  ) {
    return false;
  }

  for (const main of document.querySelectorAll<HTMLElement>("main")) {
    if (main.getClientRects().length > 0 && main.scrollTop > 0) return false;
  }

  for (let p: Element | null = el; p; p = p.parentElement) {
    if (p.scrollTop > 0) return false;
    const css = getComputedStyle(p);
    if (p.scrollWidth > p.clientWidth + 1 && /(auto|scroll)/.test(css.overflowX)) return false;
    if (css.touchAction === "none" || css.touchAction === "pan-x") return false;
  }

  return true;
}

type Inicio = { x: number; y: number; id: number; el: Element; dist: number };

export function acompanhar(
  mostrar: (dist: number) => void,
  soltou: () => void,
  livre: () => boolean,
) {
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
    if (dy < 5) {
      mostrar(0);
      return;
    }
    e.preventDefault();
    mostrar(dy);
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
    cancelar();
    if (ok) soltou();
  }

  const ctl = new AbortController();
  const { signal } = ctl;
  window.addEventListener("touchstart", comecar, { passive: true, signal });
  window.addEventListener("touchmove", mover, { passive: false, signal });
  window.addEventListener("touchend", fim, { signal });
  window.addEventListener("touchcancel", cancelar, { signal });
  window.addEventListener("blur", cancelar, { signal });
  window.addEventListener("scroll", cancelar, { signal, capture: true });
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
