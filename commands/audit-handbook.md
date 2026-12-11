---
name: audit-handbook
description: Audit the engineering handbook against the current codebase to find stale claims.
---

Audit the engineering handbook against the current codebase. Use the `handbook-maintenance` skill.

Default scope: every Markdown file under `docs/engineer_handbook/chapters/` plus `README.md` and `CLAUDE.md` at the repo root. Override via $ARGUMENTS:

- `scope=docs/engineer_handbook/chapters/07-retrieval-pipeline.md` → audit a single file
- `scope=docs/engineer_handbook/chapters/` → audit only the handbook directory
- `scope=all` (default) → audit handbook + repo-root docs

Workflow:

1. Read `skills/handbook-maintenance/SKILL.md` and `skills/handbook-maintenance/checklist.md` first
2. Inventory the in-scope docs and extract the factual claims from each (file paths, line numbers, function names, constants, DB stats, model names, PR / issue refs, behavior descriptions)
3. If the scope is more than 3 docs, spawn parallel `general-purpose` agents — one per doc — to verify in parallel
4. Aggregate findings into one report: claim · verdict (✓/✗/?) · evidence · originating doc
5. Identify the source-of-truth doc(s) that propagated the most drift (likely `CLAUDE.md` or `README.md`)
6. Report findings to the user. **Do not edit anything in this command** — leave the fix decisions to the user.

If the user asks you to apply fixes after seeing the report, that's a separate step governed by **Protecting human edits** in `SKILL.md` — check who last touched each passage before rewriting it; a human-authored passage that's still factually accurate gets left alone even if a ✗ or ? in this report tempted you to reword it.

Output format:

```markdown
## Audit results

| Doc | Total claims | ✓ Verified | ✗ Wrong | ? Unverifiable |
|---|---|---|---|---|
| ... | ... | ... | ... | ... |

## Drift findings

| Claim | Where claimed | Current truth | Original-sin doc |
|---|---|---|---|
| ... | ... | ... | ... |

## Recommended fix order
1. ...
2. ...
```
