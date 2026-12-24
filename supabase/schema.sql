-- Execute no SQL Editor de um projeto Supabase com Data API habilitada.
begin;
create table if not exists public.nexo_rooms (
  id text primary key,
  version integer not null default 1,
  body text not null,
  updated_at timestamptz not null default now()
);
alter table public.nexo_rooms enable row level security;
revoke all on public.nexo_rooms from public, anon, authenticated;
grant select, insert, update on public.nexo_rooms to service_role;

-- O canal transmite somente a versão. Cada cliente busca sua visão pela API.
create or replace function public.nexo_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('version', new.version),
                        'change', 'nexo-' || new.id, false);
  return new;
end;
$$;
revoke execute on function public.nexo_notify() from public, anon, authenticated;
drop trigger if exists nexo_change on public.nexo_rooms;
create trigger nexo_change after update on public.nexo_rooms
for each row execute function public.nexo_notify();
commit;
