import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  ensureWorkspaceAccess,
  verifyAccessToken,
} from "@/lib/auth";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
// The anon key is preferred for GoTrue calls; fall back to the service
// role key so sign-in keeps working when only the service key is set.
const ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "";

async function gotrue(
  path: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, data };
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const mode = String(body?.mode || "");

  if (mode === "signout") {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, "", { maxAge: 0, path: "/" });
    return res;
  }

  const email = String(body?.email || "").trim();
  const password = String(body?.password || "");
  if (!email || password.length < 6) {
    return NextResponse.json(
      { error: "이메일과 6자 이상의 비밀번호가 필요합니다." },
      { status: 400 }
    );
  }

  if (mode === "signup") {
    const displayName = String(body?.displayName || "").trim();
    const { ok, data } = await gotrue("signup", {
      email,
      password,
      data: { display_name: displayName },
    });
    if (!ok) {
      const errData = data as {
        msg?: string;
        message?: string;
        error_description?: string;
      };
      return NextResponse.json(
        {
          error: String(
            errData.msg ||
              errData.message ||
              errData.error_description ||
              "가입에 실패했습니다."
          ),
        },
        { status: 400 }
      );
    }
    if (data.access_token) {
      const user = await verifyAccessToken(String(data.access_token));
      if (user) await ensureWorkspaceAccess(user);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE, String(data.access_token), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: Number(data.expires_in || 3600),
      });
      return res;
    }
    // Email confirmation is enabled on the Supabase project.
    return NextResponse.json({ ok: true, needsEmailConfirm: true });
  }

  if (mode === "signin") {
    const { ok, data } = await gotrue("token?grant_type=password", {
      email,
      password,
    });
    if (!ok || !data.access_token) {
      const errData = data as {
        msg?: string;
        message?: string;
        error_description?: string;
      };
      return NextResponse.json(
        {
          error: String(
            errData.error_description ||
              errData.msg ||
              errData.message ||
              "이메일 또는 비밀번호가 올바르지 않습니다."
          ),
        },
        { status: 401 }
      );
    }
    const user = await verifyAccessToken(String(data.access_token));
    if (user) await ensureWorkspaceAccess(user);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, String(data.access_token), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Number(data.expires_in || 3600),
    });
    return res;
  }

  return NextResponse.json({ error: "지원하지 않는 모드입니다." }, { status: 400 });
}
