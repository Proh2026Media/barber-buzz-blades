import { useEffect, useState } from "react";

function nowInZone(timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date());
  } catch {
    return new Date().toTimeString().slice(0, 5);
  }
}

export function useHoraNaLoja(fuso: string) {
  const [hora, setHora] = useState(() => nowInZone(fuso));
  useEffect(() => {
    setHora(nowInZone(fuso));
    const timer = window.setInterval(() => setHora(nowInZone(fuso)), 30_000);
    return () => window.clearInterval(timer);
  }, [fuso]);
  return hora;
}
