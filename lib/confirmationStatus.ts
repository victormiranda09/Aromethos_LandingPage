import type { Resend } from "resend";

type SendResult = Pick<Awaited<ReturnType<Resend["emails"]["send"]>>, "data" | "error">;

// A inscrição já foi guardada. Um timeout não garante que o envio falhou.
export async function confirmationStatus(send: () => Promise<SendResult>, timeoutMs = 4000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<null>(resolve => {
      timer = setTimeout(() => resolve(null), timeoutMs);
    });
    const result = await Promise.race([send(), timeout]);
    if (!result) return "unconfirmed";
    if (result.error) {
      const status = result.error.statusCode;
      return status && status >= 400 && status < 500 && status !== 408
        ? "rejected" : "unconfirmed";
    }
    return result.data?.id ? "accepted" : "unconfirmed";
  } catch {
    return "unconfirmed";
  } finally {
    clearTimeout(timer);
  }
}
