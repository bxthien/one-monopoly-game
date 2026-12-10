-- ============================================================================
-- ONE Maritime Games — Multi-Game Hall of Fame (High Scores + Badges)
-- Run once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

alter table public.game_ratings
  add column if not exists best_score integer not null default 0 check (best_score >= 0);

create index if not exists idx_game_ratings_best_score
  on public.game_ratings (game_id, best_score desc, updated_at asc);
