// Proteção global de formulários e campos preenchidos em páginas atuais e futuras.
// Sem storage, clone de formulário, FormData ou retenção de senhas/códigos.
type CampoNativo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type Campo = CampoNativo | HTMLElement;

const seletorNativo = "input:not([type=hidden]):not([type=search]),textarea,select";
const seletorEditavel = '[contenteditable="true"],[contenteditable=""]';
const seletorAriaFormulario = [
  'form [role="switch"]',
  'form [role="checkbox"]',
  'form [role="radio"]',
  '[data-refresh-form] [role="switch"]',
  '[data-refresh-form] [role="checkbox"]',
  '[data-refresh-form] [role="radio"]',
].join(",");
const seletor = `${seletorNativo},${seletorEditavel},${seletorAriaFormulario}`;

function nativo(el: Campo): el is CampoNativo {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  );
}

function sigiloso(el: Campo) {
  if (!nativo(el)) return false;
  return (
    el.type === "password" ||
    /senha|passw|pin|otp|codig|código|token/i.test(el.name + " " + el.id) ||
    /password|one-time-code|cc-/.test(el.autocomplete)
  );
}

function automatico(el: Campo) {
  if (!nativo(el)) return false;
  try {
    return el.matches(":autofill");
  } catch {
    return false;
  }
}

function valor(el: Campo): string {
  if (!nativo(el)) {
    if (el.isContentEditable) return el.textContent ?? "";
    return el.getAttribute("aria-checked") ?? "";
  }
  if (el instanceof HTMLSelectElement && el.multiple) {
    return JSON.stringify([...el.selectedOptions].map((o) => o.value).sort());
  }
  if (el instanceof HTMLInputElement) {
    if (el.type === "file") return el.files?.length ? "arquivo" : "";
    if (el.type === "checkbox" || el.type === "radio") return String(el.checked);
  }
  return sigiloso(el) ? (el.value ? "preenchido" : "") : el.value;
}

export function vigiar() {
  let versao = 0;
  let iniciais = new WeakMap<Campo, string>();
  let tocados = new WeakSet<Campo>();

  function campos() {
    return [...document.querySelectorAll<Campo>(seletor)].filter(
      (c) => !c.closest("[data-refresh-filter],[data-refresh-managed],[data-refresh-dialog]"),
    );
  }

  function observar() {
    for (const el of campos()) {
      if (
        !tocados.has(el) &&
        !automatico(el) &&
        (!iniciais.has(el) || el !== document.activeElement)
      ) {
        iniciais.set(el, valor(el));
      }
    }
  }

  function reiniciarBase() {
    versao++;
    iniciais = new WeakMap<Campo, string>();
    tocados = new WeakSet<Campo>();
    observar();
  }

  observar();
  const observer = new MutationObserver(observar);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["value", "checked", "aria-checked"],
  });

  const ctl = new AbortController();
  for (const type of ["input", "change", "beforeinput", "compositionstart"]) {
    document.addEventListener(
      type,
      (e) => {
        if (
          !(e.target instanceof Element) ||
          e.target.closest("[data-refresh-dialog],[data-refresh-filter]")
        ) {
          return;
        }
        versao++;
        const alvo = e.target.closest<Campo>(seletor);
        if (alvo && !alvo.closest("[data-refresh-managed]")) {
          tocados.add(alvo);
        }
      },
      { capture: true, signal: ctl.signal },
    );
  }

  document.addEventListener(
    "click",
    (e) => {
      if (
        !(e.target instanceof Element) ||
        e.target.closest("[data-refresh-dialog],[data-refresh-filter]")
      ) {
        return;
      }
      const ariaCampo = e.target.closest<HTMLElement>(seletorAriaFormulario);
      if (ariaCampo && !ariaCampo.closest("[data-refresh-managed]")) {
        if (!iniciais.has(ariaCampo)) iniciais.set(ariaCampo, valor(ariaCampo));
        tocados.add(ariaCampo);
        versao++;
      }
    },
    { capture: true, signal: ctl.signal },
  );

  function sujo(el: Campo) {
    if (nativo(el) && (el.type === "file" || sigiloso(el))) return !!valor(el);
    return (
      (tocados.has(el) || automatico(el) || iniciais.has(el)) &&
      valor(el) !== (iniciais.get(el) ?? "")
    );
  }

  return {
    edicao: () => campos().some(sujo),
    conferir: () => {
      const antes = campos().map((el) => ({ el, atual: valor(el) }));
      return () =>
        campos().length === antes.length &&
        antes.every(({ el, atual }) => el.isConnected && valor(el) === atual);
    },
    versao: () => versao,
    reiniciarBase,
    // Não disparar change, blur ou submit. O estado React é renovado pela recarga da vista.
    preparar: () => {
      const lista = campos().filter((el) => nativo(el) && sujo(el)) as CampoNativo[];
      const plano = lista.map((el) => {
        const inicio = sigiloso(el) || el.type === "file" ? "" : (iniciais.get(el) ?? "");
        if (el instanceof HTMLSelectElement) {
          if (!el.multiple && ![...el.options].some((o) => o.value === inicio)) {
            return () => {};
          }
          if (el.multiple) {
            const opcoes = JSON.parse(inicio || "[]") as string[];
            return () => {
              for (const o of el.options) o.selected = opcoes.includes(o.value);
            };
          }
        }
        return () => {
          if (el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox")) {
            el.checked = inicio === "true";
          } else {
            el.value = inicio;
          }
        };
      });
      return () => {
        plano.forEach((restaurar) => restaurar());
      };
    },
    parar: () => {
      ctl.abort();
      observer.disconnect();
    },
  };
}
