-- TeamWeave (팀위브) Supabase PostgreSQL + pgvector Schema v2
-- Run this whole file once in the Supabase SQL Editor.
--
-- Phase 1 (live now): public.workspace_state holds the whole workspace
--   state as JSONB and is what src/lib/store.ts reads/writes when
--   Supabase env vars are set.
-- Phase 2 (prepared, not wired yet): the normalized tables below
--   (workspaces, projects, tasks, ...) with RLS member policies.
--   src/lib/store.ts does not query them yet.

create extension if not exists vector;

-- ---------------------------------------------------------------------------
-- Phase 1: workspace state (JSONB)
-- ---------------------------------------------------------------------------
create table if not exists public.workspace_state (
  workspace_key text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.workspace_state enable row level security;

-- The app server should use SUPABASE_SERVICE_ROLE_KEY (bypasses RLS).
-- This permissive policy exists only so the anon key can be used for
-- local/demo setups. Do NOT rely on it for production security:
-- real access control arrives with Supabase Auth in Phase 2.
drop policy if exists "workspace_state demo access" on public.workspace_state;
create policy "workspace_state demo access"
  on public.workspace_state
  for all
  using (true)
  with check (true);

-- ---------------------------------------------------------------------------
-- Phase 2: normalized tables (prepared for the row-level migration)
-- ---------------------------------------------------------------------------
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'free' check (plan in ('free', 'starter', 'pro')),
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'guest')),
  display_name text not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  description text,
  color text not null default '#4f46e5',
  created_at timestamptz not null default now()
);

create table if not exists public.objectives (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  quarter text not null default '2026 Q4',
  created_at timestamptz not null default now()
);

create table if not exists public.key_results (
  id uuid primary key default gen_random_uuid(),
  objective_id uuid not null references public.objectives(id) on delete cascade,
  title text not null,
  target_value integer not null default 100
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  key_result_id uuid references public.key_results(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'request' check (status in ('request', 'progress', 'feedback', 'done', 'hold')),
  assignee_name text not null,
  due_date text,
  comments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  sender_name text not null,
  content text not null,
  converted_task_id uuid references public.tasks(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.wiki_pages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  parent_id uuid references public.wiki_pages(id) on delete cascade,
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

create index if not exists idx_tasks_project on public.tasks(project_id);
create index if not exists idx_messages_workspace on public.messages(workspace_id);
create index if not exists idx_wiki_workspace on public.wiki_pages(workspace_id);
create index if not exists idx_members_user on public.workspace_members(user_id);

-- ---------------------------------------------------------------------------
-- Phase 2 RLS: members can access only their own workspaces.
-- (Policies are inert until the app switches to per-user Supabase clients.)
-- ---------------------------------------------------------------------------
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
alter table public.objectives enable row level security;
alter table public.key_results enable row level security;
alter table public.tasks enable row level security;
alter table public.messages enable row level security;
alter table public.wiki_pages enable row level security;

create or replace function public.is_workspace_member(ws uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = ws and user_id = auth.uid()
  );
$$;

drop policy if exists "members can read workspace" on public.workspaces;
create policy "members can read workspace" on public.workspaces
  for select using (public.is_workspace_member(id));

drop policy if exists "members can read own membership" on public.workspace_members;
create policy "members can read own membership" on public.workspace_members
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "members full access projects" on public.projects;
create policy "members full access projects" on public.projects
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "members full access objectives" on public.objectives;
create policy "members full access objectives" on public.objectives
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "members full access messages" on public.messages;
create policy "members full access messages" on public.messages
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "members full access wiki" on public.wiki_pages;
create policy "members full access wiki" on public.wiki_pages
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "public can read published wiki" on public.wiki_pages;
create policy "public can read published wiki" on public.wiki_pages
  for select using (is_published = true);

-- key_results / tasks are scoped through their parent rows.
drop policy if exists "members full access key_results" on public.key_results;
create policy "members full access key_results" on public.key_results
  for all using (
    exists (
      select 1 from public.objectives o
      where o.id = objective_id and public.is_workspace_member(o.workspace_id)
    )
  )
  with check (
    exists (
      select 1 from public.objectives o
      where o.id = objective_id and public.is_workspace_member(o.workspace_id)
    )
  );

drop policy if exists "members full access tasks" on public.tasks;
create policy "members full access tasks" on public.tasks
  for all using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and public.is_workspace_member(p.workspace_id)
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and public.is_workspace_member(p.workspace_id)
    )
  );
