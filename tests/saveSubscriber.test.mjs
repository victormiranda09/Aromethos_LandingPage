import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { saveSubscriber } from "../lib/saveSubscriber.ts";

const data = { name: "Teste", email: "local@example.invalid" };
for (const [label, status, code, expected] of [
  ["inscrição", 201, "", null],
  ["duplicado", 409, "23505", 409],
  ["permissões", 403, "42501", 500],
  ["falha de ligação", 0, "", 503],
  ["limite de pedidos", 429, "", 503],
  ["indisponibilidade", 503, "", 503],
  ["tempo de espera", 504, "", 503],
  ["ligações esgotadas", 500, "53300", 503],
  ["erro interno", 500, "XX000", 500],
]) {
  test(label, async () => {
    const log = test.mock.method(console, "error", () => {});
    let calls = 0;
    const client = createClient("https://local.invalid", "simulation-only", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: async () => {
        calls++;
        if (!status) throw new TypeError(data.email);
        if (status === 201) return new Response(null, { status });
        return Response.json({ code, message: data.email }, { status });
      } },
    });
    const result = await saveSubscriber(client, data);
    log.mock.restore();
    assert.equal(calls, 1);
    assert.equal(result?.status ?? null, expected);
    if (expected) {
      const body = await result.json();
      assert.equal(body.success, false);
      assert.ok(body.message);
      assert.ok(!JSON.stringify(body).includes(data.email));
      assert.ok(!JSON.stringify(log.mock.calls.map(c => c.arguments)).includes(data.email));
    }
  });
}
