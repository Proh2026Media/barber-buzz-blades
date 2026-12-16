// Só substitui os arquivos anteriores da Externa. Uma nova foto cadastrada prevalece.
const retratos = new Map([
  ["tiago-capa-24bf0fa9f120d6fb.webp", "tiago"],
  ["tiago-perfil-694296aaf8725991.webp", "tiago"],
  ["ezequiel-capa-22cca8e7dda7b19e.webp", "ezequiel"],
  ["ezequiel-perfil-4f1b33d5136fcc63.webp", "ezequiel"],
]);

export function fotoDaAgenda(loja: string, foto: string | null) {
  if (!foto || loja !== "externabarbearia") return foto;
  const nome = retratos.get(foto.split("/").pop() ?? "");
  return nome ? `/images/agenda-externa/${nome}.webp` : foto;
}

export function assinaturaDaAgenda(loja: string, logo: string | null, nome: string) {
  return loja === "externabarbearia" &&
    nome.trim().toLowerCase() === "externa barbearia" &&
    logo?.includes("/a5c2b03b-1e30-4446-b013-8cb8a9d8c447/logo?v=1791047183369")
    ? "/images/agenda-externa/marca.png"
    : null;
}
