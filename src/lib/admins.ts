// Sin dependencias para que también lo pueda usar el middleware (edge).

/** Admin general de la plataforma: crea clubes, administra todos y es el único que ve Narrador. Se define en ADMIN_EMAILS. */
export function isPlatformAdmin(email?: string | null) {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.toLowerCase());
}

/** Narrador corre en la PC de Elias; bestpoint solo lo reenvía si NARRADOR_UPSTREAM está configurado. */
export function narradorEnabledFor(email?: string | null) {
  return !!process.env.NARRADOR_UPSTREAM && isPlatformAdmin(email);
}
