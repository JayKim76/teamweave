/**
 * TeamWeave Phase 2 store: row-level Supabase tables.
 *
 * Activated when TEAMWEAVE_STORAGE=tables and Supabase env vars are set.
 * On first read, if the projects table is empty, the Phase 1 state
 * (workspace_state JSON, or the seed) is migrated into the tables.
 * Server-side only.
 */

import type {
  ChatMessage,
  Project,
  Task,
  TaskStatus,
  WikiBlock,
  WikiPage,
  WorkspaceState,
} from "@/types/teamweave";
import { isSupabaseConfigured, loadStateFromSupabase } from "./supabase-rest";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";
export const WORKSPACE_KEY = process.env.TEAMWEAVE_WORKSPACE_KEY || "default";
const WS_ID = `ws-${WORKSPACE_KEY}`;

export function isTablesMode(): boolean {
  return process.env.TEAMWEAVE_STORAGE === "tables" && isSupabaseConfigured();
}

function headers(extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function rest<T>(
  path: string,
  init: RequestInit & { expectOk?: boolean } = {}
): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: headers((init.headers as Record<string, string>) || {}),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Supabase tables ${init.method || "GET"} ${path}: ${res.status} ${await res.text()}`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

const select = <T>(path: string) => rest<T[]>(path);
const insert = (table: string, rows: unknown, upsert = false) =>
  rest(table, {
    method: "POST",
    headers: {
      Prefer: upsert
        ? "resolution=merge-duplicates,return=minimal"
        : "return=minimal",
    },
    body: JSON.stringify(rows),
  });
const patch = (path: string, body: unknown) =>
  rest(path, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(body),
  });
const remove = (path: string) => rest(path, { method: "DELETE" });

type Row = Record<string, unknown>;
const s = (v: unknown, fallback = ""): string =>
  typeof v === "string" ? v : fallback;
const iso = (v: unknown): string =>
  typeof v === "string" ? v : new Date().toISOString();

function rowToTask(r: Row): Task {
  return {
    id: s(r.id),
    projectId: s(r.project_id),
    keyResultId: (r.key_result_id as string) || undefined,
    title: s(r.title),
    description: s(r.description),
    status: s(r.status, "request") as TaskStatus,
    assignee: s(r.assignee_name),
    dueDate: s(r.due_date),
    comments: Array.isArray(r.comments) ? (r.comments as Task["comments"]) : [],
    createdAt: iso(r.created_at),
  };
}

function rowToMessage(r: Row): ChatMessage {
  return {
    id: s(r.id),
    projectId: s(r.project_id),
    sender: s(r.sender_name),
    content: s(r.content),
    convertedTaskId: (r.converted_task_id as string) || undefined,
    createdAt: iso(r.created_at),
  };
}

function rowToWiki(r: Row): WikiPage {
  return {
    id: s(r.id),
    parentId: (r.parent_id as string) ?? null,
    projectId: typeof r.project_id === "string" ? r.project_id : null,
    icon: s(r.icon, "📄"),
    title: s(r.title),
    category: s(r.category, "일반"),
    content: s(r.content),
    blocks: Array.isArray(r.blocks) ? (r.blocks as WikiBlock[]) : [],
    isPublished: Boolean(r.is_published),
    publicSlug: (r.public_slug as string) || undefined,
    updatedAt: iso(r.updated_at),
  };
}

async function migrateStateIntoTables(state: WorkspaceState): Promise<void> {
  await insert(
    "workspaces",
    { id: WS_ID, name: state.workspaceName, plan: "free" },
    true
  );
  if (state.members.length) {
    await insert(
      "workspace_members",
      state.members.map((m, i) => ({
        id: `${WS_ID}-member-${i + 1}`,
        workspace_id: WS_ID,
        display_name: m,
        role: i === 0 ? "owner" : "member",
      })),
      true
    );
  }
  if (state.projects.length) {
    await insert(
      "projects",
      state.projects.map((p) => ({
        id: p.id,
        workspace_id: WS_ID,
        name: p.name,
        description: p.description,
        color: p.color,
      })),
      true
    );
  }
  if (state.objectives.length) {
    await insert(
      "objectives",
      state.objectives.map((o) => ({
        id: o.id,
        workspace_id: WS_ID,
        title: o.title,
        quarter: o.quarter,
      })),
      true
    );
    const krs = state.objectives.flatMap((o) =>
      o.keyResults.map((kr) => ({
        id: kr.id,
        objective_id: o.id,
        title: kr.title,
      }))
    );
    if (krs.length) await insert("key_results", krs, true);
  }
  if (state.tasks.length) {
    await insert(
      "tasks",
      state.tasks.map((t) => ({
        id: t.id,
        project_id: t.projectId,
        key_result_id: t.keyResultId || null,
        title: t.title,
        description: t.description,
        status: t.status,
        assignee_name: t.assignee,
        due_date: t.dueDate,
        comments: t.comments,
        created_at: t.createdAt,
      })),
      true
    );
  }
  if (state.messages.length) {
    await insert(
      "messages",
      state.messages.map((m) => ({
        id: m.id,
        workspace_id: WS_ID,
        project_id: m.projectId,
        sender_name: m.sender,
        content: m.content,
        converted_task_id: m.convertedTaskId || null,
        created_at: m.createdAt,
      })),
      true
    );
  }
  if (state.wikiPages.length) {
    const pages = [...state.wikiPages].sort((a, b) =>
      (a.parentId ? 1 : 0) - (b.parentId ? 1 : 0)
    );
    await insert(
      "wiki_pages",
      pages.map((w) => ({
        id: w.id,
        workspace_id: WS_ID,
        parent_id: w.parentId ?? null,
        ...(w.projectId ? { project_id: w.projectId } : {}),
        icon: w.icon || "📄",
        title: w.title,
        category: w.category,
        content: w.content,
        blocks: w.blocks || [],
        is_published: Boolean(w.isPublished),
        public_slug: w.publicSlug || null,
        updated_at: w.updatedAt,
      })),
      true
    );
  }
}

export async function tablesReadWorkspace(
  fallbackState: WorkspaceState
): Promise<WorkspaceState> {
  const projects = await select<Row>(
    `projects?workspace_id=eq.${WS_ID}&select=*&order=created_at.asc`
  );
  if (projects.length === 0) {
    const phase1 = await loadStateFromSupabase().catch(() => null);
    await migrateStateIntoTables(phase1 ?? fallbackState);
    return tablesReadWorkspace(fallbackState);
  }

  const [wsRows, memberRows, taskRows, messageRows, wikiRows, objectiveRows, krRows] =
    await Promise.all([
      select<Row>(`workspaces?id=eq.${WS_ID}&select=*`),
      select<Row>(
        `workspace_members?workspace_id=eq.${WS_ID}&select=*&order=created_at.asc`
      ),
      select<Row>(`tasks?select=*&order=created_at.desc`),
      select<Row>(
        `messages?workspace_id=eq.${WS_ID}&select=*&order=created_at.asc`
      ),
      select<Row>(
        `wiki_pages?workspace_id=eq.${WS_ID}&select=*&order=updated_at.asc`
      ),
      select<Row>(
        `objectives?workspace_id=eq.${WS_ID}&select=*&order=created_at.asc`
      ),
      select<Row>(`key_results?select=*`),
    ]);

  const projectIds = new Set(projects.map((p) => s(p.id)));
  return {
    workspaceName: s(wsRows[0]?.name, fallbackState.workspaceName),
    members: memberRows.map((m) => s(m.display_name)),
    projects: projects.map((p) => ({
      id: s(p.id),
      name: s(p.name),
      description: s(p.description),
      color: s(p.color, "#4f46e5"),
    })),
    tasks: taskRows
      .filter((t) => projectIds.has(s(t.project_id)))
      .map(rowToTask),
    messages: messageRows.map(rowToMessage),
    wikiPages: wikiRows.map(rowToWiki),
    objectives: objectiveRows.map((o) => ({
      id: s(o.id),
      title: s(o.title),
      quarter: s(o.quarter),
      keyResults: krRows
        .filter((kr) => s(kr.objective_id) === s(o.id))
        .map((kr) => ({ id: s(kr.id), title: s(kr.title) })),
    })),
  };
}

export async function tablesWriteWorkspace(
  state: WorkspaceState
): Promise<void> {
  // Full sync (rare path): clear this workspace's rows, then re-insert.
  const taskIds = await select<Row>(`tasks?select=id`);
  void taskIds;
  await remove(`messages?workspace_id=eq.${WS_ID}`);
  await remove(`wiki_pages?workspace_id=eq.${WS_ID}`);
  const projects = await select<Row>(
    `projects?workspace_id=eq.${WS_ID}&select=id`
  );
  for (const p of projects) {
    await remove(`tasks?project_id=eq.${s(p.id)}`);
  }
  await remove(`projects?workspace_id=eq.${WS_ID}`);
  const objectives = await select<Row>(
    `objectives?workspace_id=eq.${WS_ID}&select=id`
  );
  for (const o of objectives) {
    await remove(`key_results?objective_id=eq.${s(o.id)}`);
  }
  await remove(`objectives?workspace_id=eq.${WS_ID}`);
  await remove(`workspace_members?workspace_id=eq.${WS_ID}`);
  await remove(`workspaces?id=eq.${WS_ID}`);
  await migrateStateIntoTables(state);
}

export async function tablesAddTask(task: Task): Promise<Task> {
  await insert("tasks", {
    id: task.id,
    project_id: task.projectId,
    key_result_id: task.keyResultId || null,
    title: task.title,
    description: task.description,
    status: task.status,
    assignee_name: task.assignee,
    due_date: task.dueDate,
    comments: task.comments,
    created_at: task.createdAt,
  });
  return task;
}

export async function tablesUpdateTaskStatus(
  taskId: string,
  status: TaskStatus
): Promise<Task | null> {
  await patch(`tasks?id=eq.${taskId}`, { status });
  const rows = await select<Row>(`tasks?id=eq.${taskId}&select=*`);
  return rows.length ? rowToTask(rows[0]) : null;
}

export async function tablesAddTaskComment(
  taskId: string,
  comment: Task["comments"][number]
): Promise<Task | null> {
  const rows = await select<Row>(`tasks?id=eq.${taskId}&select=*`);
  if (!rows.length) return null;
  const task = rowToTask(rows[0]);
  task.comments.push(comment);
  await patch(`tasks?id=eq.${taskId}`, { comments: task.comments });
  return task;
}

export async function tablesAddMessage(msg: ChatMessage): Promise<ChatMessage> {
  await insert("messages", {
    id: msg.id,
    workspace_id: WS_ID,
    project_id: msg.projectId,
    sender_name: msg.sender,
    content: msg.content,
    converted_task_id: msg.convertedTaskId || null,
    created_at: msg.createdAt,
  });
  return msg;
}

export async function tablesConvertMessageToTask(
  message: ChatMessage,
  task: Task
): Promise<void> {
  await tablesAddTask(task);
  await patch(`messages?id=eq.${message.id}`, { converted_task_id: task.id });
}

export async function tablesGetMessage(
  messageId: string
): Promise<ChatMessage | null> {
  const rows = await select<Row>(`messages?id=eq.${messageId}&select=*`);
  return rows.length ? rowToMessage(rows[0]) : null;
}

export async function tablesAddWikiPage(page: WikiPage): Promise<WikiPage> {
  const row: Record<string, unknown> = {
    id: page.id,
    workspace_id: WS_ID,
    parent_id: page.parentId ?? null,
    icon: page.icon || "📄",
    title: page.title,
    category: page.category,
    content: page.content,
    blocks: page.blocks || [],
    is_published: Boolean(page.isPublished),
    public_slug: page.publicSlug || null,
    updated_at: page.updatedAt,
  };
  if (page.projectId) row.project_id = page.projectId;
  try {
    await insert("wiki_pages", row);
  } catch (e) {
    // phase3.sql not run yet: retry without project_id so writes keep working.
    if (row.project_id && String(e).includes("project_id")) {
      delete row.project_id;
      await insert("wiki_pages", row);
    } else {
      throw e;
    }
  }
  return page;
}

export async function tablesUpdateWikiPage(
  page: WikiPage
): Promise<WikiPage> {
  const body: Record<string, unknown> = {
    title: page.title,
    icon: page.icon || "📄",
    category: page.category,
    content: page.content,
    blocks: page.blocks || [],
    is_published: Boolean(page.isPublished),
    public_slug: page.publicSlug || null,
    updated_at: page.updatedAt,
    project_id: page.projectId ?? null,
  };
  try {
    await patch(`wiki_pages?id=eq.${page.id}`, body);
  } catch (e) {
    if (String(e).includes("project_id")) {
      delete body.project_id;
      await patch(`wiki_pages?id=eq.${page.id}`, body);
    } else {
      throw e;
    }
  }
  return page;
}

export async function tablesGetPublishedWikiBySlug(
  slug: string
): Promise<WikiPage | null> {
  const rows = await select<Row>(
    `wiki_pages?public_slug=eq.${encodeURIComponent(slug)}&is_published=eq.true&select=*`
  );
  return rows.length ? rowToWiki(rows[0]) : null;
}

export async function tablesRemoveWikiPage(id: string): Promise<boolean> {
  const rows = await select<Row>(`wiki_pages?id=eq.${id}&select=id`);
  if (!rows.length) return false;
  // Child pages are removed by the parent_id FK (on delete cascade).
  await remove(`wiki_pages?id=eq.${id}`);
  return true;
}

export async function tablesAddProject(project: Project): Promise<Project> {
  await insert("projects", {
    id: project.id,
    workspace_id: WS_ID,
    name: project.name,
    description: project.description,
    color: project.color,
  });
  return project;
}

export async function tablesRemoveProject(id: string): Promise<boolean> {
  const rows = await select<Row>(`projects?id=eq.${id}&select=id`);
  if (!rows.length) return false;
  await remove(`messages?project_id=eq.${id}`);
  await remove(`tasks?project_id=eq.${id}`);
  await remove(`projects?id=eq.${id}`);
  return true;
}
