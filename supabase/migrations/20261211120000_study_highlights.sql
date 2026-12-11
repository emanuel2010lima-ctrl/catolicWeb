create table if not exists public.study_highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  page_path text not null,
  quote text not null,
  reflection text not null default '',
  prefix text not null default '',
  suffix text not null default '',
  created_at timestamptz not null default now()
);

alter table public.study_highlights
  add column if not exists reflection text not null default '';

create index if not exists study_highlights_user_page_idx
  on public.study_highlights (user_id, page_path);

grant select, insert, update, delete on table public.study_highlights to authenticated;
alter table public.study_highlights enable row level security;

drop policy if exists study_highlights_select_own on public.study_highlights;
create policy study_highlights_select_own on public.study_highlights
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists study_highlights_insert_own on public.study_highlights;
create policy study_highlights_insert_own on public.study_highlights
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists study_highlights_update_own on public.study_highlights;
create policy study_highlights_update_own on public.study_highlights
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists study_highlights_delete_own on public.study_highlights;
create policy study_highlights_delete_own on public.study_highlights
  for delete to authenticated using ((select auth.uid()) = user_id);
