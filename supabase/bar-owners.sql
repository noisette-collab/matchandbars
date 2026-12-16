-- Match & Bars: formulario para bares (for-bars.html)
-- Ejecutar una vez en Supabase > SQL Editor.

create table if not exists public.bar_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  bar_id text,
  bar_name text not null,
  city text,
  address text,
  contact text,
  screens int not null default 1 check (screens between 0 and 100),
  favorite_teams text[] not null default '{}',
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create table if not exists public.match_confirmations (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  bar_id text not null,
  match_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, bar_id, match_key)
);

create or replace function public.mab_is_admin() returns boolean
language sql stable as $$
  select coalesce(lower(auth.jwt() ->> 'email') in ('alvaro.nocete@gmail.com'), false)
$$;

-- Solo el admin puede aprobar: el bar no puede marcarse como aprobado.
create or replace function public.bar_profiles_guard() returns trigger
language plpgsql as $$
begin
  if not public.mab_is_admin() then
    if tg_op = 'INSERT' then
      new.approved := false;
    else
      new.approved := old.approved;
      new.user_id := old.user_id;
      if new.bar_id is distinct from old.bar_id then new.approved := false; end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists bar_profiles_guard on public.bar_profiles;
create trigger bar_profiles_guard before insert or update on public.bar_profiles
for each row execute function public.bar_profiles_guard();

alter table public.bar_profiles enable row level security;
alter table public.match_confirmations enable row level security;

-- La fila completa (contacto, verificación…) solo la ven el propio bar y el admin.
-- La web pública lee los campos públicos de los bares aprobados en la vista bar_profiles_public (al final).
drop policy if exists "profiles read" on public.bar_profiles;
create policy "profiles read" on public.bar_profiles for select
  using (user_id = auth.uid() or public.mab_is_admin());

-- ¿Ficha aprobada? Sin pasar por la RLS de bar_profiles (que ya no deja ver filas ajenas).
create or replace function public.mab_profile_approved(p_user uuid, p_bar text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bar_profiles p where p.user_id = p_user and p.bar_id = p_bar and p.approved)
$$;
grant execute on function public.mab_profile_approved(uuid, text) to anon, authenticated;
drop policy if exists "profiles insert own" on public.bar_profiles;
create policy "profiles insert own" on public.bar_profiles for insert
  with check (user_id = auth.uid());
drop policy if exists "profiles update own or admin" on public.bar_profiles;
create policy "profiles update own or admin" on public.bar_profiles for update
  using (user_id = auth.uid() or public.mab_is_admin());
drop policy if exists "profiles delete own or admin" on public.bar_profiles;
create policy "profiles delete own or admin" on public.bar_profiles for delete
  using (user_id = auth.uid() or public.mab_is_admin());

-- Las confirmaciones solo se ven en la web si la ficha del bar está aprobada.
drop policy if exists "confirmations read" on public.match_confirmations;
create policy "confirmations read" on public.match_confirmations for select
  using (
    user_id = auth.uid() or public.mab_is_admin()
    or public.mab_profile_approved(match_confirmations.user_id, match_confirmations.bar_id)
  );
drop policy if exists "confirmations insert own" on public.match_confirmations;
create policy "confirmations insert own" on public.match_confirmations for insert
  with check (
    user_id = auth.uid() and exists (
      select 1 from public.bar_profiles p
      where p.user_id = auth.uid() and p.bar_id = match_confirmations.bar_id
    )
  );
drop policy if exists "confirmations delete own" on public.match_confirmations;
create policy "confirmations delete own" on public.match_confirmations for delete
  using (user_id = auth.uid() or public.mab_is_admin());

-- Campos extra del local (idempotente: se puede volver a ejecutar).
alter table public.bar_profiles
  add column if not exists projector boolean not null default false,
  add column if not exists terrace_screen boolean not null default false,
  add column if not exists capacity int check (capacity is null or capacity between 0 and 5000),
  add column if not exists food boolean not null default false,
  add column if not exists platforms text[] not null default '{}',
  add column if not exists other_sports text[] not null default '{}',
  add column if not exists languages text[] not null default '{}',
  add column if not exists accessible boolean not null default false,
  add column if not exists kids boolean not null default false,
  add column if not exists dogs boolean not null default false,
  add column if not exists opening_hours text,
  add column if not exists early_opening boolean not null default false,
  add column if not exists booking_url text,
  add column if not exists instagram text,
  add column if not exists website text,
  add column if not exists photo_url text,
  add column if not exists supporters_club text,
  add column if not exists verification text;

-- Detalles por partido confirmado.
alter table public.match_confirmations
  add column if not exists sound boolean not null default true,
  add column if not exists booking_url text,
  add column if not exists min_spend text,
  add column if not exists offer text,
  add column if not exists crowd text check (crowd is null or crowd in ('home', 'away', 'both'));

drop policy if exists "confirmations update own" on public.match_confirmations;
create policy "confirmations update own" on public.match_confirmations for update
  using (user_id = auth.uid());

-- Campos públicos de los bares aprobados (sin contacto ni verificación). La vista no usa la RLS del que
-- consulta (security_invoker = false): solo expone estas columnas y solo de fichas aprobadas.
create or replace view public.bar_profiles_public with (security_invoker = false) as
  select bar_id, bar_name, city, address, lat, lng, screens, favorite_teams, projector, terrace_screen, capacity,
         food, platforms, other_sports, languages, accessible, kids, dogs, opening_hours, early_opening,
         booking_url, instagram, website, supporters_club
  from public.bar_profiles
  where approved;
grant select on public.bar_profiles_public to anon, authenticated;
