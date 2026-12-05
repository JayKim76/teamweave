-- TeamWeave Phase 3 migration
-- Run AFTER phase2.sql, in the Supabase SQL Editor, exactly once.
-- Adds the owning workspace project to wiki pages.
-- NULL project_id means a common (shared) document shown for every project.

alter table public.wiki_pages
  add column if not exists project_id text
  references public.projects(id) on delete set null;

create index if not exists idx_wiki_project on public.wiki_pages(project_id);
