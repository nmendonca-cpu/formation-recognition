# Scoring / Leaderboard

- Scores persist to Supabase. Time on app = lifetime total.
- No repeat points on same rep/formation/clip after check.
- Reveal before check blocks points.
- Public top rankings exclude admins (still tracked internally).
- Boards grouped offense/defense. Outside top 10: show user's rank below.
- Seasons: `mode_scores` is the current season. `supabase/season_reset.sql` archives it to `mode_scores_archive` (season label + team code) and zeroes it; the leaderboard shows a season picker once a team has archived seasons. Time on app is never reset.
