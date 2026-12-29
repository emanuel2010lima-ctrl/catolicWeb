create table if not exists public.patristica_reading_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  chapter_index integer not null check (chapter_index >= 0),
  scroll_top integer not null default 0 check (scroll_top >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

grant select, insert, update on table public.patristica_reading_progress to authenticated;

alter table public.patristica_reading_progress enable row level security;

drop policy if exists patristica_reading_progress_select_own on public.patristica_reading_progress;
create policy patristica_reading_progress_select_own
  on public.patristica_reading_progress for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists patristica_reading_progress_insert_own on public.patristica_reading_progress;
create policy patristica_reading_progress_insert_own
  on public.patristica_reading_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists patristica_reading_progress_update_own on public.patristica_reading_progress;
create policy patristica_reading_progress_update_own
  on public.patristica_reading_progress for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
