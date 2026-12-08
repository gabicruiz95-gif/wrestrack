-- Wrestrack: esquema de base de datos. Pegar entero en Supabase → SQL Editor → Run.
-- Después, pegar y ejecutar supabase/seed.sql para cargar el catálogo.

-- Catálogo (lectura pública, edición desde el panel de Supabase)
create table if not exists public.episodes (
  id          text primary key,              -- p. ej. 'raw-2025-01-06'
  show        text not null,                 -- raw, smackdown, wwe-ple, snme, nxt, nxt-ple, dynamite, collision, aew-ppv, aaa-fox, aaa-ple
  promotions  text[] not null,               -- wwe | nxt | aew | aaa (un evento puede estar en varias líneas)
  air_date    date not null,
  air_order   int  not null default 0,       -- desempate dentro del mismo día
  title       text not null,
  card        text,                          -- cartelera; se oculta en modo sin spoilers
  updated_at  timestamptz not null default now()
);
create index if not exists episodes_air_idx on public.episodes (air_date, air_order);

-- Progreso por usuario
create table if not exists public.watched (
  user_id    uuid not null references auth.users on delete cascade default auth.uid(),
  episode_id text not null references public.episodes on delete cascade,
  watched_at timestamptz not null default now(),
  primary key (user_id, episode_id)
);
create index if not exists watched_episode_idx on public.watched (episode_id);

create table if not exists public.user_settings (
  user_id      uuid primary key references auth.users on delete cascade default auth.uid(),
  followed     text[] not null default array['wwe','nxt','aew','aaa'],
  start_points jsonb  not null default '{}'::jsonb,  -- { "wwe": "raw-2026-11-30", ... } lo anterior cuenta como visto
  spoiler_free boolean not null default true,
  updated_at   timestamptz not null default now()
);

alter table public.episodes      enable row level security;
alter table public.watched       enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "catalogo publico" on public.episodes;
create policy "catalogo publico" on public.episodes for select using (true);

drop policy if exists "mis vistos" on public.watched;
create policy "mis vistos" on public.watched for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "mis ajustes" on public.user_settings;
create policy "mis ajustes" on public.user_settings for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Tiempo real para sincronizar web y APK
do $$ begin
  alter publication supabase_realtime add table public.watched;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.user_settings;
exception when duplicate_object then null; end $$;
