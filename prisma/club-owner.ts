// Crea (si falta) un club y deja a una persona como dueña.
// Uso local:  npm run club:owner -- tu@email.com [slug] ["Nombre del club"]
// Por defecto: club "bestpoint" / "Bestpoint". Usa el DATABASE_URL de .env.local.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const [emailArg, slug = "bestpoint", name = "Bestpoint"] = process.argv.slice(2);
  const email = (emailArg ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error('Uso: npm run club:owner -- tu@email.com [slug] ["Nombre del club"]');
    process.exit(1);
  }
  const user = await prisma.user.upsert({ where: { email }, update: {}, create: { email, name: email.split("@")[0] } });
  const club = await prisma.club.upsert({
    where: { slug },
    update: {},
    create: { slug, name, description: "El club central.", coverHue: 12 },
  });
  await prisma.clubMember.upsert({
    where: { userId_clubId: { userId: user.id, clubId: club.id } },
    update: { role: "owner" },
    create: { userId: user.id, clubId: club.id, role: "owner" },
  });
  console.log(`✓ ${email} es dueño de "${club.name}" (${club.slug}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
