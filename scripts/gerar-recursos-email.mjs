// Gera os PNGs pré-renderizados usados pelos leitores de e-mail sem suporte a SVG.
// Rodar a partir da raiz após mudar o catálogo. Sem rede, fontes externas ou credenciais.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { build } from "esbuild";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CalendarDays,
  Clock3,
  CalendarCheck2,
  CalendarSync,
  CalendarX2,
  BellRing,
  Mail,
  UserRoundPlus,
  KeyRound,
  ShieldCheck,
  MailPlus,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";
const require = createRequire(import.meta.url);
await initWasm(readFileSync(require.resolve("@resvg/resvg-wasm/index_bg.wasm")));
const dir = "public/email/icones";
mkdirSync(dir, { recursive: true });
const salvar = (nome, svg) => {
  if (!svg.includes("xmlns="))
    svg = svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
  const engine = new Resvg(svg, { fitTo: { mode: "width", value: 96 } });
  const desenho = engine.render();
  writeFileSync(dir + "/" + nome + ".png", desenho.asPng());
  desenho.free();
  engine.free();
};
const sinais = {
  data: CalendarDays,
  hora: Clock3,
  confirmado: CalendarCheck2,
  remarcado: CalendarSync,
  cancelado: CalendarX2,
  lembrete: BellRing,
  equipe: UserRoundPlus,
  aviso: Mail,
  acesso: KeyRound,
  cadastro: ShieldCheck,
  convite: MailPlus,
  senha: LockKeyhole,
  troca: RefreshCw,
};
for (const [nome, icone] of Object.entries(sinais)) {
  const cor = ["acesso", "cadastro", "convite", "senha", "troca"].includes(nome)
    ? "#d2f2e6"
    : nome === "cancelado"
      ? "#a13935"
      : nome === "confirmado"
        ? "#177356"
        : "#344c46";
  salvar(nome, renderToStaticMarkup(createElement(icone, { color: cor, strokeWidth: 1.8 })));
}
// Reutiliza os glifos, ícones e modelos do aplicativo. O módulo de upload não faz parte da exportação.
const resultado = await build({
  stdin: {
    contents: `
import {SERVICE_ICONS,ServiceIcon} from "@/components/ui/service-icon";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
export {modelosDeServico,normalizarServico} from "@/lib/shop/modelos-servico";
export const icones=Object.fromEntries(SERVICE_ICONS.map(({id})=>[id,renderToStaticMarkup(createElement(ServiceIcon,{icon:id}))]));
`,
    resolveDir: process.cwd(),
  },
  write: false,
  format: "esm",
  platform: "node",
  banner: {
    js: "import {createRequire} from 'node:module';const require=createRequire(process.cwd()+'/package.json');",
  },
  bundle: true,
  jsx: "automatic",
  alias: { "@": resolve("src") },
  plugins: [
    {
      name: "catalogo-estatico",
      setup(h) {
        h.onResolve({ filter: /^@\/lib\/shop\/service-image$/ }, () => ({
          path: "midia",
          namespace: "catalogo",
        }));
        h.onLoad({ filter: /.*/, namespace: "catalogo" }, () => ({
          contents:
            "export {imagemDeServico as isServiceImageSource} from '@/lib/shop/modelos-servico';",
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const { icones, modelosDeServico, normalizarServico } = await import(
  "data:text/javascript;base64," + Buffer.from(resultado.outputFiles[0].contents).toString("base64")
);
for (const [id, svg] of Object.entries(icones)) {
  if (!/^[\w:-]+$/.test(id)) throw Error("Identificador inesperado");
  salvar("servico-" + id.replaceAll(":", "-"), svg.replaceAll("currentColor", "#29443c"));
}
const modelos = Object.fromEntries(
  modelosDeServico.flatMap((m) => m.nomes.map((n) => [normalizarServico(n), m.id])),
);
const dados = JSON.stringify({ modelos, icones: Object.keys(icones) }, null, 2);
writeFileSync("supabase/functions/email-dispatch/catalogo.json", dados + "\n");
console.log(
  Object.keys(icones).length,
  "ícones de serviços e",
  Object.keys(sinais).length,
  "ícones dos avisos.",
);
