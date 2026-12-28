import test from "node:test";
import assert from "node:assert/strict";
import { subscriptionMode, simulateSubscription } from "../lib/subscriptionMode.ts";

test("só a produção da Vercel ativa os serviços", () => {
  assert.equal(subscriptionMode("production", "1"), "production");
  assert.equal(subscriptionMode("production"), "unavailable");
  assert.equal(subscriptionMode(undefined, "1"), "unavailable");
  assert.equal(subscriptionMode("preview", "1"), "simulation");
  assert.equal(subscriptionMode("development", "1"), "simulation");
  assert.equal(subscriptionMode(), "simulation");
});

test("simula sucesso, duplicado e rejeição", async () => {
  const email = "teste@example.invalid";
  const first = await simulateSubscription(email).json();
  assert.equal(first.simulated, true);
  assert.equal(first.emailStatus, "accepted");
  assert.equal(simulateSubscription(email).status, 409);
  assert.equal((await simulateSubscription("falha@example.invalid").json()).emailStatus, "rejected");
});
