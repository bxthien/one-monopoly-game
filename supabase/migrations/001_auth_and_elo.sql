-- ============================================================================
-- ONE Maritime Games — Unified Google Auth Profiles + Multi-Game ELO Schema
-- Run once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Platform-wide user profiles (shared across all games in ONE Hub)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 24),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Per-game ELO ratings (starts with game_id = 'poker'; extensible to other games)
create table if not exists public.game_ratings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id text not null,
  elo integer not null default 1200 check (elo >= 100 and elo <= 4000),
  peak_elo integer not null default 1200 check (peak_elo >= 100 and peak_elo <= 4000),
  games_played integer not null default 0 check (games_played >= 0),
  wins integer not null default 0 check (wins >= 0),
  podiums integer not null default 0 check (podiums >= 0),
  streak integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

create index if not exists idx_game_ratings_leaderboard
  on public.game_ratings (game_id, elo desc, wins desc, updated_at asc);

-- 3. Poker Ranked Match History (compact summary per finished table)
create table if not exists public.poker_matches (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  hands_played integer not null default 0,
  starting_stack integer not null default 2500,
  players jsonb not null,
  participant_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_poker_matches_created
  on public.poker_matches (created_at desc);

create index if not exists idx_poker_matches_participants
  on public.poker_matches using gin (participant_ids);

-- 4. Auto-create profile row when a user signs in via Google OAuth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  raw_avatar text;
begin
  raw_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, 'Player'), '@', 1),
    'Player'
  );
  raw_name := left(trim(raw_name), 20);
  if char_length(raw_name) = 0 then
    raw_name := 'Player';
  end if;

  raw_avatar := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture'
  );

  insert into public.profiles (id, display_name, avatar_url)
  values (new.id, raw_name, raw_avatar)
  on conflict (id) do update
    set avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Row Level Security (Clients may ONLY read leaderboards and edit own display_name;
--    ONLY the backend server using service_role key may write ELO & match records)
alter table public.profiles enable row level security;
alter table public.game_ratings enable row level security;
alter table public.poker_matches enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Ratings are viewable by everyone" on public.game_ratings;
create policy "Ratings are viewable by everyone"
  on public.game_ratings for select
  using (true);

drop policy if exists "Poker matches are viewable by everyone" on public.poker_matches;
create policy "Poker matches are viewable by everyone"
  on public.poker_matches for select
  using (true);
