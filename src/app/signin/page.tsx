"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [code, setCode] = useState("");
  const [verificationId, setVerificationId] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [whatsappLoading, setWhatsappLoading] = useState(false);
  const [whatsappStep, setWhatsappStep] = useState<"start" | "check">("start");
  const [message, setMessage] = useState("");

  async function sendWhatsAppCode() {
    setMessage("");
    setWhatsappLoading(true);

    const response = await fetch("/api/whatsapp/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ whatsappNumber }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      setMessage(data.error ?? "No se pudo enviar el código.");
      setWhatsappLoading(false);
      return;
    }

    setVerificationId(data.verificationId ?? "");
    setWhatsappStep("check");
    setMessage(data.message ?? "Código enviado por WhatsApp.");
    setWhatsappLoading(false);
  }

  async function verifyWhatsAppCode() {
    setMessage("");
    setWhatsappLoading(true);

    const result = await signIn("whatsapp", {
      whatsappNumber,
      code,
      verificationId,
      callbackUrl: "/app",
      redirect: false,
    });

    if (result?.ok && result.url) {
      window.location.href = result.url;
      return;
    }

    setMessage("No pudimos verificar ese código.");
    setWhatsappLoading(false);
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="bp-card p-7 w-full max-w-sm">
        <div className="font-display font-extrabold text-2xl mb-1">Entrar</div>
        <div className="text-sm text-bp-inkMid mb-5">Usá Google, email o tu número de WhatsApp.</div>
        <button onClick={() => signIn("google", { callbackUrl: "/app" })} className="bp-btn-primary w-full h-12 mb-5">
          Continuar con Google
        </button>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setEmailLoading(true);
            await signIn("resend", { email, callbackUrl: "/app" });
            setEmailLoading(false);
          }}
          className="space-y-3"
        >
          <input
            type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@email.com" className="bp-input"
          />
          <button disabled={emailLoading} className="bp-btn w-full h-12">
            {emailLoading ? "Enviando..." : "Mandar link por email"}
          </button>
        </form>
        <div className="flex items-center gap-3 my-5">
          <div className="flex-1 h-px bg-bp-ink/20" />
          <span className="text-xs text-bp-inkSoft">o</span>
          <div className="flex-1 h-px bg-bp-ink/20" />
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (whatsappStep === "start") await sendWhatsAppCode();
            else await verifyWhatsAppCode();
          }}
          className="space-y-3"
        >
          <input
            type="tel"
            required
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="+1 555 123 4567"
            className="bp-input"
            disabled={whatsappStep === "check"}
          />
          {whatsappStep === "check" ? (
            <input
              inputMode="numeric"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Código"
              className="bp-input"
            />
          ) : null}
          <button disabled={whatsappLoading} className="bp-btn w-full h-12">
            {whatsappLoading ? "Procesando..." : whatsappStep === "start" ? "Enviar código por WhatsApp" : "Verificar código"}
          </button>
          {whatsappStep === "check" ? (
            <button
              type="button"
              className="w-full text-xs font-display font-bold text-bp-inkMid"
              onClick={() => {
                setWhatsappStep("start");
                setCode("");
                setMessage("");
              }}
            >
              Cambiar número
            </button>
          ) : null}
        </form>
        {message ? <div className="mt-4 text-sm font-semibold text-bp-inkMid">{message}</div> : null}
      </div>
    </main>
  );
}
