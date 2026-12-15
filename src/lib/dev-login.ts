// Entrada de desarrollo: solo existe con `npm run dev` y DEV_LOGIN=1 en .env.local.
// En Vercel NODE_ENV siempre es "production", así que ahí no hay forma de activarla.
export const devLoginEnabled = process.env.NODE_ENV === "development" && process.env.DEV_LOGIN === "1";
