-- Season archive for the mode leaderboards.
-- Run this file once in the Supabase SQL editor to create the archive table.
-- At the end of each football year, run supabase/season_reset.sql (edit the season label first).

create table if not exists public.mode_scores_archive (
  season text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- The player's team code when the season closed, so past boards keep the right roster.
  school text,
  mode text not null,
  points integer not null default 0,
  attempts integer not null default 0,
  correct integer not null default 0,
  best_time_ms integer,
  archived_at timestamp with time zone not null default now(),
  primary key (season, user_id, mode)
);

create index if not exists mode_scores_archive_season_school_idx
  on public.mode_scores_archive (season, school);

alter table public.mode_scores_archive enable row level security;

-- Everyone signed in can read past seasons. There are no insert, update or delete policies:
-- the app never writes here, only the reset script run from the SQL editor does.
drop policy if exists "users can read archived scores" on public.mode_scores_archive;
create policy "users can read archived scores"
on public.mode_scores_archive
for select
to authenticated
using (true);
