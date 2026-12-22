import assert from "node:assert/strict";
import test from "node:test";
import { confirmarRede } from "./conexao.ts";

test("o gesto confirma a rede com um arquivo local e sem enviar dados da página", async () => {
  const controller = new AbortController();
  let pedido: Request | undefined;
  const ok = await confirmarRede(controller.signal, async (url, opcoes) => {
    pedido = new Request(new URL(String(url), "https://salao.invalid"), opcoes);
    return new Response(null, { status: 200 });
  });
  assert.equal(ok, true);
  assert.equal(pedido?.url, "https://salao.invalid/favicon.svg");
  assert.equal(pedido?.method, "HEAD");
  assert.equal(pedido?.cache, "no-store");
  assert.equal(pedido?.credentials, "omit");
  assert.equal(pedido?.referrerPolicy, "no-referrer");
  assert.equal(pedido?.redirect, "error");
});
test("falha, erro HTTP e troca de tela não permitem sair da página", async () => {
  const controller = new AbortController();
  assert.equal(
    await confirmarRede(controller.signal, async () => {
      throw new TypeError();
    }),
    false,
  );
  assert.equal(
    await confirmarRede(controller.signal, async () => new Response(null, { status: 503 })),
    false,
  );
  assert.equal(
    await confirmarRede(controller.signal, async () => {
      controller.abort();
      return new Response(null, { status: 204 });
    }),
    false,
  );
});
