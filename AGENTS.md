# Formation Recognition

Next.js + Supabase football training app for HS players. Study/quiz modes, scores, leaderboards, admin-only edit tools.

## Workflow
- Read ONLY the context file for the mode in the prompt (`context/<mode>.md`). Don't read others.
- Open only files named in the prompt or the mode's files below. Never open `app/page.tsx` (~40k tokens) unless the prompt says to.
- Targeted patches only; no broad rewrites or refactors.
- Windows/PowerShell: use `npm.cmd` / `npx.cmd` (scripts are blocked).
- After edits: `npx.cmd tsc --noEmit` and `npm.cmd run build`. Fix errors.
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
- Player circles never overlap (tangent max). Run scripts/check-overlaps.mjs after layout changes.
- Paths start and stop at circle circumference.
- Run scripts/check-blitz-sides.mjs after Blitz logic changes.
- Never print or commit `.env.local` values.

## Git
- Work on a `claude/<task>` branch (reuse it for follow-ups). Never commit to `main`.
- Local check first: after edits + checks, make sure the local dev server is running (`npm.cmd run dev`, http://localhost:3000) and tell the user what to check there in their own browser. Don't use the built-in browser. Don't commit or push until the user OKs it.
- Then: stage only task files, check diff for secrets, commit, push.
- When the user says "ship": merge main into the branch, tsc + build, open a PR to main, merge it, delete the branch. Otherwise don't merge. Report branch, commit, check result.
