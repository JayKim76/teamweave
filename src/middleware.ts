import { NextResponse, type NextRequest } from "next/server";

/**
 * Phase 2 auth gate (cookie presence only; token validity and workspace
 * access are verified in the API routes via src/lib/auth.ts).
 * Active only when TEAMWEAVE_AUTH=on.
 */
export function middleware(req: NextRequest) {
  if (process.env.TEAMWEAVE_AUTH !== "on") return NextResponse.next();

  const { pathname } = req.nextUrl;
  const isPublic =
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/p/") ||
    pathname === "/";
  if (isPublic) return NextResponse.next();

  const hasSession = Boolean(req.cookies.get("tw_session")?.value);
  if (hasSession) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "로그인이 필요합니다." },
      { status: 401 }
    );
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/app/:path*", "/api/:path*"],
};
