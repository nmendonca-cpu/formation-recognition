-- End-of-season reset: archive every mode score under a season label, then zero the live board.
-- Run season_archive_setup.sql once before using this.
--
-- Before running:
--   1. Change the season label below (it appears once, in the archive_season CTE).
--   2. Run it in the offseason. A player who has the app open during the reset can write
--      their old totals back on their next scored rep; have them reload the app afterward.
--
-- Time on app (profiles.seconds_used) is a lifetime total and is not reset.

begin;

with archive_season as (
  select '2025-26'::text as season
)
insert into public.mode_scores_archive (season, user_id, school, mode, points, attempts, correct, best_time_ms)
select archive_season.season, s.user_id, p.school, s.mode, s.points, s.attempts, s.correct, s.best_time_ms
from public.mode_scores s
join public.profiles p on p.id = s.user_id
cross join archive_season
-- Running it twice for the same season replaces that season's archive instead of failing.
on conflict (season, user_id, mode) do update
set school = excluded.school,
    points = excluded.points,
    attempts = excluded.attempts,
    correct = excluded.correct,
    best_time_ms = excluded.best_time_ms,
    archived_at = now();

update public.mode_scores
set points = 0,
    attempts = 0,
    correct = 0,
    best_time_ms = null,
    updated_at = now();

commit;
