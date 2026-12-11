-- ============================================================================
-- ONE Maritime Games — Monthly Seasonal Leaderboards (YYYY-MM)
-- Keeps public.game_ratings as permanent All-Time standings while tracking
-- independent monthly seasons starting fresh at 1200 ELO / 0 score on the 1st.
-- Run once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create table if not exists public.game_ratings_monthly (
  season_key text not null check (season_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id text not null,
  elo integer not null default 1200 check (elo >= 100 and elo <= 4000),
  peak_elo integer not null default 1200 check (peak_elo >= 100 and peak_elo <= 4000),
  best_score integer not null default 0 check (best_score >= 0),
  games_played integer not null default 0 check (games_played >= 0),
  wins integer not null default 0 check (wins >= 0),
  podiums integer not null default 0 check (podiums >= 0),
  streak integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (season_key, user_id, game_id)
);

create index if not exists idx_game_ratings_monthly_elo
  on public.game_ratings_monthly (season_key, game_id, elo desc, wins desc, updated_at asc);

create index if not exists idx_game_ratings_monthly_score
  on public.game_ratings_monthly (season_key, game_id, best_score desc, updated_at asc);

alter table public.game_ratings_monthly enable row level security;

drop policy if exists "Monthly ratings are viewable by everyone" on public.game_ratings_monthly;
create policy "Monthly ratings are viewable by everyone"
  on public.game_ratings_monthly for select
  using (true);
