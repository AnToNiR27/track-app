-- Nuvio: einmal im Supabase SQL Editor ausführen (SQL Editor > New query > einfügen > Run).
-- Legt die Tabelle für die App-Daten an. Jeder sieht und ändert nur seine eigenen Daten (Row Level Security).

create table if not exists public.nuvio_data (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.nuvio_data enable row level security;

drop policy if exists "eigene Daten lesen" on public.nuvio_data;
drop policy if exists "eigene Daten anlegen" on public.nuvio_data;
drop policy if exists "eigene Daten ändern" on public.nuvio_data;
drop policy if exists "eigene Daten löschen" on public.nuvio_data;
create policy "eigene Daten lesen"   on public.nuvio_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "eigene Daten anlegen" on public.nuvio_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "eigene Daten ändern"  on public.nuvio_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "eigene Daten löschen" on public.nuvio_data for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.nuvio_data from anon;
grant select, insert, update, delete on public.nuvio_data to authenticated;

-- Konto löschen aus der App heraus (löscht Anmeldung und alle Cloud-Daten).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'nicht angemeldet';
  end if;
  delete from public.nuvio_data where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
