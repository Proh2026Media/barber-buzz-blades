import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useRouterState } from "@tanstack/react-router";
import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { RefreshCw } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { observeViewer } from "@/lib/auth/use-auth-session";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { vigiar } from "./campos";
import { confirmarRede } from "./conexao";
import { acompanhar, limite, sobreposto } from "./gesto";
import {
  Contexto,
  GestoDoQuadro,
  EmAviso,
  LimparLeitura,
  Reinicio,
  fotografia,
  leiturasAtivas,
  type Aplicar,
  type Registro,
} from "./registro";
import "./atualizar.css";

const useClientEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const Acao = createContext(() => {});

export function BotaoAtualizar({ reserva = false }: { reserva?: boolean }) {
  const acao = useContext(Acao);
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={acao}
      title={t("refresh.button")}
      aria-label={t("refresh.button")}
      className={reserva ? "atualizar-reserva" : "atualizar-acao app-icon-button"}
    >
      <RefreshCw size={19} aria-hidden />
      {reserva && t("refresh.button")}
    </button>
  );
}

function origem() {
  const el = document.activeElement;
  const texto = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el : null;
  const a = texto?.selectionStart;
  const b = texto?.selectionEnd;
  const top = window.scrollY;
  const main = document.querySelector("main");
  const y = main?.scrollTop;
  return () => {
    const alvo =
      el instanceof HTMLElement && el !== document.body && el.isConnected
        ? el
        : document.querySelector<HTMLElement>("main h1,main h2,h1,main");
    if (alvo) {
      if (!alvo.matches("input,textarea,button,select,a,[tabindex]")) alvo.tabIndex = -1;
      alvo.focus({ preventScroll: true });
      if (alvo === texto && a != null && b != null) texto.setSelectionRange(a, b);
    }
    if (main && y !== undefined) main.scrollTop = y;
    window.scrollTo(window.scrollX, top);
  };
}

type Aviso = {
  foto: ReturnType<typeof fotografia>;
  agendando: boolean;
  documento: boolean;
  versao: number;
  rota: string;
  sessao: string | null;
};

type Fase = "lendo" | null;

function pendente(client: ReturnType<typeof useQueryClient>) {
  return (
    client.isMutating() > 0 ||
    !!document.querySelector("[aria-busy=true]:not([data-refresh-dialog] *)") ||
    // Um endereço com um código de retorno de uso único não pode ser repetido.
    (/^\/auth\/(retorno|google-apps|mercado-pago)\/?$/.test(location.pathname) &&
      new URLSearchParams(location.search).has("code"))
  );
}

