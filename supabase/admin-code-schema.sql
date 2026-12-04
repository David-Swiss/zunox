-- Private server-side storage for the rotating ZUNOX admin-code secret.
-- Run this once in Supabase SQL Editor.
create table if not exists public.admin_code_state (
  id boolean primary key default true check (id = true),
  secret text not null,
  rotated_at timestamptz not null default now()
);
alter table public.admin_code_state enable row level security;
revoke all on public.admin_code_state from public, anon, authenticated;
grant all on public.admin_code_state to service_role;
insert into public.admin_code_state(id, secret)
values (true, encode(gen_random_bytes(32), 'hex'))
on conflict (id) do nothing;
