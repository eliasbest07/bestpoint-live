"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clubAccess, currentUser, isPlatformAdmin, isRole, ROLE_LABEL, slugify } from "@/lib/club-admin";

// Cada acción vuelve al panel con ?ok= o ?error= para mostrar el aviso.
function back(slug: string | null, kind: "ok" | "error", msg: string): never {
  const q = new URLSearchParams();
  if (slug) q.set("club", slug);
  q.set(kind, msg);
  revalidatePath("/admin");
  redirect(`/admin?${q}`);
}

async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  return user;
}

async function requireClub(formData: FormData) {
  const club = await prisma.club.findUnique({ where: { id: String(formData.get("clubId") ?? "") } });
  if (!club) back(null, "error", "Ese club ya no existe.");
  return club;
}

const ClubFields = z.object({
  name: z.string().trim().min(2, "El nombre necesita al menos 2 letras.").max(60, "El nombre es muy largo (máx. 60)."),
  slug: z
    .string()
    .min(2, "El enlace necesita al menos 2 caracteres.")
    .max(40)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "El enlace solo puede tener minúsculas, números y guiones."),
  description: z.string().trim().max(280, "La descripción es muy larga (máx. 280).").optional(),
  coverHue: z.coerce.number().int().min(0).max(360),
});

function parseClub(formData: FormData, fallbackHue: number) {
  const name = String(formData.get("name") ?? "");
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  return ClubFields.safeParse({
    name,
    slug: slugify(rawSlug || name),
    description: description || undefined,
    coverHue: formData.get("coverHue") ?? fallbackHue,
  });
}

export async function createClub(formData: FormData) {
  const user = await requireUser();
  if (!isPlatformAdmin(user.email)) back(null, "error", "Solo el admin general puede crear clubes.");
  const p = parseClub(formData, 12);
  if (!p.success) back(null, "error", p.error.issues[0].message);
  if (await prisma.club.findUnique({ where: { slug: p.data.slug } })) {
    back(null, "error", `Ya hay un club con el enlace "${p.data.slug}".`);
  }
  const club = await prisma.club.create({
    data: { ...p.data, members: { create: { userId: user.id, role: "owner" } } },
  });
  back(club.slug, "ok", `Club "${club.name}" creado. Eres su dueño.`);
}

export async function updateClub(formData: FormData) {
  const user = await requireUser();
  const club = await requireClub(formData);
  const access = await clubAccess(user, club.id);
  if (!access.canManage) back(club.slug, "error", "No tienes permiso para editar este club.");
  const p = parseClub(formData, club.coverHue);
  if (!p.success) back(club.slug, "error", p.error.issues[0].message);
  if (p.data.slug !== club.slug && (await prisma.club.findUnique({ where: { slug: p.data.slug } }))) {
    back(club.slug, "error", `Ya hay un club con el enlace "${p.data.slug}".`);
  }
  await prisma.club.update({
    where: { id: club.id },
    data: { ...p.data, description: p.data.description ?? null },
  });
  back(p.data.slug, "ok", "Datos del club guardados.");
}

export async function addMember(formData: FormData) {
  const user = await requireUser();
  const club = await requireClub(formData);
  const access = await clubAccess(user, club.id);
  if (!access.canManage) back(club.slug, "error", "No tienes permiso para sumar miembros.");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "member");
  if (!isRole(role)) back(club.slug, "error", "Rol inválido.");
  if (role === "owner" && !access.isOwner) back(club.slug, "error", "Solo un dueño puede nombrar dueños.");
  const target = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  if (!target) back(club.slug, "error", `${email || "Ese email"} todavía no entró a Bestpoint.`);
  const exists = await prisma.clubMember.findUnique({ where: { userId_clubId: { userId: target.id, clubId: club.id } } });
  if (exists) back(club.slug, "error", `${target.name ?? email} ya es miembro.`);
  await prisma.clubMember.create({ data: { userId: target.id, clubId: club.id, role } });
  back(club.slug, "ok", `${target.name ?? email} se sumó como ${ROLE_LABEL[role].toLowerCase()}.`);
}

async function requireMember(formData: FormData, clubId: string) {
  const member = await prisma.clubMember.findUnique({
    where: { id: String(formData.get("memberId") ?? "") },
    include: { user: { select: { name: true, email: true } } },
  });
  return member && member.clubId === clubId ? member : null;
}

async function otherOwners(clubId: string, exceptMemberId: string) {
  return prisma.clubMember.count({ where: { clubId, role: "owner", id: { not: exceptMemberId } } });
}

export async function setRole(formData: FormData) {
  const user = await requireUser();
  const club = await requireClub(formData);
  const access = await clubAccess(user, club.id);
  if (!access.canManage) back(club.slug, "error", "No tienes permiso para cambiar roles.");
  const member = await requireMember(formData, club.id);
  if (!member) back(club.slug, "error", "Esa persona ya no está en el club.");
  const role = String(formData.get("role") ?? "");
  if (!isRole(role)) back(club.slug, "error", "Rol inválido.");
  if (role === member.role) back(club.slug, "ok", "Sin cambios.");
  if ((role === "owner" || member.role === "owner") && !access.isOwner) {
    back(club.slug, "error", "Solo un dueño puede nombrar o quitar dueños.");
  }
  if (member.role === "owner" && (await otherOwners(club.id, member.id)) === 0) {
    back(club.slug, "error", "El club necesita al menos un dueño. Nombra otro antes.");
  }
  await prisma.clubMember.update({ where: { id: member.id }, data: { role } });
  back(club.slug, "ok", `${member.user.name ?? member.user.email} ahora es ${ROLE_LABEL[role].toLowerCase()}.`);
}

export async function removeMember(formData: FormData) {
  const user = await requireUser();
  const club = await requireClub(formData);
  const access = await clubAccess(user, club.id);
  if (!access.canManage) back(club.slug, "error", "No tienes permiso para quitar miembros.");
  const member = await requireMember(formData, club.id);
  if (!member) back(club.slug, "error", "Esa persona ya no está en el club.");
  if (member.role === "owner" && !access.isOwner) back(club.slug, "error", "Solo un dueño puede quitar a otro dueño.");
  if (member.role === "owner" && (await otherOwners(club.id, member.id)) === 0) {
    back(club.slug, "error", "No puedes quitar al único dueño.");
  }
  await prisma.clubMember.delete({ where: { id: member.id } });
  back(club.slug, "ok", `${member.user.name ?? member.user.email} salió del club.`);
}

export async function deletePost(formData: FormData) {
  const user = await requireUser();
  const club = await requireClub(formData);
  const access = await clubAccess(user, club.id);
  if (!access.canManage) back(club.slug, "error", "No tienes permiso para moderar posts.");
  const post = await prisma.post.findUnique({ where: { id: String(formData.get("postId") ?? "") } });
  if (!post || post.clubId !== club.id) back(club.slug, "error", "Ese post ya no existe.");
  await prisma.post.delete({ where: { id: post.id } });
  back(club.slug, "ok", `Post "${post.title}" eliminado.`);
}

export async function deleteClub(formData: FormData) {
  const user = await requireUser();
  const club = await requireClub(formData);
  const access = await clubAccess(user, club.id);
  if (!access.isOwner) back(club.slug, "error", "Solo un dueño puede borrar el club.");
  if (String(formData.get("confirm") ?? "").trim() !== club.slug) {
    back(club.slug, "error", `Para borrar, escribe exactamente "${club.slug}".`);
  }
  await prisma.club.delete({ where: { id: club.id } });
  back(null, "ok", `Club "${club.name}" borrado.`);
}
