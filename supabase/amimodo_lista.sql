-- Tabla para sincronizar la lista entre aparatos (Supabase). Pegar en el editor SQL de tu proyecto.
create table if not exists public.amimodo_lista (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  datos jsonb not null,
  actualizado timestamptz not null default now()
);
alter table public.amimodo_lista enable row level security;
create policy "amimodo: leer la propia" on public.amimodo_lista
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "amimodo: crear la propia" on public.amimodo_lista
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "amimodo: cambiar la propia" on public.amimodo_lista
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.amimodo_lista from anon;
grant select, insert, update on public.amimodo_lista to authenticated;
