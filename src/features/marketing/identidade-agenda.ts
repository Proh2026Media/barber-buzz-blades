export function assinaturaDaAgenda(loja: string, logo: string | null, nome: string) {
  return loja === "externabarbearia" &&
    nome.trim().toLowerCase() === "externa barbearia" &&
    logo?.includes("/a5c2b03b-1e30-4446-b013-8cb8a9d8c447/logo?v=1791047183369")
    ? "/images/agenda-externa/marca.png"
    : null;
}
