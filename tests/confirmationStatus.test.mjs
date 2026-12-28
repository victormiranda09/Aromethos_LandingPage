import test from "node:test";
import assert from "node:assert/strict";
import { confirmationStatus } from "../lib/confirmationStatus.ts";

for (const [label, send, expected] of [
  ["aceite", async () => ({ data: { id: "local" }, error: null }), "accepted"],
  ["rejeitado", async () => ({ error: { statusCode: 403 } }), "rejected"],
  ["limite", async () => ({ error: { statusCode: 429 } }), "rejected"],
  ["serviço indisponível", async () => ({ error: { statusCode: 503 } }), "unconfirmed"],
  ["sem identificação", async () => ({ data: {}, error: null }), "unconfirmed"],
  ["erro de rede", async () => { throw new Error("offline"); }, "unconfirmed"],
  ["tempo excedido", () => new Promise(() => {}), "unconfirmed"],
]) {
  test(label, async () => {
    let calls = 0;
    const status = await confirmationStatus(() => { calls++; return send(); }, 20);
    assert.equal(status, expected);
    assert.equal(calls, 1);
  });
}
