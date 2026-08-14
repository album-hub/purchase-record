-- Fansign Manager cloud snapshot storage for Supabase.
-- Run this entire file once in Supabase Dashboard > SQL Editor.

create table if not exists public.user_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  version bigint not null default 1 check (version > 0)
);

create index if not exists user_data_user_id_idx
  on public.user_data (user_id);

alter table public.user_data enable row level security;

revoke all on table public.user_data from anon;
grant select, insert, update, delete on table public.user_data to authenticated;

drop policy if exists "Users can read their own Fansign data" on public.user_data;
create policy "Users can read their own Fansign data"
  on public.user_data
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own Fansign data" on public.user_data;
create policy "Users can create their own Fansign data"
  on public.user_data
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own Fansign data" on public.user_data;
create policy "Users can update their own Fansign data"
  on public.user_data
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own Fansign data" on public.user_data;
create policy "Users can delete their own Fansign data"
  on public.user_data
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Optional but recommended for faster cross-device refresh:
-- In Database > Replication, add public.user_data to the supabase_realtime publication.
