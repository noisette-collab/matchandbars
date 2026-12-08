-- Match & Bars: round confirmations from /admin-confirm and quick claims from for-bars.html
-- Run once in Supabase > SQL Editor (after bar-owners.sql, which defines public.mab_is_admin()).

-- Green state with automatic expiry: "weekend" ends on Monday 02:00 (Madrid), "midweek" (Champions) on Friday 02:00.
-- bar_id is the venue key of data/bars.json ("venue" field, or the record id for bars without one).
-- competition / match_key are optional: when set, the venue is green only for that competition or that match.
create table if not exists public.venue_confirmations (
  bar_id text not null,
  scope text not null check (scope in ('weekend', 'midweek')),
  competition text,
  match_key text,
  expires_at timestamptz not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (bar_id, scope)
);

alter table public.venue_confirmations enable row level security;

drop policy if exists "venue confirmations read" on public.venue_confirmations;
create policy "venue confirmations read" on public.venue_confirmations for select using (true);
drop policy if exists "venue confirmations admin insert" on public.venue_confirmations;
create policy "venue confirmations admin insert" on public.venue_confirmations for insert with check (public.mab_is_admin());
drop policy if exists "venue confirmations admin update" on public.venue_confirmations;
create policy "venue confirmations admin update" on public.venue_confirmations for update using (public.mab_is_admin()) with check (public.mab_is_admin());
drop policy if exists "venue confirmations admin delete" on public.venue_confirmations;
create policy "venue confirmations admin delete" on public.venue_confirmations for delete using (public.mab_is_admin());

grant select on public.venue_confirmations to anon, authenticated;
grant insert, update, delete on public.venue_confirmations to authenticated;

-- Quick claims (3 fields, no account): anyone can send one, only the admin reads them.
create table if not exists public.venue_claims (
  id bigint generated always as identity primary key,
  venue text check (venue is null or length(venue) <= 120),
  bar_name text not null check (length(bar_name) between 1 and 120),
  contact text not null check (length(contact) between 1 and 120),
  matches text check (matches is null or length(matches) <= 500),
  lang text check (lang is null or lang in ('en', 'es')),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.venue_claims enable row level security;

drop policy if exists "claims insert" on public.venue_claims;
create policy "claims insert" on public.venue_claims for insert with check (done = false);
drop policy if exists "claims admin read" on public.venue_claims;
create policy "claims admin read" on public.venue_claims for select using (public.mab_is_admin());
drop policy if exists "claims admin update" on public.venue_claims;
create policy "claims admin update" on public.venue_claims for update using (public.mab_is_admin());
drop policy if exists "claims admin delete" on public.venue_claims;
create policy "claims admin delete" on public.venue_claims for delete using (public.mab_is_admin());

grant insert on public.venue_claims to anon, authenticated;
grant select, update, delete on public.venue_claims to authenticated;
