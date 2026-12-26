begin;
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null default '',
  created_at timestamptz not null default now()
);
create index notes_owner_created on public.notes(owner_id, created_at desc);
alter table public.notes enable row level security;
revoke all on public.notes from public, anon, authenticated;
grant select, delete, insert(title, body), update(title, body) on public.notes to authenticated;
create policy own_notes on public.notes for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
commit;
