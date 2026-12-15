import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { checkWhatsAppVerification, normalizeWhatsAppNumber } from "@/lib/whatsapp-verification";
import { devLoginEnabled } from "@/lib/dev-login";

// Solo en local (ver dev-login.ts): entra con cualquier email, sin contraseña.
const devProviders = devLoginEnabled
  ? [
      Credentials({
        id: "dev",
        name: "Desarrollo",
        credentials: { email: { label: "Email", type: "email" }, name: { label: "Nombre", type: "text" } },
        async authorize(credentials) {
          const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
          const name = (typeof credentials?.name === "string" && credentials.name.trim()) || email.split("@")[0];
          return prisma.user.upsert({ where: { email }, update: {}, create: { email, name } });
        },
      }),
    ]
  : [];

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  providers: [
    Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET }),
    Resend({ apiKey: process.env.AUTH_RESEND_KEY, from: process.env.EMAIL_FROM }),
    Credentials({
      id: "whatsapp",
      name: "WhatsApp",
      credentials: {
        whatsappNumber: { label: "WhatsApp", type: "tel" },
        code: { label: "Código", type: "text" },
        verificationId: { label: "Verificación", type: "text" },
      },
      async authorize(credentials) {
        const whatsappNumber = normalizeWhatsAppNumber(credentials?.whatsappNumber);
        const code = typeof credentials?.code === "string" ? credentials.code.trim() : "";
        const verificationId = typeof credentials?.verificationId === "string" ? credentials.verificationId.trim() : undefined;

        if (!whatsappNumber || !code) return null;

        const verification = await checkWhatsAppVerification({ whatsappNumber, code, verificationId });
        if (!verification.ok) return null;

        const providerAccountId = whatsappNumber.replace(/\D/g, "");
        const whatsappAccount = await prisma.account.findUnique({
          where: { provider_providerAccountId: { provider: "whatsapp", providerAccountId } },
          include: { user: true },
        });
        if (whatsappAccount) return whatsappAccount.user;

        let user;
        if (verification.email) {
          const email = verification.email.toLowerCase();
          const existingByEmail = await prisma.user.findUnique({ where: { email } });
          if (existingByEmail) {
            user = await prisma.user.update({
              where: { id: existingByEmail.id },
              data: {
                name: existingByEmail.name ?? verification.name,
              },
            });
          }
        }

        user ??= await prisma.user.create({
          data: { email: `${providerAccountId}@whatsapp.bestpoint.local`, name: verification.name ?? `WhatsApp ${whatsappNumber.slice(-4)}` },
        });

        await prisma.account.create({
          data: {
            userId: user.id,
            type: "credentials",
            provider: "whatsapp",
            providerAccountId,
          },
        });

        return user;
      },
    }),
    ...devProviders,
  ],
  pages: { signIn: "/signin" },
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user) (session.user as any).id = token.id;
      return session;
    },
  },
});
