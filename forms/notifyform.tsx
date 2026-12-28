"use client";

import { useForm } from "react-hook-form"
import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";


import { notifySchema, NotifyFormData } from "@/lib/validation/notifySchema";

interface NotifyFormProps {
    onSuccess: (emailAccepted: boolean) => void;
}

export default function NotifyForm({onSuccess} : NotifyFormProps){
    const{
        register,
        handleSubmit,
        formState: {errors},
    } = useForm<NotifyFormData>({
        resolver: zodResolver(notifySchema),
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [serverError, setServerError] = useState("");
    const [simulation, setSimulation] = useState("");

    const onSubmit = async (data: NotifyFormData) => {
        setServerError("");
        setSimulation("");
        setIsSubmitting(true);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        let emailAccepted = false;

        try {
            const response = await fetch("/api/notify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify(data),
            });

            const result = await response.json();

            if (!response.ok || result?.success !== true) {
                setServerError(
                    !response.ok && typeof result?.message === "string" && result.message.trim()
                        ? result.message
                        : "Não foi possível confirmar a inscrição. Tente novamente mais tarde."
                );
                return;
            }
            if (result.simulated === true) {
                setSimulation(result.emailStatus === "accepted"
                    ? result.message
                    : "Simulação: inscrição aceite e envio rejeitado. Nenhum email foi enviado.");
                return;
            }
            emailAccepted = result.emailStatus === "accepted";
        } catch (error) {
            if (controller.signal.aborted) {
                setServerError("O servidor demorou a responder. Não foi possível confirmar a inscrição. Tente novamente.");
            } else if (error instanceof SyntaxError) {
                setServerError("A resposta do servidor foi inválida. Tente novamente mais tarde.");
            } else {
                setServerError("Não foi possível confirmar a inscrição. Verifique a ligação à Internet e tente novamente.");
            }
            return;
        } finally {
            clearTimeout(timer);
            setIsSubmitting(false);
        }
        onSuccess(emailAccepted);
    };

    return(
        <form noValidate onSubmit={handleSubmit(onSubmit)}
        className="space-y-6"
        >
            <div>
                <input {...register("name")}
                placeholder="Nome"
                className="w-full rounded-lg border border-[#C69C53]/30 bg-transparent px-4 py-3
                text-white outline-none transotion focus:border-[#C69C53]" />
                {errors.name && (
                    <p className="mt-2 text-sm text-red-400">
                        {errors.name.message}
                    </p>
                )}
            </div>
            <div>
                <input
                    {...register("email", { onChange: () => { setServerError(""); setSimulation(""); } })}
                    type="email"
                    autoComplete="email"
                    placeholder="Email"
                    aria-label="Email"
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "notify-email-error" : undefined}
                    className="w-full rounded-lg border border-[#C69C53]/30 bg-transparent px-4 py-3
                    text-white outline-none transition focus:border-[#C69C53]"
                />
                {errors.email && (
                    <p id="notify-email-error" role="alert" className="mt-2 text-sm text-red-400">
                        {errors.email.message}
                    </p>
                )}
            </div>
                {simulation && <p role="status" className="text-sm text-amber-200">{simulation}</p>}
                {serverError && (
                    <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-center text-sm text-[#E7D2AA]">
                        {serverError}
                    </p>
                )}
            <div>
            <button type="submit"
                    disabled={isSubmitting}
                    className="group relative w-full overflow-hidden rounded-full bg-[#C69C53] py-3 uppercase font-semibold 
                    text-black transition-all duration-300 hover:brightness-110 hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(198,156,83,0.35)] disabled:opacity-70 disabled:cursor-not-allowed">
                        <span className = "realtive z-10">
                            {isSubmitting ? "A enviar..." : "Quero ser avisado"}
                        </span>
            </button>
            <p className="mt-4 text-center text-xs leading-4 text-neutral-500">
                Ao Inscrever-se, concordas em receber comunicações da Aromethos
                <br/>
                Consulte a nossa {""}
                <Link href = "/privacy-policy"
                target="_blank"
                className = "text-[#C69C53] hover:underline">
                    Política de Privacidade
                </Link>.
            </p>

            </div>
        </form>
    )
}
