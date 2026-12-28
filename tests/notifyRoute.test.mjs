import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import ts from "typescript";

// O Node não resolve o alias do Next.js nem compila o template TSX sozinho.
const root = new URL("../", import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/")) return next(specifier, context);
    const ext = specifier.startsWith("@/emails/") ? ".tsx" : ".ts";
    return { url: new URL(specifier.slice(2) + ext, root).href, shortCircuit: true };
  },
  load(url, context, next) {
    if (!url.startsWith(root.href) || url.includes("/node_modules/") || !/\.tsx?$/.test(url)) {
      return next(url, context);
    }
    const source = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      fileName: url,
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    return { source, format: "module", shortCircuit: true };
  },
});
const { POST } = await import("../app/api/notify/route.ts");
hooks.deregister();

const email = "ana@example.invalid";
const valid = { name: " Ana ", email: " ANA@example.invalid " };

// Cada teste usa os SDKs reais, mas interceta todos os pedidos HTTP.
async function submit(t, { env = "production", data = valid, dbError, rejectMail = false } = {}) {
  const vars = {
    VERCEL: "1", VERCEL_ENV: env, SUPABASE_URL: "https://db.invalid",
    SUPABASE_ANON_KEY: "test-only", RESEND_API_KEY: "test-only",
  };
  const previous = { ...process.env };
  Object.assign(process.env, vars);
  t.after(() => {
    for (const key of Object.keys(vars)) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const request = new Request(input, options);
    const url = new URL(request.url);
    calls.push(request.method + " " + url.origin + url.pathname);
    if (url.hostname === "db.invalid") {
      if (dbError) return Response.json({ code: dbError, message: email },
        { status: dbError === "23505" ? 409 : 403 });
      return new Response(null, { status: 201 });
    }
    if (rejectMail) return Response.json({ name: "rate_limit_exceeded", message: "test", statusCode: 429 }, { status: 429 });
    return Response.json({ id: "local-only" });
  });
  const response = await POST(new Request("http://localhost/api/notify", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  }));
  return { status: response.status, body: await response.json(), calls };
}

const db = "POST https://db.invalid/rest/v1/subscribers";
const mail = "POST https://api.resend.com/emails";

test("email inválido não contacta serviços", async t => {
  const result = await submit(t, { data: { ...valid, email: "invalido" } });
  assert.equal(result.status, 400);
  assert.equal(result.body.success, false);
  assert.deepEqual(result.calls, []);
});

for (const [label, dbError, status] of [["duplicado", "23505", 409], ["erro de permissões", "42501", 500]]) {
  test(label + " impede o envio do email", async t => {
    const result = await submit(t, { dbError });
    assert.equal(result.status, status);
    assert.equal(result.body.success, false);
    assert.deepEqual(result.calls, [db]);
    assert.ok(!JSON.stringify(result.body).includes(email));
  });
}

for (const emailStatus of ["accepted", "rejected"]) {
  test("inscrição preservada com Resend " + emailStatus, async t => {
    const result = await submit(t, { rejectMail: emailStatus === "rejected" });
    assert.equal(result.status, 200);
    assert.equal(result.body.success, true);
    assert.equal(result.body.emailStatus, emailStatus);
    assert.deepEqual(result.calls, [db, mail]);
  });
}

test("Preview simula mesmo com credenciais configuradas", async t => {
  const result = await submit(t, { env: "preview" });
  assert.equal(result.status, 200);
  assert.equal(result.body.simulated, true);
  assert.deepEqual(result.calls, []);
});
