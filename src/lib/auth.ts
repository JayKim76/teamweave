/**
 * TeamWeave Phase 2 auth: Supabase Auth (GoTrue REST) + workspace access gate.
 *
 * Enforcement is active only when TEAMWEAVE_AUTH=on and Supabase is
 * configured. The app server verifies the session token with Supabase,
 * then checks a workspace_access row before serving workspace data.
 * Server-side only.
 */

import type { NextRequest } from "next/server";
import { isSupabaseConfigured } from "./supabase-rest";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const WORKSPACE_KEY = process.env.TEAMWEAVE_WORKSPACE_KEY || "default";
export const SESSION_COOKIE = "tw_session";

export function isAuthEnforced(): boolean {
  return process.env.TEAMWEAVE_AUTH === "on" && isSupabaseConfigured();
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export async function verifyAccessToken(
  token: string
): Promise<AuthUser | null> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: ANON_KEY || SERVICE_KEY,
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const u = (await res.json()) as {
    id: string;
    email?: string;
    user_metadata?: { display_name?: string };
  };
  return {
    id: u.id,
    email: u.email || "",
    displayName: u.user_metadata?.display_name || u.email || "",
  };
}

async function serviceRest(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers as Record<string, string>),
    },
    cache: "no-store",
  });
}

export async function hasWorkspaceAccess(userId: string): Promise<boolean> {
  const res = await serviceRest(
    `workspace_access?workspace_key=eq.${WORKSPACE_KEY}&user_id=eq.${userId}&select=user_id`
  );
  if (!res.ok) return false;
  const rows = (await res.json()) as unknown[];
  return rows.length > 0;
}

/** First sign-in auto-joins the default workspace (MVP bootstrap). */
export async function ensureWorkspaceAccess(user: AuthUser): Promise<void> {
  if (await hasWorkspaceAccess(user.id)) return;
  await serviceRest("workspace_access", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({
      workspace_key: WORKSPACE_KEY,
      user_id: user.id,
      role: "member",
      display_name: user.displayName,
    }),
  });
}

export function sessionTokenFromRequest(req: NextRequest | Request): string | null {
  const cookie = req.headers.get("cookie") || "";
  const match = cookie.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/** Returns the authorized user, or null when the request must be rejected. */
export async function authorizeRequest(
  req: NextRequest | Request
): Promise<AuthUser | null> {
  if (!isAuthEnforced()) return { id: "demo", email: "", displayName: "" };
  const token = sessionTokenFromRequest(req);
  if (!token) return null;
  const user = await verifyAccessToken(token);
  if (!user) return null;
  if (!(await hasWorkspaceAccess(user.id))) return null;
  return user;
}
