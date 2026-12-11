-- ============================================================================
-- ONE Maritime Games — Unified Recent Match History (All 8 Games)
-- Powers the Player Profile timeline (/profile & /profile/:userId).
-- Run once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create table if not exists public.match_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id text not null,
  metric_mode text not null check (metric_mode in ('elo', 'score')),
  placement integer,
  players_count integer not null default 1,
  elo_before integer,
  elo_after integer,
  delta integer,
  score integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_match_history_user_created
  on public.match_history (user_id, created_at desc);

alter table public.match_history enable row level security;

drop policy if exists "Match history is viewable by everyone" on public.match_history;
create policy "Match history is viewable by everyone"
  on public.match_history for select
  using (true);
