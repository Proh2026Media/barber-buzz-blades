import assert from "node:assert/strict";
import test from "node:test";
import { prepararCapa } from "./preparar-capa.ts";

function foto(decode: () => Promise<void>, topo = 0) {
  return {
    ownerDocument: { defaultView: { innerHeight: 840, innerWidth: 390 } },
    getBoundingClientRect: () => ({
      top: topo,
      bottom: topo + 100,
      left: 0,
      right: 100,
      width: 100,
      height: 100,
    }),
    loading: "lazy",
    closest: () => null,
    decode,
  };
}

function vitrine(...fotos: ReturnType<typeof foto>[]) {
  return { querySelectorAll: () => fotos } as unknown as HTMLElement;
}

test("a vitrine só aparece com a capa e a última miniatura prontas, sem esperar fotos fora da tela", async () => {
  const ultima = Promise.withResolvers<void>();
  const capa = foto(async () => {});
  const mini = foto(() => ultima.promise);
  const distante = foto(async () => {}, 1200);
  let vezes = 0;
  const fim = new Promise<void>((resolve) =>
    prepararCapa(vitrine(capa, mini, distante), () => {
      vezes++;
      resolve();
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(vezes, 0);
  assert.equal(capa.loading, "eager");
  assert.equal(mini.loading, "eager");
  assert.equal(distante.loading, "lazy");
  ultima.resolve();
  await fim;
  assert.equal(vezes, 1);
});

test("ausência de fotos e falha na decodificação não prendem a abertura", async () => {
  const falha = foto(async () => {
    throw new Error("Foto indisponível");
  });
  for (const raiz of [vitrine(), vitrine(falha)]) {
    await new Promise<void>((resolve) => prepararCapa(raiz, resolve));
  }
});

test("o limite libera uma vez, e sair antes do fim cancela a abertura", async () => {
  const pendente = Promise.withResolvers<void>();
  const raiz = vitrine(foto(() => pendente.promise));
  let vezes = 0;
  const sair = prepararCapa(raiz, () => vezes++, 1);
  sair();
  await new Promise<void>((resolve) =>
    prepararCapa(
      raiz,
      () => {
        vezes++;
        resolve();
      },
      5,
    ),
  );
  pendente.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(vezes, 1);
});
