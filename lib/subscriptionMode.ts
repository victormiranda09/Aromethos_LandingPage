import { createHash } from "node:crypto";

export function subscriptionMode(environment?: string, vercel?: string) {
  if (environment === "production" && vercel === "1") return "production";
  if (environment === "preview" || environment === "development" ||
      (!environment && !vercel)) return "simulation";
  return "unavailable";
}

// Cache temporária por instância. Não guarda nomes nem endereços em texto.
const seen = new Set<string>();

export function simulateSubscription(email: string) {
  const key = createHash("sha256").update(email).digest("hex");
  if (seen.has(key)) {
    return Response.json({ success: false, simulated: true,
      message: "Simulação: este email já foi testado nesta instância." }, { status: 409 });
  }
  if (seen.size >= 500) seen.clear();
  seen.add(key);
  const rejected = /^falha(\+[^@]+)?@example\.invalid$/.test(email);
  return Response.json({ success: true, simulated: true,
    emailStatus: rejected ? "rejected" : "accepted",
    message: "Simulação concluída. Não houve inscrição real nem envio de email." });
}
