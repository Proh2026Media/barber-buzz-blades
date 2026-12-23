import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Abertura } from "@/components/Abertura";
import { useDemo } from "@/features/demo/context";
import { supabase } from "@/integrations/supabase/client";
import { brandFontStack, customBrandFontFamily } from "@/lib/shop/branding";
import { inferFontFile, normalizeFontFaces, primaryFontFace } from "@/lib/shop/font-files";

type Fontes = {
  shopId?: string | null;
  familia?: string | null;
  url?: string | null;
  faces?: unknown;
  peso?: number | null;
  estilo?: string | null;
};

async function carregarFamilia({ shopId, url, faces, peso, estilo }: Fontes) {
  const nome = customBrandFontFamily(url);
  if (!url || !nome) return;
  let lista = normalizeFontFaces(faces);
  if (faces === undefined && shopId) {
    const controlador = new AbortController();
    const prazo = setTimeout(() => controlador.abort(), 12000);
    try {
      const { data, error } = await supabase
        .rpc("get_public_shop_font_faces", { p_shop_id: shopId, p_font_url: url })
        .abortSignal(controlador.signal);
      if (error) throw error;
      lista = normalizeFontFaces(data);
    } finally {
      clearTimeout(prazo);
    }
  }
  if (!lista.length)
    lista = [{ url, weight: 400, style: "normal", file_name: "Fonte personalizada" }];
  const preferidas = lista.filter((f) => f.style === (estilo === "italic" ? "italic" : "normal"));
  const escolhida = (preferidas.length ? preferidas : lista)
    .slice()
    .sort((a, b) => Math.abs(a.weight - (peso ?? 700)) - Math.abs(b.weight - (peso ?? 700)))[0];
  const principal = primaryFontFace(lista);
  const fontes = lista.map(
    (f) =>
      new FontFace(nome, "url(" + JSON.stringify(f.url) + ")", {
        display: "swap",
        weight: inferFontFile({ name: f.file_name }).variable ? "100 900" : String(f.weight),
        style: f.style,
      }),
  );
  // A falha de uma variante não deve descartar a outra.
  const iniciais = fontes.filter((_, i) => lista[i] === escolhida || lista[i] === principal);
  const resultados = await Promise.allSettled(iniciais.map((f) => f.load()));
  if (resultados.every((r) => r.status === "rejected")) {
    throw new Error("Falha ao carregar a fonte da loja");
  }
  for (const face of fontes) {
    if (face.status !== "error") document.fonts.add(face);
  }
}

async function prepararFontes(fontes: Fontes) {
  if (!document.fonts) return true;
  const familias = new Set([
    '"Inter Variable"',
    '"Instrument Sans Variable"',
    brandFontStack(fontes.familia).split(",")[0],
  ]);
  const base = Array.from(familias, (f) => document.fonts.load("400 16px " + f, "Agendar horário"));
  await Promise.all([Promise.allSettled(base), carregarFamilia(fontes)]);
  return true;
}

/** A espera visual é curta e independente do carregamento da família. */
function AberturaDasFontes() {
  const [aguardando, aguardar] = useState(true);
  useEffect(() => {
    const prazo = setTimeout(() => aguardar(false), 1500);
    return () => clearTimeout(prazo);
  }, []);
  return aguardando ? (
    <div className="tipografia-em-preparo">
      <Abertura />
    </div>
  ) : null;
}

export function FontesDaPagina(props: Fontes) {
  const demo = useDemo();
  const fontes = demo
    ? { ...props, url: demo.settings.custom_font_url, faces: demo.settings.custom_font_faces }
    : props;
  const { isPending, isSuccess } = useQuery({
    queryKey: ["tipografia-da-pagina", fontes],
    queryFn: () => prepararFontes(fontes),
    enabled: typeof document !== "undefined",
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
    retry: 1,
  });
  // A consulta de variantes pode demorar ou falhar. Enquanto isso, o arquivo
  // principal já publicado pela própria loja fica disponível para esta página.
  const principal = !isSuccess && fontes.faces === undefined ? fontes.url : null;
  useEffect(() => {
    const nome = customBrandFontFamily(principal);
    if (!principal || !nome || !document.fonts) return;
    const provisoria = new FontFace(nome, "url(" + JSON.stringify(principal) + ")", {
      display: "swap",
    });
    document.fonts.add(provisoria);
    return () => {
      document.fonts.delete(provisoria);
    };
  }, [principal]);
  return isPending ? <AberturaDasFontes /> : null;
}
