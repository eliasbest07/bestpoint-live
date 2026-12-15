import { NextResponse } from "next/server";
import { normalizeWhatsAppNumber, startWhatsAppVerification } from "@/lib/whatsapp-verification";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const whatsappNumber = normalizeWhatsAppNumber(body?.whatsappNumber);

  if (!whatsappNumber) {
    return NextResponse.json({ error: "Número de WhatsApp inválido" }, { status: 400 });
  }

  try {
    const verification = await startWhatsAppVerification(whatsappNumber);
    if (!verification.ok) {
      return NextResponse.json(
        { error: verification.message ?? "No se pudo enviar la verificación" },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      verificationId: verification.verificationId,
      message: verification.message,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error enviando verificación";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
