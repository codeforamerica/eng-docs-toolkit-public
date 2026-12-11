---
name: build-deck
description: Build a PowerPoint deck from the engineering handbook. Prompts for overview / technical / custom / partition mode.
---

Build a PowerPoint deck from the engineering handbook. Use the `handbook-deck` skill.

## Mode

Pick from $ARGUMENTS, or prompt the user if none specified:

- `mode=overview` — 1 slide per chapter, every chapter (~15 slides; 10-min read; for stakeholders)
- `mode=technical` — 2–4 slides per chapter, every chapter (~40–60 slides; 30–45-min read; for engineers)
- `mode=custom` — user provides a topic list (which may not map 1:1 to chapters), then picks overview or technical depth for the set
- `mode=partition topics="..." depth=overview|technical|deep-dive` — user names topic sections; the LLM groups handbook chapters into those topics and sizes each section by chapter count. Depth: overview = 1 slide/chapter, technical = 3 slides/chapter, deep-dive = 5–7 slides/chapter with verbatim code, math, schema DDL, edge cases, and a worked example. Approval gate on the proposed structure before build.

If $ARGUMENTS is empty, **ask the user first** before reading any source material. The same handbook produces four very different decks; building the wrong one wastes 30 min and ~$2 of API time.

## Workflow

1. Confirm mode (and topic list + depth if custom or partition)
2. Read `skills/handbook-deck/SKILL.md` and `skills/handbook-deck/brand.md`
3. For **partition** mode: read chapter titles + first-paragraph summaries only, then propose a structure and **wait for approval before doing the deep read**
4. Read the relevant handbook chapter(s) fully — extract file:line refs and PR/issue numbers as you go
5. Run `"${CLAUDE_PLUGIN_ROOT}/scripts/setup-deck-dir.sh" "${CLAUDE_PROJECT_DIR}/${DECK_OUTPUT_DIR:-docs/engineer_handbook/decks}"` — idempotent, safe to run every time (see `SKILL.md` for what it does and why it's not a manual `mkdir`/`cp`). Both env vars are anchored explicitly: the script's own path must resolve from the plugin's install location, the output path from the consuming project's root, and those are two different directories.
6. Plan the slide list per mode (see SKILL.md for the per-mode structure)
7. **Every deck ends with a 2–3 slide "what's next" section.** Draft candidate items from git log, open PRs, `spikes/`, current-posture tables — then ask the user to confirm/edit before writing those slides. Same approval-gate discipline as partition mode.
8. Build the whole deck in one `pres` object; internal QA in render-groups of ~25–30 slides
9. Output one `.pptx`: `handbook-overview.pptx`, `handbook-technical.pptx`, `handbook-custom-<topic-set>.pptx`, or `handbook-partition-<slug>.pptx`
10. Report the path, total slide count, and confirm the "what's next" section landed

Default input directory: `docs/engineer_handbook/chapters/` (override via `HANDBOOK_DIR` env var).
Default output directory: `docs/engineer_handbook/decks/` (override via `DECK_OUTPUT_DIR` env var).

## Iteration

If the user wants to refine after seeing the deck, that's a new invocation with a `--scope` argument (e.g. `/build-deck mode=technical scope=chapter=07`), not a "next batch." The skill builds whole decks, not approval queues.