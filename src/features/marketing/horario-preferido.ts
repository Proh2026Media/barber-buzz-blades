// Uma visita por data local. O chamador filtra conta, loja e atendimentos concluídos.
export function horarioPreferido(inicios: string[], hoje: string, fuso: string) {
  const formato = new Intl.DateTimeFormat("sv-SE", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const dias = new Map<string, number>();
  for (const inicio of inicios) {
    const instante = new Date(inicio);
    if (!Number.isFinite(+instante)) continue;
    const p = Object.fromEntries(formato.formatToParts(instante).map((v) => [v.type, v.value]));
    const dia = [p.year, p.month, p.day].join("-");
    if (dia >= hoje) continue;
    dias.set(dia, Math.min(dias.get(dia) ?? 1440, Number(p.hour) * 60 + Number(p.minute)));
  }
  const amostra = [...dias.keys()]
    .sort()
    .reverse()
    .slice(0, 10)
    .map((d) => dias.get(d)!)
    .sort((a, b) => a - b);
  if (amostra.length < 3) return null;
  const i = Math.floor(amostra.length / 2);
  const centro = amostra.length % 2 ? amostra[i] : (amostra[i - 1] + amostra[i]) / 2;
  const proximas = amostra.filter((m) => Math.abs(m - centro) <= 30).length;
  return proximas >= 3 && proximas > amostra.length / 2 ? centro : null;
}