export function AtualizarPagina({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const router = useRouter();
  const rotaAtual = useRouterState({ select: (s) => s.location.href });

  const [registro] = useState<Registro>(() => new Set());
  const [dist, puxar] = useState(0);
  const [mensagem, informar] = useState<MessageKey | null>(null);
  const [fase, mudar] = useState<Fase>(null);
  const [aviso, exibir] = useState<Aviso | null>(null);
  const [pagina, redesenhar] = useState(0);
  const [versao, reiniciar] = useState(0);

  const campos = useRef<ReturnType<typeof vigiar> | null>(null);
  const gesto = useRef<ReturnType<typeof acompanhar> | null>(null);
  const aberto = useRef<Aviso | null>(null);
  const trava = useRef<AbortController | null>(null);
  const restaurar = useRef<ReturnType<typeof origem> | null>(null);
  const voltando = useRef<string | null>(null);
  const sessaoRef = useRef<string | null>(null);
  const rotaRef = useRef(rotaAtual);
  const ativo = useRef(false);
  const pedir = useRef((_historico = false, _documento = false) => {});
  const aposFechar = useRef<(() => void) | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const permanecer = useRef<HTMLButtonElement>(null);
  const marcador = useRef("");

  const limparLeitura = useCallback(() => {
    if (!aberto.current) {
      informar((m) => (m === "refresh.done" || m === "refresh.failed" ? null : m));
    }
  }, []);

  function protegerFoco() {
    permanecer.current?.focus({ preventScroll: true });
    if (caixa.current) caixa.current.scrollTop = 0;
  }

  useClientEffect(() => {
    if (!aviso) return;
    protegerFoco();
    const prender = (e: FocusEvent) => {
      if (!caixa.current || !(e.target instanceof HTMLElement)) return;
      if (!caixa.current.contains(e.target)) {
        e.stopPropagation();
        protegerFoco();
        return;
      }
      const el = e.target;
      const box = caixa.current;
      const r = el.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (r.top < b.top + 8) box.scrollTop += r.top - b.top - 8;
      if (r.bottom > b.bottom - 8) box.scrollTop += r.bottom - b.bottom + 8;
    };
    document.addEventListener("focusin", prender, true);
    return () => document.removeEventListener("focusin", prender, true);
  }, [aviso, mensagem, fase]);

  const acao = useCallback(() => pedir.current(), []);
  const atualizarDocumento = useCallback(() => pedir.current(false, true), []);
  const livre = useCallback(
    () => !voltando.current && !aberto.current && !trava.current && ativo.current,
    [],
  );

  const receberDoQuadro = useCallback(
    (valor: number | "atualizar") => {
      if (!livre() || sobreposto() || window.scrollY > 0) return puxar(0);
      if (valor === "atualizar") atualizarDocumento();
      else if (Number.isFinite(valor)) puxar(Math.min(limite, Math.max(0, valor)));
    },
    [livre, atualizarDocumento],
  );

  const fechar = useCallback((voltar = true) => {
    if (!aberto.current) return;
    aberto.current = null;
    informar((atual) => (atual === "refresh.pending" ? null : atual));
    exibir(null);
    trava.current?.abort();
    if (voltar && history.state?.aursetRefresh === true) {
      voltando.current = location.href;
      history.back();
    }
  }, []);

  const cancelarContexto = useCallback(() => {
    aposFechar.current = null;
    gesto.current?.cancelar();
    puxar(0);
    trava.current?.abort();
    fechar(false);
    informar(null);
    if (typeof window !== "undefined") {
      requestAnimationFrame(() => {
        if (ativo.current) campos.current?.reiniciarBase();
      });
    }
  }, [fechar]);

  // Cancela imediatamente qualquer gesto ou espera ao mudar de rota/loja.
  useClientEffect(() => {
    if (rotaRef.current === rotaAtual) return;
    rotaRef.current = rotaAtual;
    cancelarContexto();
  }, [rotaAtual, cancelarContexto]);

  // Cancela imediatamente qualquer gesto ou espera ao mudar de sessão/conta.
  useEffect(() => {
    return observeViewer((proximoId, event) => {
      const trocou =
        proximoId !== sessaoRef.current || event === "SIGNED_IN" || event === "SIGNED_OUT";
      sessaoRef.current = proximoId;
      if (trocou) cancelarContexto();
    });
  }, [cancelarContexto]);

  useClientEffect(() => {
    ativo.current = true;
    campos.current = vigiar();
    gesto.current = acompanhar(puxar, atualizarDocumento, livre);

    const voltar = (e: PopStateEvent) => {
      gesto.current?.cancelar();
      const mesmaTela = voltando.current === location.href;
      voltando.current = null;
      const executarDepois = aposFechar.current;
      aposFechar.current = null;
      if (mesmaTela) {
        e.stopImmediatePropagation();
        executarDepois?.();
        return;
      }
      if (
        e.state?.aursetRefresh === true &&
        marcador.current === location.href &&
        !aberto.current
      ) {
        e.stopImmediatePropagation();
        pedir.current(true, e.state.aursetDocumento === true);
        if (!aberto.current) {
          voltando.current = location.href;
          history.back();
        }
        return;
      }
      if (aberto.current && location.href === aberto.current.rota) {
        e.stopImmediatePropagation();
        fechar(false);
      } else {
        trava.current?.abort();
        fechar(false);
      }
    };

    const sair = () => {
      aposFechar.current = null;
      voltando.current = null;
      gesto.current?.cancelar();
      trava.current?.abort();
      fechar(false);
    };

    const restaurarPagina = (evento: PageTransitionEvent) => {
      if (!evento.persisted) return;
      trava.current = null;
      mudar(null);
      cancelarContexto();
    };
    window.addEventListener("pageshow", restaurarPagina);
    window.addEventListener("popstate", voltar, true);
    window.addEventListener("pagehide", sair);
    document.documentElement.classList.add("gesto-aurset");

    return () => {
      ativo.current = false;
      gesto.current?.parar();
      gesto.current = null;
      campos.current?.parar();
      campos.current = null;
      trava.current?.abort();
      document.documentElement.classList.remove("gesto-aurset");
      window.removeEventListener("pageshow", restaurarPagina);
      window.removeEventListener("popstate", voltar, true);
      window.removeEventListener("pagehide", sair);
    };
  }, [atualizarDocumento, livre, fechar, cancelarContexto]);

  useClientEffect(() => {
    if (!mensagem || aviso) return;
    const timer = setTimeout(() => informar(null), mensagem === "refresh.done" ? 3500 : 6500);
    return () => clearTimeout(timer);
  }, [mensagem, aviso]);

  function recusar() {
    informar(!navigator.onLine ? "refresh.offline" : "refresh.pending");
  }

  async function executar(a: Aviso, modo: "descartar" | "ler") {
    if (trava.current || (modo !== "ler" && aberto.current !== a)) return;
    const foto = a.foto;
    const intacto = campos.current?.conferir();
    const original = () =>
      location.href === a.rota &&
      sessaoRef.current === a.sessao &&
      foto.mesmoContexto() &&
      a.versao === campos.current?.versao();

    if (!original() || !foto.mesmaEdicao()) {
      fechar();
      informar("refresh.changed");
      return;
    }
    if (pendente(client) || foto.ocupado() || (!a.documento && !navigator.onLine)) return recusar();

    // Puxar recarrega o documento da URL atual, incluindo a rota, os filtros e a
    // versão dos arquivos. O botão de leitura interna conserva o fluxo sem navegação.
    if (a.documento) {
      let redeLocal = false;
      if (!navigator.onLine) {
        const teste = new AbortController();
        trava.current = teste;
        mudar("lendo");
        const timer = window.setTimeout(() => teste.abort(), 3000);
        redeLocal = await confirmarRede(teste.signal);
        window.clearTimeout(timer);
        if (trava.current !== teste) return;
        trava.current = null;
        if (!ativo.current) return;
        mudar(null);
        if (!original() || (modo === "descartar" && aberto.current !== a)) return;
        if (!redeLocal) return recusar();
      }
      const recarregar = () => {
        if (!ativo.current || trava.current || !original() || !foto.mesmaEdicao()) {
          informar("refresh.changed");
          return;
        }
        if ((!navigator.onLine && !redeLocal) || pendente(client) || foto.ocupado())
          return recusar();
        trava.current = new AbortController();
        mudar("lendo");
        try {
          window.location.reload();
        } catch {
          trava.current = null;
          mudar(null);
          informar("refresh.failed");
        }
      };
      if (aberto.current && history.state?.aursetRefresh === true) {
        // Retire a entrada temporária do diálogo antes do reload, sem voltar de página.
        aposFechar.current = recarregar;
        fechar();
      } else {
        fechar(false);
        recarregar();
      }
      return;
    }

    const controle = new AbortController();
    const { signal } = controle;
    trava.current = controle;
    informar(null);
    const valido = () => !signal.aborted && ativo.current && original();

    try {
      if (aberto.current) protegerFoco();
      mudar("lendo");

      const leitoresAreas = foto.itens.flatMap((i) => (i.ler ? [i.ler] : []));
      const leitoresQueries = leiturasAtivas(client);
      const tarefas: Promise<Aplicar>[] = [
        ...leitoresAreas.map((ler) => ler(signal)),
        ...leitoresQueries.map((ler) => ler(signal)),
      ];

      // Invalida os loaders do roteador na rota atual sem mudar o endereço nem disparar mutações.
      const invalidarRoteador = router.invalidate().then((): Aplicar => () => {});

      let timeout: number | undefined;
      const [aplicar] = await Promise.race([
        Promise.all([Promise.all(tarefas), invalidarRoteador]),
        new Promise<never>((_, reject) => {
          timeout = window.setTimeout(() => reject(Error("refresh-timeout")), 15000);
        }),
      ]).finally(() => window.clearTimeout(timeout));

      if (signal.aborted) return;

      if (
        !valido() ||
        aplicar.some((fn) => fn.vigente?.() === false) ||
        (modo === "descartar" && intacto && !intacto()) ||
        !foto.mesmaEdicao() ||
        (modo !== "descartar" && campos.current?.edicao()) ||
        (modo === "ler" && sobreposto())
      ) {
        fechar();
        informar("refresh.changed");
        return;
      }

      if (!navigator.onLine || foto.ocupado() || pendente(client)) {
        recusar();
        return;
      }

      if (modo === "descartar") {
        const restaurarComuns = campos.current?.preparar();
        restaurarComuns?.();
        foto.alterados.forEach((d) => d.descartar?.());
        reiniciar((v) => v + 1);
      }

      aplicar.forEach((fn) => fn());

      // Remonta a rota atual para renovar páginas baseadas em useEffect (atuais e futuras)
      // mantendo a mesma URL, loja e parâmetros.
      if (leitoresAreas.length === 0) {
        redesenhar((n) => n + 1);
      }

      requestAnimationFrame(() => {
        if (ativo.current) campos.current?.reiniciarBase();
      });

      fechar();
      informar("refresh.done");
    } catch {
      if (!signal.aborted && ativo.current) {
        informar(navigator.onLine ? "refresh.failed" : "refresh.offline");
      }
    } finally {
      controle.abort();
      trava.current = null;
      if (ativo.current) mudar(null);
    }
  }

  useClientEffect(() => {
    pedir.current = (historico = false, documento = false) => {
      if (!livre() || sobreposto()) return;
      const foto = fotografia(registro);
      if (!foto.mesmoContexto()) {
        informar("refresh.changed");
        return;
      }
      if (foto.ocupado() || pendente(client) || (!documento && !navigator.onLine)) return recusar();

      const legado = !!campos.current?.edicao();
      const a: Aviso = {
        foto,
        documento,
        rota: location.href,
        sessao: sessaoRef.current,
        versao: campos.current?.versao() ?? 0,
        agendando: foto.alterados.some((item) => item.agenda),
      };

      if (!legado && !foto.alterados.length) {
        if (!historico) void executar(a, "ler");
        return;
      }

      restaurar.current = origem();
      // O Voltar fecha só esta camada. Nenhum dado do formulário entra no histórico.
      try {
        marcador.current = location.href;
        if (!historico) {
          History.prototype.pushState.call(
            history,
            { ...history.state, aursetRefresh: true, aursetDocumento: documento },
            "",
          );
        }
      } catch {
        informar("refresh.failed");
        return;
      }
      aberto.current = a;
      informar(null);
      exibir(a);
    };
  });

  const somenteFechar = !!fase || mensagem === "refresh.pending";
  const status = fase === "lendo" ? "refresh.loading" : mensagem;

  return (
    <Contexto.Provider value={registro}>
      <Acao.Provider value={acao}>
        <Reinicio.Provider value={versao}>
          <EmAviso.Provider value={!!aviso}>
            <LimparLeitura.Provider value={limparLeitura}>
              <GestoDoQuadro.Provider value={receberDoQuadro}>
                <Fragment key={pagina}>{children}</Fragment>
              </GestoDoQuadro.Provider>
            </LimparLeitura.Provider>
          </EmAviso.Provider>
          <div className="atualizar-estado" role="status" aria-atomic="true">
            {dist > 0 ? (
              <>
                <RefreshCw
                  aria-hidden
                  size={19}
                  style={{ transform: "rotate(" + Math.min(1, dist / limite) * 270 + "deg)" }}
                />
                {t(dist >= limite ? "refresh.release" : "refresh.pull")}
              </>
            ) : !aviso && status ? (
              t(status)
            ) : null}
          </div>
          <AlertDialog
            open={!!aviso}
            onOpenChange={(v) => {
              if (!v) {
                fechar();
                informar(null);
              }
            }}
          >
            <AlertDialogContent
              data-refresh-dialog=""
              ref={caixa}
              onKeyDownCapture={(e) => {
                if (e.key !== "Tab") return;
                const opcoes = Array.from(
                  e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
                );
                if (!opcoes.length) return;
                e.preventDefault();
                e.stopPropagation();
                const atual = opcoes.indexOf(document.activeElement as HTMLButtonElement);
                opcoes[(atual + (e.shiftKey ? -1 : 1) + opcoes.length) % opcoes.length].focus({
                  preventScroll: true,
                });
              }}
              className="atualizar-janela rounded-2xl"
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                restaurar.current?.();
                restaurar.current = null;
              }}
            >
              <AlertDialogTitle>{t("refresh.title")}</AlertDialogTitle>
              <AlertDialogDescription role="status" aria-atomic="true">
                {aviso && status
                  ? t(status)
                  : t(aviso?.agendando ? "refresh.booking" : "refresh.loss")}
              </AlertDialogDescription>
              <div className="grid gap-2">
                <AlertDialogCancel ref={permanecer} className="atualizar-botao">
                  {t(somenteFechar ? "common.close" : "refresh.stay")}
                </AlertDialogCancel>
                {!somenteFechar && aviso && (
                  <button
                    type="button"
                    className="atualizar-botao atualizar-descartar"
                    disabled={somenteFechar}
                    onClick={() => void executar(aviso, "descartar")}
                  >
                    {t("refresh.discard")}
                  </button>
                )}
              </div>
            </AlertDialogContent>
          </AlertDialog>
        </Reinicio.Provider>
      </Acao.Provider>
    </Contexto.Provider>
  );
}
