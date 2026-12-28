import { z } from "zod";

export const notifySchema = z.object({
    name: z
        .string({ error: "Indique o seu nome." })
        .trim()
        .min(2, "O nome deve ter pelo menos 2 caracteres.")
        .max(100, "O nome deve ter no máximo 100 caracteres."),

    email: z
        .string({ error: "Indique o seu email." })
        .trim()
        .max(254, "O email deve ter no máximo 254 caracteres.")
        .toLowerCase()
        .pipe(z.email({ error: "Introduza um endereço de email válido." })),
});

export type NotifyFormData = z.infer<typeof notifySchema>
