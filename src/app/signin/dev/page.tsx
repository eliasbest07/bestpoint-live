import { notFound } from "next/navigation";
import { signIn } from "@/lib/auth";
import { devLoginEnabled } from "@/lib/dev-login";

export const dynamic = "force-dynamic";

async function entrar(formData: FormData) {
  "use server";
  if (!devLoginEnabled) notFound();
  await signIn("dev", {
    email: String(formData.get("email") ?? ""),
    name: String(formData.get("name") ?? ""),
    redirectTo: "/app",
  });
}

export default function DevSignIn() {
  if (!devLoginEnabled) notFound();
  const sugerido = (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim() ?? "";
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form action={entrar} className="w-full max-w-sm bp-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 font-display font-extrabold text-xl">
            <span className="w-3 h-3 rounded-full bg-bp-coral border-2 border-bp-ink" />
            bestpoint
          </div>
          <span className="bp-sticker bg-bp-yellow" style={{ transform: "rotate(-3deg)" }}>solo local</span>
        </div>
        <h1 className="font-display font-extrabold text-3xl tracking-tight">Entrar en desarrollo</h1>
        <p className="text-sm text-bp-inkMid">
          Sin contraseña: crea el usuario en tu base local si no existe. Esta página no existe en producción.
        </p>
        <input className="bp-input" name="email" type="email" required placeholder="tu@email.com" defaultValue={sugerido} />
        <input className="bp-input" name="name" placeholder="Nombre (opcional)" />
        <button className="bp-btn-primary w-full h-12 shadow-bp-coral">Entrar al club →</button>
      </form>
    </main>
  );
}
