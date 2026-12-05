/**
 * TeamWeave Supabase persistence (Phase 1)
 *
 * Uses the PostgREST API directly (fetch) so no extra dependency is needed.
 * The whole WorkspaceState is stored as one JSONB row in `workspace_state`.
 * Row-level tables in supabase/schema.sql are the Phase 2 migration target.
 *
 * Server-side only: never import this from a client component.
 */

import type { WorkspaceState } from "@/types/teamweave";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
// Prefer the service role key (server only, bypasses RLS). Fall back to anon key.
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";
const WORKSPACE_KEY = process.env.TEAMWEAVE_WORKSPACE_KEY || "default";

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

function restHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

/**
 * Load the workspace state from Supabase.
 * Returns null only when the table is reachable but has no row yet.
 * Throws on HTTP/network errors so callers never overwrite real data
 * with seed data after a transient failure.
 */
export async function loadStateFromSupabase(): Promise<WorkspaceState | null> {
  const url =
    `${SUPABASE_URL}/rest/v1/workspace_state` +
    `?workspace_key=eq.${encodeURIComponent(WORKSPACE_KEY)}&select=state`;
  const res = await fetch(url, { headers: restHeaders(), cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Supabase load failed: ${res.status} ${await res.text()}`);
  }
  const rows = (await res.json()) as Array<{ state: WorkspaceState }>;
  return rows.length > 0 ? rows[0].state : null;
}

/** Upsert the workspace state into Supabase. Throws on failure. */
export async function saveStateToSupabase(state: WorkspaceState): Promise<void> {
  const url = `${SUPABASE_URL}/rest/v1/workspace_state`;
  const res = await fetch(url, {
    method: "POST",
    headers: restHeaders({
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify({
      workspace_key: WORKSPACE_KEY,
      state,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error(`Supabase save failed: ${res.status} ${await res.text()}`);
  }
}
