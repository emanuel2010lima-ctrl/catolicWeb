grant update on table public.community_churches to authenticated;

drop policy if exists community_churches_update_own on public.community_churches;
create policy community_churches_update_own
  on public.community_churches for update to authenticated
  using ((select auth.uid()) = created_by)
  with check ((select auth.uid()) = created_by);

drop trigger if exists community_churches_validar_services on public.community_churches;
create trigger community_churches_validar_services
  before insert or update on public.community_churches
  for each row execute function public.community_churches_validar_services();

create table if not exists public.community_church_update_requests (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  church_id text not null check (char_length(church_id) between 1 and 500),
  church_name text not null check (char_length(church_name) between 1 and 300),
  church_address text check (church_address is null or char_length(church_address) <= 500),
  church_city text check (church_city is null or char_length(church_city) <= 200),
  church_region text check (church_region is null or char_length(church_region) <= 100),
  message text not null check (char_length(message) between 10 and 1000),
  created_at timestamptz not null default now()
);

revoke all on table public.community_church_update_requests from anon, authenticated;
grant insert on table public.community_church_update_requests to authenticated;

alter table public.community_church_update_requests enable row level security;

drop policy if exists community_church_update_requests_insert_own on public.community_church_update_requests;
create policy community_church_update_requests_insert_own
  on public.community_church_update_requests for insert to authenticated
  with check ((select auth.uid()) = requested_by);
