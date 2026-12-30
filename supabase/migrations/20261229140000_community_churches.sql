create table if not exists public.community_churches (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'parish' check (kind in ('parish', 'chapel')),
  name text not null check (char_length(name) between 2 and 160),
  address text check (address is null or char_length(address) <= 200),
  city text not null check (char_length(city) between 2 and 100),
  region text not null check (region in (
    'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA',
    'PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
  )),
  lat double precision not null check (lat between -35 and 6),
  lng double precision not null check (lng between -74 and -34),
  phone text check (phone is null or char_length(phone) <= 30),
  url text check (url is null or url ~* '^https?://'),
  services jsonb not null default '[]'::jsonb
    check (jsonb_typeof(services) = 'array' and jsonb_array_length(services) <= 30),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create or replace function public.community_churches_validar_services()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
begin
  if new.services is null or jsonb_typeof(new.services) <> 'array' or jsonb_array_length(new.services) > 30 then
    raise exception 'services inválido' using errcode = '23514';
  end if;
  for item in select value from jsonb_array_elements(new.services) loop
    if jsonb_typeof(item) <> 'object'
      or coalesce(item->>'kind', '') not in ('mass', 'confession', 'adoration')
      or coalesce(item->>'startTime', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or coalesce(item->>'rrule', '') !~ '^FREQ=WEEKLY;BYDAY=(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA)){0,6}$'
      or char_length(coalesce(item->>'note', '')) > 200
      or char_length(coalesce(item->>'locationNote', '')) > 200
    then
      raise exception 'Horário inválido no registro.' using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists community_churches_validar_services on public.community_churches;
create trigger community_churches_validar_services
  before insert on public.community_churches
  for each row execute function public.community_churches_validar_services();

grant select on table public.community_churches to anon, authenticated;
grant insert on table public.community_churches to authenticated;

alter table public.community_churches enable row level security;

drop policy if exists community_churches_select_public on public.community_churches;
create policy community_churches_select_public
  on public.community_churches for select to anon, authenticated
  using (true);

drop policy if exists community_churches_insert_own on public.community_churches;
create policy community_churches_insert_own
  on public.community_churches for insert to authenticated
  with check ((select auth.uid()) = created_by);
