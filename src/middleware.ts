import { auth } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";
import { isPlatformAdmin } from "@/lib/admins";

const NARRADOR = "/narrador";
const NARRADOR_COOKIE = "narrador_disp";

// /narrador/* -> NARRADOR_UPSTREAM (túnel de Tailscale + prefijo secreto del puente en la PC).
// Llave 1: sesión de bestpoint con un email de ADMIN_EMAILS. Llave 2 (en la PC): el teléfono emparejado.
// La URL del túnel se lee al momento: no queda en el build ni en el navegador.
function narrador(req: NextRequest, email: string | null | undefined, isAuth: boolean) {
  const upstream = process.env.NARRADOR_UPSTREAM?.replace(/\/+$/, "");
  if (!upstream) return new NextResponse("Not found", { status: 404 });
  if (!isAuth) return NextResponse.redirect(new URL("/signin", req.nextUrl));
  if (!isPlatformAdmin(email)) return new NextResponse("Not found", { status: 404 });

  const rest = req.nextUrl.pathname.slice(NARRADOR.length) || "/";
  const target = new URL(upstream + rest + req.nextUrl.search);
  // Hacia la PC solo viaja la cookie de Narrador; la sesión de bestpoint se queda acá.
  const headers = new Headers(req.headers);
  const keep = (req.headers.get("cookie") ?? "")
    .split(";")
    .map((c) => c.trim())
    .filter((c) => c.startsWith(`${NARRADOR_COOKIE}=`));
  if (keep.length) headers.set("cookie", keep.join("; "));
  else headers.delete("cookie");
  return NextResponse.rewrite(target, { request: { headers } });
}

export default auth((req) => {
  const { nextUrl, auth: session } = req;
  const isAuth = !!session;
  const path = nextUrl.pathname;
  if (path === NARRADOR || path.startsWith(`${NARRADOR}/`)) return narrador(req, session?.user?.email, isAuth);

  const isAuthPage = path.startsWith("/signin");
  const isPublic = path === "/" || path.startsWith("/api/auth");
  if (isAuthPage && isAuth) return NextResponse.redirect(new URL("/app", nextUrl));
  if (!isAuth && !isPublic && !isAuthPage) return NextResponse.redirect(new URL("/signin", nextUrl));
});

// La segunda y tercera entrada cubren los archivos de Narrador con punto (audio.wav, pcm-worklet.js).
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.).*)", "/narrador", "/narrador/:path*"] };
