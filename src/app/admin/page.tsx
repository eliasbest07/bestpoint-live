import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Check, Plus, Trash2, UserPlus, Users, X, CircleAlert, Settings2, Newspaper } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Avatar } from "@/components/ui/primitives";
import { AutoSubmitSelect, ConfirmButton } from "@/components/admin-controls";
import { CLUB_HUES, ROLE_LABEL, ROLES, clubAccess, currentUser, isPlatformAdmin, isRole, manageableClubs } from "@/lib/club-admin";
import { addMember, createClub, deleteClub, deletePost, removeMember, setRole, updateClub } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panel del club · Bestpoint" };

type Search = Promise<{ club?: string; ok?: string; error?: string; nuevo?: string }>;

const hueBg = (h: number) => `hsl(${h} 75% 80%)`;
const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

export default async function AdminPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const user = await currentUser();
  if (!user) redirect("/signin");
  const platform = isPlatformAdmin(user.email);
  const clubs = await manageableClubs(user);

  if (!platform && clubs.length === 0) {
    return (
      <main className="max-w-md mx-auto min-h-screen px-4 pt-5 pb-16">
        <BackLink />
        <div className="bp-card p-6 mt-6 text-center">
          <Users size={36} className="mx-auto mb-2" />
          <h1 className="font-display font-extrabold text-2xl tracking-tight mb-1">No administras ningún club</h1>
          <p className="text-sm text-bp-inkMid">Pídele a un dueño que te nombre admin.</p>
        </div>
      </main>
    );
  }

  const selected = clubs.find((c) => c.slug === sp.club) ?? clubs[0];
  const creating = platform && (sp.nuevo === "1" || !selected);

  const [club, access, others] = selected
    ? await Promise.all([
        prisma.club.findUnique({
          where: { id: selected.id },
          include: {
            members: {
              orderBy: { joinedAt: "asc" },
              include: { user: { select: { id: true, name: true, email: true, image: true } } },
            },
            posts: {
              orderBy: { createdAt: "desc" },
              take: 8,
              include: { author: { select: { name: true } }, _count: { select: { likes: true, comments: true } } },
            },
          },
        }),
        clubAccess(user, selected.id),
        prisma.user.findMany({
          where: { clubs: { none: { clubId: selected.id } } },
          select: { email: true, name: true },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ])
    : [null, null, []];

  const roleOptions = (allowOwner: boolean) =>
    ROLES.filter((r) => allowOwner || r !== "owner").map((r) => ({ value: r, label: ROLE_LABEL[r] }));
  const myRoleLabel = platform ? "Admin general" : access?.role ? ROLE_LABEL[access.role] : "";
  const owners = club?.members.filter((m) => m.role === "owner").length ?? 0;

  return (
    <main className="max-w-md mx-auto min-h-screen px-4 pt-5 pb-16">
      <div className="flex items-center justify-between mb-4">
        <BackLink />
        {myRoleLabel && <span className="bp-sticker bg-bp-yellow" style={{ transform: "rotate(-2deg)" }}>{myRoleLabel}</span>}
      </div>

      <div className="text-[11px] uppercase tracking-[1px] font-semibold text-bp-inkSoft">Panel del club</div>
      <h1 className="font-display font-extrabold text-5xl leading-[0.95] tracking-[-0.04em] mb-3 text-balance">
        {creating ? "Nuevo club" : club?.name}
      </h1>

      {club && selected && !creating && (
        <div className="flex gap-1.5 flex-wrap mb-4">
          <span className="bp-sticker bg-bp-card"><Users size={13} /> {club.members.length} miembros</span>
          <span className="bp-sticker bg-bp-green">{selected._count.posts} posts</span>
          <span className="bp-sticker bg-bp-sky">{selected._count.meetings} reuniones</span>
          <span className="bp-sticker bg-bp-pink">{selected._count.agendas} agendas</span>
        </div>
      )}

      {(clubs.length > 1 || platform) && (
        <nav aria-label="Tus clubes" className="flex gap-3 overflow-x-auto hide-scroll -mx-4 px-4 pb-2 mb-3">
          {clubs.map((c) => {
            const on = !creating && c.id === selected?.id;
            return (
              <Link key={c.id} href={`/admin?club=${c.slug}`} className="flex flex-col items-center gap-1 flex-shrink-0 w-16">
                <span
                  className={`w-14 h-14 rounded-full border-2 border-bp-ink grid place-items-center font-display font-extrabold text-base ${on ? "shadow-bp-coral" : "shadow-bp-sm"}`}
                  style={{ background: hueBg(c.coverHue) }}
                >
                  {initials(c.name)}
                </span>
                <span className={`font-display text-[11px] truncate max-w-full ${on ? "font-extrabold" : "font-semibold text-bp-inkMid"}`}>{c.name}</span>
              </Link>
            );
          })}
          {platform && (
            <Link href="/admin?nuevo=1" className="flex flex-col items-center gap-1 flex-shrink-0 w-16">
              <span className={`w-14 h-14 rounded-full border-2 border-dashed border-bp-ink grid place-items-center ${creating ? "bg-bp-ink text-bp-bg" : "bg-bp-card"}`}>
                <Plus size={20} />
              </span>
              <span className="font-display font-semibold text-[11px] text-bp-inkMid">Nuevo</span>
            </Link>
          )}
        </nav>
      )}

      {sp.ok && (
        <div role="status" className="flex items-center gap-2 mb-4 px-3.5 py-2.5 rounded-2xl border-2 border-bp-ink bg-bp-green shadow-bp-sm font-display font-bold text-sm animate-bpSlideUp">
          <Check size={16} strokeWidth={3} /> {sp.ok}
        </div>
      )}
      {sp.error && (
        <div role="alert" className="flex items-center gap-2 mb-4 px-3.5 py-2.5 rounded-2xl border-2 border-bp-ink bg-bp-coral text-white shadow-bp-sm font-display font-bold text-sm animate-bpSlideUp">
          <CircleAlert size={16} strokeWidth={2.5} /> {sp.error}
        </div>
      )}

      {creating && (
        <section className="bp-card p-4 mb-4">
          <SectionTitle icon={<Plus size={16} />} title="Crear club" />
          <form action={createClub} className="space-y-3">
            <ClubFields />
            <button className="bp-btn-primary w-full h-12 shadow-bp-coral">Crear club →</button>
            <p className="text-[11px] text-bp-inkSoft text-center">Quedas como dueño. Después sumas miembros por email.</p>
          </form>
        </section>
      )}

      {club && access && !creating && (
        <>
          <section className="bp-card p-4 mb-4">
            <SectionTitle icon={<Settings2 size={16} />} title="Datos del club" />
            <form action={updateClub} className="space-y-3">
              <input type="hidden" name="clubId" value={club.id} />
              <ClubFields name={club.name} slug={club.slug} description={club.description ?? ""} hue={club.coverHue} />
              <button className="bp-btn-primary w-full h-11">Guardar cambios</button>
            </form>
          </section>

          <section className="bp-card p-4 mb-4">
            <SectionTitle icon={<Users size={16} />} title={`Miembros · ${club.members.length}`} />
            <ul className="divide-y divide-dashed divide-bp-ink/20 -mt-1 mb-3">
              {club.members.map((m, i) => {
                const label = m.user.name ?? m.user.email;
                const isOwnerRow = m.role === "owner";
                const locked = isOwnerRow && (!access.isOwner || owners === 1);
                return (
                  <li key={m.id} className="flex items-center gap-2.5 py-2.5">
                    <Avatar name={label} src={m.user.image} size={38} hue={(i * 53 + 20) % 360} />
                    <div className="flex-1 min-w-0">
                      <div className="font-display font-bold text-sm truncate">
                        {label}{m.user.id === user.id && <span className="text-bp-inkSoft font-semibold"> · tú</span>}
                      </div>
                      <div className="text-[11px] text-bp-inkSoft truncate">{m.user.email}</div>
                    </div>
                    <form action={setRole}>
                      <input type="hidden" name="clubId" value={club.id} />
                      <input type="hidden" name="memberId" value={m.id} />
                      <AutoSubmitSelect
                        name="role"
                        label={`Rol de ${label}`}
                        defaultValue={isRole(m.role) ? m.role : "member"}
                        options={roleOptions(access.isOwner || isOwnerRow)}
                        disabled={locked}
                      />
                    </form>
                    <form action={removeMember}>
                      <input type="hidden" name="clubId" value={club.id} />
                      <input type="hidden" name="memberId" value={m.id} />
                      <ConfirmButton
                        message={`¿Quitar a ${label} del club?`}
                        label={`Quitar a ${label}`}
                        className="w-9 h-9 rounded-full border-[1.5px] border-bp-ink bg-bp-card grid place-items-center hover:bg-bp-coral hover:text-white transition-colors disabled:opacity-40"
                      >
                        <X size={15} strokeWidth={2.5} />
                      </ConfirmButton>
                    </form>
                  </li>
                );
              })}
            </ul>

            <form action={addMember} className="p-3 rounded-2xl bg-bp-bgAlt border-[1.5px] border-dashed border-bp-ink space-y-2">
              <input type="hidden" name="clubId" value={club.id} />
              <div className="font-display font-bold text-xs flex items-center gap-1.5"><UserPlus size={14} /> Sumar miembro</div>
              <input className="bp-input bg-bp-card" name="email" type="email" required list="bp-usuarios" placeholder="email de alguien que ya entró" />
              <datalist id="bp-usuarios">
                {others.map((u) => (
                  <option key={u.email} value={u.email}>{u.name ?? ""}</option>
                ))}
              </datalist>
              <div className="flex gap-2">
                <select name="role" defaultValue="member" aria-label="Rol" className="flex-1 h-11 px-3 rounded-2xl border-[1.5px] border-bp-ink bg-bp-card font-display font-bold text-sm">
                  {roleOptions(access.isOwner).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <button className="bp-btn bg-bp-yellow h-11 px-5">Sumar</button>
              </div>
            </form>
          </section>

          <section className="bp-card p-4 mb-4">
            <SectionTitle icon={<Newspaper size={16} />} title="Posts recientes" />
            {club.posts.length === 0 ? (
              <div className="text-center text-bp-inkSoft py-5 text-sm border-2 border-dashed border-bp-ink/20 rounded-2xl">Todavía no hay posts.</div>
            ) : (
              <ul className="space-y-2">
                {club.posts.map((p) => (
                  <li key={p.id} className="flex items-center gap-2.5 p-2.5 rounded-2xl border-[1.5px] border-bp-ink bg-bp-card">
                    <span className="w-9 h-9 rounded-xl border-[1.5px] border-bp-ink flex-shrink-0" style={{ background: p.tagColor ?? hueBg(p.hue) }} />
                    <div className="flex-1 min-w-0">
                      <div className="font-display font-bold text-sm truncate">{p.title}</div>
                      <div className="text-[11px] text-bp-inkSoft truncate">
                        {p.author.name ?? "—"} · {p.createdAt.toLocaleDateString("es", { day: "numeric", month: "short" })} · ♥ {p._count.likes} · 💬 {p._count.comments}
                      </div>
                    </div>
                    <form action={deletePost}>
                      <input type="hidden" name="clubId" value={club.id} />
                      <input type="hidden" name="postId" value={p.id} />
                      <ConfirmButton
                        message={`¿Eliminar el post "${p.title}"? No se puede deshacer.`}
                        label={`Eliminar ${p.title}`}
                        className="w-9 h-9 rounded-full border-[1.5px] border-bp-ink bg-bp-card grid place-items-center hover:bg-bp-coral hover:text-white transition-colors"
                      >
                        <Trash2 size={15} />
                      </ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {access.isOwner && (
            <details className="rounded-[22px] border-2 border-dashed border-bp-coral p-4 group">
              <summary className="font-display font-extrabold text-sm text-bp-coral cursor-pointer list-none flex items-center justify-between">
                Zona de peligro <span className="group-open:rotate-45 transition-transform"><Plus size={16} /></span>
              </summary>
              <form action={deleteClub} className="mt-3 space-y-2">
                <input type="hidden" name="clubId" value={club.id} />
                <p className="text-xs text-bp-inkMid">
                  Borra el club, sus miembros y reuniones. Los posts y agendas quedan sin club. Escribe <b className="font-mono">{club.slug}</b> para confirmar.
                </p>
                <input className="bp-input" name="confirm" autoComplete="off" placeholder={club.slug} />
                <button className="bp-btn w-full h-11 bg-bp-coral text-white">Borrar club</button>
              </form>
            </details>
          )}
        </>
      )}
    </main>
  );
}

function BackLink() {
  return (
    <Link href="/app" className="bp-btn text-xs px-3 py-1.5">
      <ArrowLeft size={14} /> App
    </Link>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <h2 className="font-display font-extrabold text-base tracking-tight flex items-center gap-2 mb-3">
      <span className="w-7 h-7 rounded-lg border-[1.5px] border-bp-ink bg-bp-bgAlt grid place-items-center">{icon}</span>
      {title}
    </h2>
  );
}

function ClubFields({ name = "", slug = "", description = "", hue = 12 }: { name?: string; slug?: string; description?: string; hue?: number }) {
  return (
    <>
      <label className="block">
        <span className="block font-display font-bold text-xs mb-1">Nombre</span>
        <input className="bp-input" name="name" required minLength={2} maxLength={60} defaultValue={name} placeholder="Bestpoint" />
      </label>
      <label className="block">
        <span className="block font-display font-bold text-xs mb-1">Enlace</span>
        <div className="flex items-center rounded-2xl border-[1.5px] border-bp-ink bg-bp-bgAlt overflow-hidden">
          <span className="pl-4 text-sm text-bp-inkSoft font-display font-semibold select-none">club/</span>
          <input className="flex-1 min-w-0 py-2.5 pr-4 bg-transparent font-display font-semibold outline-none" name="slug" maxLength={40} defaultValue={slug} placeholder="se arma con el nombre" />
        </div>
      </label>
      <label className="block">
        <span className="block font-display font-bold text-xs mb-1">Descripción</span>
        <textarea className="bp-input min-h-20 resize-y text-sm font-medium" name="description" maxLength={280} defaultValue={description} placeholder="¿De qué va el club?" />
      </label>
      <fieldset>
        <legend className="font-display font-bold text-xs mb-1.5">Color</legend>
        <div className="flex gap-2.5">
          {CLUB_HUES.map((h) => (
            <label key={h.hue} className="cursor-pointer" title={h.name}>
              <input type="radio" name="coverHue" value={h.hue} defaultChecked={h.hue === hue} className="peer sr-only" />
              <span
                className="block w-9 h-9 rounded-full border-2 border-bp-ink shadow-bp-sm transition-transform peer-checked:scale-110 peer-checked:shadow-bp-coral peer-focus-visible:ring-2 peer-focus-visible:ring-bp-coral"
                style={{ background: hueBg(h.hue) }}
              />
              <span className="sr-only">{h.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
