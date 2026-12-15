import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPlatformAdmin } from "@/lib/admins";

export { isPlatformAdmin };

export const ROLES = ["owner", "admin", "member"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = { owner: "Dueño", admin: "Admin", member: "Miembro" };
const MANAGER_ROLES: Role[] = ["owner", "admin"];

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

export async function currentUser() {
  const session = await auth();
  const id = (session?.user as { id?: string } | undefined)?.id;
  if (!id) return null;
  return prisma.user.findUnique({ where: { id } });
}

export type ClubAccess = {
  platform: boolean;
  role: Role | null;
  /** Puede editar el club, sumar o quitar miembros y moderar posts. */
  canManage: boolean;
  /** Puede nombrar dueños y borrar el club. */
  isOwner: boolean;
};

export async function clubAccess(user: { id: string; email: string }, clubId: string): Promise<ClubAccess> {
  const platform = isPlatformAdmin(user.email);
  const m = await prisma.clubMember.findUnique({ where: { userId_clubId: { userId: user.id, clubId } } });
  const role = m && isRole(m.role) ? m.role : null;
  return {
    platform,
    role,
    canManage: platform || (!!role && MANAGER_ROLES.includes(role)),
    isOwner: platform || role === "owner",
  };
}

/** Clubes que la persona puede administrar (todos si es admin general). */
export async function manageableClubs(user: { id: string; email: string }) {
  const platform = isPlatformAdmin(user.email);
  return prisma.club.findMany({
    where: platform ? {} : { members: { some: { userId: user.id, role: { in: MANAGER_ROLES } } } },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { members: true, posts: true, meetings: true, agendas: true } } },
  });
}

export async function canAdminAnything(user: { id: string; email: string } | null) {
  if (!user) return false;
  if (isPlatformAdmin(user.email)) return true;
  const n = await prisma.clubMember.count({ where: { userId: user.id, role: { in: MANAGER_ROLES } } });
  return n > 0;
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export const CLUB_HUES = [
  { hue: 12, name: "Coral" },
  { hue: 44, name: "Amarillo" },
  { hue: 145, name: "Verde" },
  { hue: 200, name: "Cielo" },
  { hue: 247, name: "Violeta" },
  { hue: 350, name: "Rosa" },
];
