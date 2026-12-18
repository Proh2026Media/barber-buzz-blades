import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { observeSession } from "./observe-session";

/** Só informa a identidade. Uma leitura inicial atrasada não pode restaurar a conta anterior. */
export function observeViewer(change: (id: string | null, event?: AuthChangeEvent) => void) {
  return observeSession(supabase.auth, (session, event) =>
    change(session?.user?.id ?? null, event),
  );
}

/** Sessão viva das janelas de entrada; a referência também protege ações antes do render. */
export function useAuthSession(disabled = false) {
  const [snapshot, setSnapshot] = useState<{ session: Session | null; loading: boolean }>({
    session: null,
    loading: true,
  });
  const currentSession = useRef<Session | null>(null);
  const [readVersion, setReadVersion] = useState(0);
  const retry = useCallback(() => setReadVersion((version) => version + 1), []);

  useEffect(() => {
    currentSession.current = null;
    setSnapshot({ session: null, loading: true });
    if (disabled) return;
    const stop = observeSession(supabase.auth, (session) => {
      currentSession.current = session;
      // Alguns eventos mantêm o objeto da sessão: o invólucro novo também atualiza a tela.
      setSnapshot({ session, loading: false });
    });
    return () => {
      stop();
      currentSession.current = null;
    };
  }, [disabled, readVersion]);

  return {
    session: disabled ? null : snapshot.session,
    currentSession,
    loading: !disabled && snapshot.loading,
    retry,
  };
}
