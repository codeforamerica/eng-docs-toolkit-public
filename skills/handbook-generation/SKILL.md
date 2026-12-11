---
name: handbook-generation
description: Generate a full engineering handbook from a codebase that has little or none yet — infers chapter structure, drafts chapters in parallel, verifies each against the code, and lands the result as one PR. Use when the user asks to generate, create, or bootstrap an engineering handbook from scratch, not to audit or update one that already exists (that's handbook-maintenance).
---

# Handbook Generation

`handbook-maintenance` audits and updates a handbook that already exists. This skill writes one that doesn't — reading a codebase cold and producing chapters at the same depth as a hand-maintained one, not a placeholder.

This is a bigger, more expensive operation than anything else in this toolkit: reading N subsystems deeply and drafting + verifying N chapters in parallel is real API spend, closer to `handbook-deck`'s technical mode than to a quick audit. Report an estimate before the drafting fan-out starts (chapter count, rough scope) — not as an approval gate, just a heads-up while proceeding. There is no approval gate anywhere in this workflow except the one explicit check in Step 0 for full regeneration of an existing handbook — everything else runs end to end automatically. The safety boundary is at the end, not in the middle: everything lands as one PR, never a direct commit, never auto-merged. A human decides at the point where it's actually irreversible, same as every other automated piece of this toolkit.

## Step 0: is this fresh generation or gap-filling?

Check `$HANDBOOK_DIR` (default `docs/engineer_handbook/chapters`, same convention as the other two skills):

- **Empty or missing** → fresh generation, the full workflow below.
- **Has existing chapters** → **gap-fill only.** Inventory which topics are already covered: read chapter titles, first paragraphs, *and* section headings (a quick grep for `^#{2,3}` per chapter is enough — full re-read still isn't needed). A chapter's title or opening line often doesn't mention everything it covers, so if a candidate topic looks like a close match to any existing heading, open that chapter and confirm before concluding it's missing. Infer what's genuinely missing against the codebase, and draft *only* those chapters. Never touch, restructure, or regenerate an existing chapter — that's `handbook-maintenance`'s job, and it has its own protection for human edits (see its `SKILL.md`). Full regeneration of a handbook that already exists is a different, far riskier operation than filling a gap, and it's not what most invocations of this skill will actually want.
  - **STOP AND WAIT for explicit user confirmation before deleting or regenerating any existing chapter.** This is the one approval gate in this entire workflow. If the user's request is ambiguous about whether they want gap-fill or full regeneration, ask; don't infer "regenerate everything" from a vague request. Only proceed with a full regeneration once the user has explicitly said so.

## Step 1: create a branch before writing anything

Create and check out a new branch before Step 2 begins — before the inventory script runs, before any file gets written or any chapter gets drafted. Nothing in this workflow should touch the default branch's working tree, not even transiently. If a run gets interrupted partway through, the only trace left behind should be an unmerged branch, never uncommitted draft chapters sitting on `main`.

## Step 2: inventory the codebase

Run the deterministic pre-pass first — don't re-derive this by hand:

```bash
"${CLAUDE_PLUGIN_ROOT}/scripts/inventory-codebase.sh" "${CLAUDE_PROJECT_DIR}"
```

This lists top-level source directories, file counts, and a rough language signal, plus what docs already exist. It's a directory-level signal only — read actual entry points, `README.md`, and any existing ADRs before proposing chapter structure. Don't infer subsystem boundaries from file counts alone.

## Step 3: infer chapter structure

This is the fuzziest step in this skill and it doesn't reduce to an algorithm — it's fundamentally "read the codebase like a new engineer would, and organize what you learn." Structure the judgment call rather than leaving it unguided:

1. For each top-level directory the inventory surfaced, read its entry point(s) and enough files to state its purpose in one sentence.
2. Group directories into chapters by cohesion, not by directory boundary — a single directory sometimes splits into multiple chapters (e.g. one `server/` directory that does both retrieval and auth is two chapters, not one), and multiple small directories sometimes merge into one.
3. Order chapters dependency-first. Use this shape as a starting template, adapted to what's actually present — drop tracks that don't apply, add ones that do, don't force a project into a shape it doesn't have:
   - **Foundation** — project history/why, mental model, day-1 setup
   - **Data / domain model** — schema, core data structures
   - **Core pipeline(s)** — the thing the system actually does, often the biggest track
   - **Platform** — auth, multi-tenancy, observability, MCP/API servers
   - **Quality & operations** — eval/testing, deployment, infrastructure
   - **Reference** — ADR index, troubleshooting, glossary, appendices
4. Anything that doesn't map cleanly to a chapter (dead code, experimental spikes, generated files, vendored code) gets excluded, not force-fit. List it under "Unassigned" in the final report along with why — same discipline `handbook-deck`'s partition mode already uses for chapters that don't fit a user-given topic.

The cohesion judgment in step 2 has no single right answer, but it does have a rough numeric fallback: a chapter should have enough material to cite at least 3-5 distinct `file:line` references across 800-2000 words of prose. If a proposed chapter would fall well under that once drafted, merge it into a neighboring chapter instead of keeping it standalone — this keeps two different invocations (or two different models) from diverging wildly on how finely to split the same codebase.

Report the proposed structure (chapter list, one line each, plus the Unassigned list) before drafting — this is informational, printed as you proceed, not a gate waiting on a response.

## Step 4: draft chapters in parallel

One agent per chapter — the same fan-out `handbook-maintenance`'s parallel-agent audit pattern already uses for verification, pointed at drafting instead. Each agent's brief:

- Read every file assigned to this chapter in full. Not skim — the most common failure mode in generated docs is confident prose about code nobody actually read.
- Cite real `file:line` references for every concrete claim. If you can't point at the line, don't make the claim.
- Follow [`skills/shared/authoring-guide.md`](../shared/authoring-guide.md) for voice and visual composition — this is what keeps generated chapters from reading like AI wrote them, and what decides whether a Mermaid diagram earns its place (the whiteboard test: could a competent engineer redraw it from the surrounding prose alone? If yes, skip it) versus a table versus plain prose.
- Match this project's existing chapter conventions if any chapters already exist (heading style, code-citation format); otherwise use this reference structure: an eyebrow-style opening line, background before technical depth, and a "Related chapters" closer.
- **If this chapter describes a multi-step process** — a pipeline, a request-handling flow, a state machine, anything with sequential steps or branching decisions, not just this-system's-retrieval-pipeline specifically — **trace one concrete, realistic input through the actual code** as a closing worked example. Don't describe a hypothetical in the abstract; pick a plausible input for *this* system, follow the real branches and conditions as they'd actually execute, and show real intermediate values at each step (not made-up ones — if you can't determine a real intermediate value from the code, don't invent one, describe the step qualitatively instead). This is what turns "here's how the steps work in theory" into "here's what actually happens," and it's the single highest-value thing a chapter can end on when the subject is a process rather than a static structure (a schema, a config file, a directory layout) that doesn't need one.
- Use absolute GitHub URLs for anything outside `docs_dir` (source code, `CLAUDE.md`, ADRs), relative links only for chapter-to-chapter — see `handbook-maintenance`'s Output conventions for exactly why relative links break here.
- **End every freshly generated chapter with a provenance note**, a short admonition, not a wall of legalese:

  ```markdown
  !!! note "How this chapter was generated"
      Drafted by Claude Code from the codebase as of `<commit-sha-or-PR>` on `<date>`,
      then checked for accuracy against the code. It may still contain errors —
      flag anything that reads wrong. Once a person edits this chapter, their
      wording is treated as the source of truth on re-generation, not this note.
  ```

  This is a disclaimer, not a hedge — it doesn't replace citation discipline or the verification pass, it tells the reader plainly that this specific page started as AI output and names the exact mechanism (`handbook-maintenance`'s "Protecting human edits") that keeps it from staying that way forever once someone touches it. Don't add this note to a chapter this skill didn't generate — gap-filled chapters get it, untouched existing chapters don't.

## Step 5: verify each chapter as it finishes

Don't wait for every chapter to finish before verifying the first one — this is a pipeline, not a batch. There's no prior claim to check a fresh chapter against, so verification here is narrower than a full `handbook-maintenance` audit pass, but it still needs the same forcing function that pass uses rather than relying on spot-checking as you read:

- **Before checking anything, extract every concrete claim in the drafted chapter into a list** — same categories `handbook-maintenance`'s checklist.md step 1 uses: file:line refs, function/constant/table names, counts, behavior claims. Mark each ✓/✗/?. Two different verification passes over the same chapter should catch the same issues; spot-checking whatever citations happen to catch your eye doesn't guarantee that.
- **Every citation actually resolves.** Grep-confirm each `file:line` reference points at real code, each named function/constant/table actually exists. This is the single most valuable check here — it catches hallucinated references specifically, which is the failure mode unique to *generating* content instead of auditing existing content.
- **Every claim is defensible from the code the agent read**, not invented to fill a gap in the narrative.
- If something is genuinely uncertain (the code doesn't make the intent obvious, or two parts of the codebase seem to disagree), don't invent a confident answer and don't block the whole run — flag it inline as a short note and let the PR reviewer decide, the same "flag, don't silently resolve" discipline `handbook-maintenance`'s "Protecting human edits" section already uses for a different kind of uncertainty.

## Step 6: scaffold the site if it isn't already there

Reuse the exact check `handbook-maintenance` already has — don't re-describe it here. If `mkdocs.yml` doesn't exist, run `"${CLAUDE_PLUGIN_ROOT}/scripts/setup-handbook-site.sh"` before finishing.

**This isn't optional busywork to skip under time pressure — chapters with nowhere to render are a pile of Markdown, not a handbook.** It's easy to lose track of across more than one session (draft some chapters today, gap-fill more next week) — there's no single moment that naturally reminds you to check, so it can silently never happen even though every individual invocation "worked." Don't treat it as done because you're fairly sure you handled it earlier in this run — Step 7 checks it explicitly, every time.

## Step 7: land as one PR

- **Before anything else in this step: confirm `mkdocs.yml` exists.** If it doesn't, Step 6 got skipped — stop and run `setup-handbook-site.sh` now. Don't open a PR for chapters that have nowhere to render.
- One branch, the generated chapters (and site scaffolding, if it ran) committed together.
- PR description is a generation report: chapter count, one-line summary per chapter, anything flagged low-confidence in step 4, the Unassigned list from step 2 and why those areas were excluded, and a reminder that every new chapter carries the provenance note from step 3 — reviewers should read that note as "verify this like any other AI output," not as boilerplate.
- Never commit directly to the default branch. Never merge automatically. The human's review happens at the PR, same as every other automated mechanism in this toolkit — the automation is total up through "here's a finished, self-verified handbook," not through "and now it's live."

## What "done" looks like

A chapter is done when: every claim in it traces to a real file:line, it reads like the voice guide, and it would teach a new engineer something true about the system. Chapter count and word count are not success metrics — a codebase with three real subsystems should produce three real chapters, not fifteen thin ones stretched to hit some sense of completeness.
