-- Match & Bars: avisos de altas de bares y ubicación de bares nuevos.
-- Ejecutar una vez en Supabase > SQL Editor, después de bar-owners.sql.
--
-- Avisos: cada cuenta nueva y cada ficha de bar nueva envían una notificación
-- push con ntfy (https://ntfy.sh, gratis y sin cuenta). El tema es secreto y
-- vive en Supabase Vault, nunca en el repositorio (que es público):
--   select vault.create_secret('<tema-secreto>', 'ntfy_topic');
-- Luego, en la app ntfy del móvil: "Subscribe to topic" con ese mismo tema.
-- La notificación no incluye emails: solo el nombre y la ciudad del bar.

create extension if not exists pg_net with schema extensions;

-- Coordenadas de los bares que no están en data/bars.json (las rellena
-- for-bars.html con OpenStreetMap al guardar). Con ellas y la ficha aprobada,
-- el bar sale en el mapa de la home sin tocar bars.json.
alter table public.bar_profiles add column if not exists lat double precision;
alter table public.bar_profiles add column if not exists lng double precision;

create or replace function public.mab_notify(title text, message text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  topic text;
begin
  select decrypted_secret into topic from vault.decrypted_secrets where name = 'ntfy_topic' limit 1;
  if topic is null or topic = '' then return; end if;
  perform net.http_post(
    url := 'https://ntfy.sh/',
    body := jsonb_build_object(
      'topic', topic,
      'title', title,
      'message', message,
      'tags', jsonb_build_array('beer'),
      'click', 'https://www.matchandbars.com/for-bars'
    ),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
exception when others then
  -- Un fallo del aviso nunca debe impedir el alta.
  return;
end $$;

revoke all on function public.mab_notify(text, text) from public, anon, authenticated;

create or replace function public.mab_notify_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.mab_notify('New bar account · Nueva cuenta', 'Someone created an account on /for-bars. / Alguien se ha registrado en /for-bars.');
  return new;
end $$;

drop trigger if exists mab_notify_new_user on auth.users;
create trigger mab_notify_new_user after insert on auth.users
for each row execute function public.mab_notify_new_user();

create or replace function public.mab_notify_new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.mab_notify(
    'Bar to review · Bar por revisar',
    coalesce(new.bar_name, '?') || ' · ' || coalesce(new.city, '') || ' · ' || new.screens || ' screens. Approve it in /for-bars. / Apruébalo en /for-bars.'
  );
  return new;
end $$;

drop trigger if exists mab_notify_new_profile on public.bar_profiles;
create trigger mab_notify_new_profile after insert on public.bar_profiles
for each row execute function public.mab_notify_new_profile();
