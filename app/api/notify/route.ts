import { Resend } from "resend";
import ConfirmationEmail from "@/emails/confirmationemail";
import { confirmationStatus } from "@/lib/confirmationStatus";
import { saveSubscriber } from "@/lib/saveSubscriber";
import { getSupabase } from "@/lib/supabase";
import { simulateSubscription, subscriptionMode } from "@/lib/subscriptionMode";
import { notifySchema } from "@/lib/validation/notifySchema";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, message: "JSON inválido." }, { status: 400 });
  }

  const parsed = notifySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const message = issue.path.length ? issue.message : "Dados inválidos.";
    return Response.json({ success: false, message }, { status: 400 });
  }

  const mode = subscriptionMode(process.env.VERCEL_ENV, process.env.VERCEL);
  if (mode === "simulation") return simulateSubscription(parsed.data.email);
  try {
    if (mode !== "production") throw new Error("Unknown deployment environment");
    const failure = await saveSubscriber(getSupabase(), parsed.data);
    if (failure) return failure;
  } catch {
    console.error("notify.configuration");
    return Response.json({ success: false, message: "Serviço temporariamente indisponível." }, { status: 503 });
  }

  const { name, email } = parsed.data;
  const emailStatus = await confirmationStatus(() => {
    const resend = new Resend(process.env.RESEND_API_KEY);
    return resend.emails.send({
      from: "Aromethos <hello@aromethos.com>",
      to: email,
      subject: "✦ Bem-vindo à Aromethos ✦",
      react: ConfirmationEmail({ name }),
    });
  });
  if (emailStatus !== "accepted") console.warn("notify.confirmation", emailStatus);
  return Response.json({ success: true, emailStatus, message: "Inscrição realizada com sucesso!" });
}
