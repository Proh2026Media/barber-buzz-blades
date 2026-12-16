"""Prévia local da agenda. Recarregar a página lê os arquivos editados."""
import argparse
import base64
import hashlib
from ipaddress import IPv4Address
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

RAIZ = Path(__file__).resolve().parent
FONTE = RAIZ / "fonte"
MIDIA = RAIZ / "midia"
FONTES = RAIZ / "fontes"
TESTES = {"rolagem.html", "margens.html", "matriz.html", "referencia.css"}
BASE = "ee9a649682611d719aafc4147f833a3cbdac73d768783a794db4b171ac5538b5"


def embutir(arquivo):
    tipos = {".woff2": "font/woff2", ".webp": "image/webp",
             ".png": "image/png", ".svg": "image/svg+xml"}
    dados = base64.b64encode(arquivo.read_bytes()).decode("ascii")
    return f"data:{tipos[arquivo.suffix]};base64,{dados}"


def fontes():
    css = ""
    for familia, peso in [("Inter", "100 900"), ("Instrument", "400 700")]:
        arquivo, = FONTES.glob(f"{familia.lower()}-*.woff2")
        css += (f"@font-face{{font-family:{familia};font-weight:{peso};"
                f'font-display:swap;src:url("{embutir(arquivo)}") format("woff2")}}\n')
    return css


def ler(nome):
    return (FONTE / nome).read_text(encoding="utf-8")


def montar():
    fotos = {p.stem: embutir(p) for p in sorted(MIDIA.iterdir())
             if p.name != "retratos.webp" and p.suffix in (".webp", ".png", ".svg")}
    licencas = "\n".join(p.read_text(encoding="utf-8") for p in sorted(FONTES.glob("*.txt")))
    css = fontes() + ler("agenda.css") + "\n/*" + licencas + "*/"
    retratos = embutir(MIDIA / "retratos.webp")
    css += f'\n.ficticio{{background-image:url("{retratos}")}}'
    codigo = "\n".join(map(ler, ("textos.js", "exemplos.js", "aviso.js")))
    codigo += "\nfunction montarLoja(loja,sinal,linguaInicial,temaInicial){\n"
    codigo += "\n".join(map(ler, ("horarios.js", "ordem.js", "agenda.js")))
    codigo += "\n}\ndemonstrar(1);"
    if "</script" in codigo.lower():
        raise ValueError("Fechamento de script inesperado no código da agenda.")
    pagina = ler("pagina.html").rstrip("\n")
    return (pagina.replace("@css@", css).replace("@photos@", json.dumps(fotos))
            .replace("@code@", codigo).encode("utf-8"))


class Previa(BaseHTTPRequestHandler):
    def do_GET(self):
        caminho = urlsplit(self.path).path
        tipo = "text/html"
        if caminho in ("/", "/index.html"):
            dados = montar()
        elif caminho[1:] in TESTES:
            dados = (RAIZ / "testes" / caminho[1:]).read_bytes()
            if caminho.endswith(".css"):
                tipo = "text/css"
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", tipo + "; charset=utf-8")
        self.send_header("Content-Length", str(len(dados)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(dados)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--conferir", action="store_true", help="comparar com a prévia aprovada e sair")
    parser.add_argument("--porta", type=int, default=8787)
    parser.add_argument("--endereco", type=IPv4Address, default="127.0.0.1",
                        help="IPv4 da interface local que receberá as conexões")
    args = parser.parse_args()
    if not args.endereco.is_private or args.endereco.is_unspecified:
        parser.error("Use o endereço privado da interface local.")
    if args.conferir:
        atual = hashlib.sha256(montar()).hexdigest()
        print(atual)
        if atual != BASE:
            raise SystemExit("A prévia difere da referência aprovada da agenda.")
    else:
        with ThreadingHTTPServer((str(args.endereco), args.porta), Previa) as servidor:
            print(f"Prévia em http://{args.endereco}:{servidor.server_port}/  (Ctrl+C para sair)", flush=True)
            try:
                servidor.serve_forever()
            except KeyboardInterrupt:
                pass
