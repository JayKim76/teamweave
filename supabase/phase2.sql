-- TeamWeave Phase 2 migration
-- Run AFTER schema.sql (v2), in the Supabase SQL Editor, exactly once.
-- The Phase 2 normalized tables from v2 are still empty and unused, so this
-- script drops and recreates them with TEXT primary keys that match the
-- app-level ids (proj-1, t-1, ...). public.workspace_state (Phase 1) is
-- NOT touched: the app auto-migrates its JSON into these tables on first
-- read with TEAMWEAVE_STORAGE=tables.

drop table if exists public.tasks cascade;
drop table if exists public.messages cascade;
drop table if exists public.wiki_pages cascade;
drop table if exists public.key_results cascade;
drop table if exists public.objectives cascade;
drop table if exists public.projects cascade;
drop table if exists public.workspace_members cascade;
drop table if exists public.workspaces cascade;

create table public.workspaces (
  id text primary key,
  name text not null,
  plan text not null default 'free' check (plan in ('free', 'starter', 'pro')),
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'guest')),
  display_name text not null,
  created_at timestamptz not null default now()
);

create table public.projects (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  name text not null,
  description text,
  color text not null default '#4f46e5',
  created_at timestamptz not null default now()
);

create table public.objectives (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  title text not null,
  quarter text not null default '2026 Q4',
  created_at timestamptz not null default now()
);

create table public.key_results (
  id text primary key,
  objective_id text not null references public.objectives(id) on delete cascade,
  title text not null,
  target_value integer not null default 100
);

create table public.tasks (
  id text primary key,
  project_id text not null references public.projects(id) on delete cascade,
  key_result_id text references public.key_results(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'request' check (status in ('request', 'progress', 'feedback', 'done', 'hold')),
  assignee_name text not null,
  due_date text,
  comments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.messages (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  project_id text references public.projects(id) on delete set null,
  sender_name text not null,
  content text not null,
  converted_task_id text references public.tasks(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.wiki_pages (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  parent_id text references public.wiki_pages(id) on delete cascade,
  icon text not null default '📄',
  title text not null,
  category text not null default '일반',
  content text not null default '',
  blocks jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  public_slug text unique,
  embedding vector(1536),
  updated_at timestamptz not null default now()
);

-- Login accounts allowed to open a workspace (Phase 2 auth gate).
-- The app server (service role) manages rows here; the first sign-in
-- auto-joins the default workspace.
create table if not exists public.workspace_access (
  workspace_key text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'guest')),
  display_name text not null default '',
  created_at timestamptz not null default now(),
  primary key (workspace_key, user_id)
);

create index idx_tasks_project on public.tasks(project_id);
create index idx_projects_workspace on public.projects(workspace_id);
create index idx_messages_workspace on public.messages(workspace_id);
create index idx_wiki_workspace on public.wiki_pages(workspace_id);

-- RLS: enabled on every table. The app server uses the service role key
-- (bypasses RLS) AFTER verifying the Supabase Auth session and a
-- workspace_access row in src/lib/auth.ts. These policies are the
-- defense-in-depth layer for any future per-user client access.
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
alter table public.objectives enable row level security;
alter table public.key_results enable row level security;
alter table public.tasks enable row level security;
alter table public.messages enable row level security;
alter table public.wiki_pages enable row level security;
alter table public.workspace_access enable row level security;

create or replace function public.has_workspace_access(ws_key text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_access
    where workspace_key = ws_key and user_id = auth.uid()
  );
$$;

-- workspace_access: a signed-in user can read only their own rows.
create policy "read own access rows" on public.workspace_access
  for select using (user_id = auth.uid());

-- Normalized tables are keyed by the app workspace id; the default
-- workspace uses workspace_key 'default' (its workspaces.id is 'ws-default').
-- Policies below grant signed-in members read access; all writes go
-- through the app server with the service role key.
create policy "members read workspaces" on public.workspaces
  for select using (public.has_workspace_access('default'));
create policy "members read members" on public.workspace_members
  for select using (public.has_workspace_access('default'));
create policy "members read projects" on public.projects
  for select using (public.has_workspace_access('default'));
create policy "members read objectives" on public.objectives
  for select using (public.has_workspace_access('default'));
create policy "members read key_results" on public.key_results
  for select using (public.has_workspace_access('default'));
create policy "members read tasks" on public.tasks
  for select using (public.has_workspace_access('default'));
create policy "members read messages" on public.messages
  for select using (public.has_workspace_access('default'));
create policy "members read wiki" on public.wiki_pages
  for select using (public.has_workspace_access('default'));
create policy "public read published wiki" on public.wiki_pages
  for select using (is_published = true);
