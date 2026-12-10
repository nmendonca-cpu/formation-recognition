# GitHub workflow

For implementation tasks, put completed changes on a task branch. Reuse the branch for follow-up work on the same task. Use a `codex/` branch for a new task when the user has not specified a branch.

Run the relevant checks before publishing. Stage only files changed for the task and review the staged diff for unrelated changes or secrets. Commit those changes and push the task branch to `origin` when the task is complete, unless the user asks to keep the changes local.

Keep `main` for reviewed changes. Open a pull request or merge only when the user asks. Report the pushed branch, commit, and check results. If a check or push fails, report the failure and the current Git state.
