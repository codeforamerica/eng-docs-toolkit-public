---
name: generate-handbook
description: Generate an engineering handbook from a codebase that has little or none yet. Use the `handbook-generation` skill.
---

Generate an engineering handbook from the current codebase. Use the `handbook-generation` skill.

Default scope: `${CLAUDE_PLUGIN_ROOT}` for the plugin's own scripts and shared authoring guide, `${CLAUDE_PROJECT_DIR}` for the target codebase. Override the handbook location via `$ARGUMENTS`:

- `scope=docs/engineer_handbook/chapters` (default) → standard location
- `scope=<other-path>` → non-default handbook location

Workflow:

1. Read `skills/handbook-generation/SKILL.md` and `skills/shared/authoring-guide.md` first
2. Check whether the handbook directory is empty (fresh generation) or has existing chapters (gap-fill only — see the skill's Step 0). If it has existing chapters and the user's request implies regenerating everything, confirm that's really intended before touching anything; otherwise proceed automatically.
3. Create and check out a new branch before anything else runs (Step 1) — nothing in this workflow should touch the default branch's working tree, not even transiently.
4. Run `scripts/inventory-codebase.sh` and infer chapter structure per the skill's Step 3. Report the proposed structure as you go — this is informational, not a gate.
5. Draft chapters in parallel (Step 4), verify each as it completes (Step 5).
6. Scaffold the handbook site if it doesn't already exist (Step 6).
7. Open one PR with everything generated, including a generation report per the skill's Step 7. Do not commit directly to the default branch. Do not merge.

If the user asks for iteration on a specific chapter after seeing the PR, that's `handbook-maintenance`'s job (an update to existing content), not a re-run of this command.
