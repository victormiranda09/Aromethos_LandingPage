import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotifyFormData } from "./validation/notifySchema";

function failure(status: number, message: string) {
  return Response.json({ success: false, message }, { status });
}

// Só avançar para o envio de email quando a inserção estiver confirmada.
export async function saveSubscriber(client: SupabaseClient, data: NotifyFormData) {
  const unavailable = "Não foi possível confirmar a inscrição. Tente novamente dentro de alguns minutos.";
  const internal = "Não foi possível concluir a inscrição. Tente novamente mais tarde.";
  try {
    const { error, status } = await client.from("subscribers")
      .insert({ name: data.name, email: data.email })
      .abortSignal(AbortSignal.timeout(8000));

    if (!error && status >= 200 && status < 300) return null;
    if (error?.code === "23505") {
      return failure(409, "Este email já faz parte da lista de espera da Aromethos.");
    }

    // Não registar dados pessoais, mensagens internas ou detalhes do pedido.
    const code = error?.code ?? "";
    console.error("subscribers.insert", { status, code: /^(?:[A-Z0-9]{5}|PGRST\d{3})$/.test(code) ? code : "unknown" });
    if ([0, 408, 429, 502, 503, 504].includes(status) ||
        code.startsWith("08") || ["53300", "57P03", "PGRST003"].includes(code)) {
      return failure(503, unavailable);
    }
    return failure(500, internal);
  } catch (error) {
    const timeout = error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name);
    console.error("subscribers.insert", timeout ? "timeout" : "unexpected");
    return timeout ? failure(503, unavailable) : failure(500, internal);
  }
}
