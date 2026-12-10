# Formation Recognition

Next.js + Supabase football training app for HS players. Study/quiz modes, scores, leaderboards, admin-only edit tools.

## Workflow
- Read ONLY the context file for the mode in the prompt (`context/<mode>.md`). Don't read others.
- Open only files named in the prompt or the mode's files below. Never open `app/page.tsx` (~40k tokens) unless the prompt says to.
- Targeted patches only; no broad rewrites or refactors.
- After edits run `npx tsc --noEmit`. Fix errors.
- Reply: diff summary + 1 line. No explanation unless asked.

## Mode → files → context
| Mode | Logic | UI | Context |
|---|---|---|---|
| Formation Trainer | lib/formation/formationLogic.ts | components/formation/FormationBoard.tsx | context/formation.md |
| Alignment | lib/alignment/alignmentLogic.ts | components/alignment/AlignmentBoard.tsx | context/alignment.md |
| Blitz | lib/blitz/blitzLogic.ts, blitzRenderer.ts | components/blitz/BlitzBoard.tsx | context/blitz.md |
| Stunt | lib/stunt/stuntLogic.ts, stuntRenderer.ts | components/stunt/StuntBoard.tsx | context/stunt.md |
| Run Game | lib/runGame/runGameLogic.ts, runGameRenderer.ts | components/runGame/RunGameBoard.tsx | context/runGame.md |
| Run Fit | lib/runFit/runFitLogic.ts | components/runFit/RunFitBoard.tsx | context/runFit.md |
| Film | lib/film/filmLogic.ts | components/film/FilmPlayer.tsx | context/film.md |
| Pass Concept | lib/passConcept/passConceptLogic.ts | components/passConcept/PassConceptBoard.tsx | context/passConcept.md |
| Scoring/Leaderboard | app/page.tsx | — | context/scoring.md |

Other: `app/page.tsx` = shell, mode switching, auth/admin gates, shared scoring. `components/ui/*` = Button/Card/Input/Select. `lib/supabase/*` = clients. `supabase/*.sql` = schema.

## Global rules
- Admin tools visible only to admin accounts (list in env/config, not here).
- Mode-specific rules never leak into other modes unless the prompt says so.
- Player circles never overlap; paths start/stop at circle circumference.

## GitHub workflow

For implementation tasks, put completed changes on a task branch. Reuse the branch for follow-up work on the same task. Use a `codex/` branch for a new task when the user has not specified a branch.

Run the relevant checks before publishing. Stage only files changed for the task and review the staged diff for unrelated changes or secrets. Commit those changes and push the task branch to `origin` when the task is complete, unless the user asks to keep the changes local.

Keep `main` for reviewed changes. Open a pull request or merge only when the user asks. Report the pushed branch, commit, and check results. If a check or push fails, report the failure and the current Git state.
