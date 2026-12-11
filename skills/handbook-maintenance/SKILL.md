---
name: handbook-maintenance
description: Author and audit engineering documentation with verify-against-codebase discipline. Use when the user asks to write, update, audit, or maintain a technical handbook, README, ADR, or architecture doc against an existing codebase. Catches doc-vs-code drift before it ships.
---

# Handbook Maintenance

Engineering docs decay faster than code. This skill codifies the discipline that catches drift: **verify against the code first, never trust the existing doc.**

## First: is there a rendered site yet?

If the project has no `mkdocs.yml`, the handbook has nowhere to render — writing chapters into a void isn't useful. Before drafting anything, check for `mkdocs.yml` at the project root. If it's missing, offer to run the scaffolding script rather than silently working around the gap:

```bash
"${CLAUDE_PLUGIN_ROOT}/scripts/setup-handbook-site.sh"
```

This creates `mkdocs.yml`, the CfA-branded stylesheet (colors pulled from `skills/handbook-deck/brand.md`, so the site and the deck never drift into two different color schemes), a starter `docs/engineer_handbook/chapters/index.md` if no chapters exist yet, and local-preview wiring (`.claude/launch.json`). It's idempotent and never overwrites anything that already exists — safe to run even if some of this is already set up. It never deploys anything publicly on its own; pass `--deploy` only if the user explicitly wants a GitHub Pages workflow added (that's a bigger decision than scaffolding local files, so it's opt-in, never assumed).

If `mkdocs.yml` already exists, skip this step entirely — an existing config is hand-tuned (nav structure, extra plugins) and the script won't touch it anyway.

## Work on a branch, land as a PR

Before making any edit — a scheduled audit, a manual `/audit-handbook` apply-fixes pass, an authoring session — create and check out a non-default branch, and land the result as a PR. Never commit directly to the default branch, never merge automatically. This is the same rule `handbook-generation` enforces for the same reason: a checkout that happens to already be on the default branch (the plausible default state for a scheduled or locally-invoked audit) is exactly the scenario where "just commit the fix" silently ships an unreviewed doc change with no human gate. See `checklist.md` step 8 for where this lands in the actual workflow.

## Core principles

1. **The code is the source of truth.** Existing docs — `README.md`, `CLAUDE.md`, prior chapters, comments — are *evidence of what someone believed when they wrote it*, not evidence of what's true now. Treat every factual claim as suspect until you've verified it against the current code, DB schema, config, or tests.

2. **Specific over abstract.** A doc saying "every form has its own filler class" is fine; a doc that names them and cites `tax_calculator.rb:42 (set_line)` is auditable. Always cite the file:line where the behavior lives.

3. **No team-member names in published docs.** Use passive voice or the project ("the team", "we") for human attribution. Names attach blame to dynamic decisions and drift in identity over time. PR / issue / commit references are fine and preferred.

4. **Plain expert voice.** No marketing language, no superlatives without evidence, no "leverage / empower / unlock." If you can't cite it, don't claim it. When drafting new prose (not just fixing a claim in place), read [`skills/shared/authoring-guide.md`](../shared/authoring-guide.md) first — it's the same voice discipline `handbook-deck` uses for slides, plus guidance on when a Mermaid diagram, a table, or an admonition actually earns its place in a chapter versus just decorating it.

5. **Audit before edit.** Read the existing doc fully *and* the current code surface fully *before* writing. The most common doc-drift bug is "edit the part that looks wrong without checking whether the rest is still right."

6. **A human's recent edit is also truth, not just the code.** This skill runs more than once on the same docs — a scheduled audit, a PR-triggered nudge, a manual `/audit-handbook`. Before rewriting a passage, check who last touched it. If a human edited it recently, verify it against the code, but if it's still accurate, leave the wording alone even if you'd have phrased it differently. Only override it if the code has since proven it wrong — and even then, flag the conflict for a human to reconcile rather than silently rewriting. See **Protecting human edits** below for the exact mechanism.

## The doc-accuracy pass workflow

For a single doc:

1. **Read the doc fully.** Extract every factual claim into a list. File paths, line numbers, behaviors, constants, counts, scoring numbers, model names.
2. **Verify each claim against the codebase.** For each: grep, read, query the DB, run the test. Mark verified ✓, wrong ✗, or unverifiable ?.
3. **Identify the source-of-truth file for each claim.** Numbers usually live in code constants or DB queries. Behaviors usually live in a single function.
4. **Fix in source-of-truth order.** Don't rewrite the doc's prose first; correct the underlying claims, then update the prose to match.
5. **Re-verify after edit.** A find-and-replace can introduce new drift — for example, a stale claim in `CLAUDE.md` propagating into several new chapters because every drafting agent read it as ground truth.
6. **Triple-check before commit.** Specifically: anything you trusted "because the original doc said so" needs a separate verification pass.

For multiple docs (a comprehensive audit), parallelize: one agent per doc or per logical scope. See `checklist.md` for the structured form.

## Protecting human edits

Running this skill more than once on the same doc set is the normal case, not an edge case — a scheduled audit, a PR-triggered nudge (see `scripts/check-handbook-impact.sh`), a manual `/audit-handbook`. That means a passage a human edited last week can collide with an audit pass this week. **Never let an automated pass silently overwrite a human's edit.** Before rewriting or replacing any passage — not just adding new content — do this:

1. **Check who touched it last.**
   - File-level signal: `git log -1 --format='%an <%ae>' -- <chapter-file>`
   - Line-level signal (use this when you're about to rewrite a specific paragraph, not the whole file): `git blame -L <start>,<end> <chapter-file>`
   - Bot/agent commits are identifiable by author: `github-actions[bot]`, a commit trailer like `Co-Authored-By: Claude`, or a known automation identity the project uses for scheduled audits. Everything else is a human edit.
   - **This heuristic can misfire on squash-merged or bot-amended commits**, where the landed commit's author metadata reflects the merge mechanism, not who actually wrote the prose (a merge-queue bot, or a pre-commit/formatting-autofix bot that amends and re-commits a PR's content before it lands). Before treating a blame hit as bot-authored, cross-check the associated PR (`gh pr view <N>`, or the commit's own `Co-authored-by` trailers) for a human author. If any human is credited on that PR, treat the passage as human-edited regardless of what the landed commit's author field says.
2. **If the last touch was human:** verify the passage's claims against the current code as usual. If the claims are still true, leave the wording untouched — even if you'd have phrased it differently, cited a different file:line, or restructured the paragraph. "I would have written this differently" is never a reason to touch a human-authored passage; "this is now factually wrong" is the only reason.
3. **If the code has since made the passage factually wrong:** don't silently rewrite it. Flag it instead — in the audit report, as an inline note in the doc, or as a PR comment if this is running as part of a CI pass — and let a human decide how to reconcile the correction with their own wording. State plainly what changed and why, and leave the wording decision to them; don't ship a diff that erases their edit.
4. **If the last touch was automated, or there's no history (a brand-new doc):** normal audit rules apply — rewrite freely once you've verified the facts.

This mirrors the protection `handbook-deck`'s `lib.js` sync already uses (content-hash drift detection, never overwrite a customization) — same principle, applied to prose instead of a single generated file, using git history as the drift signal instead of a content hash.

## The parallel-agent audit pattern

When auditing more than ~3 docs, spawn parallel `general-purpose` agents — one per doc or scope. Each agent:

- Gets the doc path and a list of claims to verify
- Has read access to the codebase
- Returns a structured table: claim · verdict · evidence

Then aggregate findings in the main thread. This pattern has been used to audit 20+ chapter handbooks against their codebase; it catches real drift (stale tool lists, wrong line numbers, claims about deleted features) that a sequential pass would miss because reviewer fatigue compounds.

## Common drift patterns

These show up across most projects:

- **Tool / function lists go stale fastest.** When a function is removed, its references in docs survive for months. Grep for every function name the doc cites; verify it still exists.
- **Numbers drift silently.** "27 chunks" → "8,575 chunks." Numbers in prose should ideally be computed at doc-build time; failing that, audit on every release.
- **PR / issue links rot.** Closed-as-not-planned issues, abandoned PRs, decisions that were later reversed. Link validity is necessary but not sufficient.
- **ADRs vs implementation.** Accepted ADRs sometimes ship differently from what they describe. Check the live code against the decision; if they diverge, add a dated addendum to the ADR.
- **CLAUDE.md is the original sin source for AI-generated docs.** If a drafting agent followed CLAUDE.md and CLAUDE.md was stale, every downstream doc inherits the stale claim. Re-verify CLAUDE.md before trusting any doc that referenced it.

## Output conventions

- Use markdown links `[file.py:NN](path/to/file.py#LNN)` **only for chapter-to-chapter cross-references that stay inside the docs directory** — mkdocs serves those relative paths correctly.
- **For anything outside the docs directory** — source code, `CLAUDE.md`, `README.md`, `docs/adr/*`, CI config, scripts, spreadsheets — **always use an absolute GitHub URL**: `https://github.com/<org>/<repo>/blob/<branch>/<path>#L<line>` (or `/tree/<branch>/<path>` for a directory). mkdocs only builds and serves files under its configured `docs_dir`; a relative link to anything outside it renders fine in raw Markdown / on GitHub's file viewer but 404s on the built mkdocs site, and it's fragile besides — if the docs directory's nesting ever changes (a chapter subfolder gets added, files get regrouped), every one of those relative links silently goes stale, breaking on GitHub too, not just mkdocs. This actually happened: a `chapters/` subfolder move shifted every `../../` link one level shallow across 23 files. Absolute URLs never have this failure mode, so default to them whenever the target isn't a sibling chapter.
- Use PR / issue links: `[#229](https://github.com/<org>/<repo>/pull/229)`.
- Use admonitions (mkdocs-material) for callouts: `!!! note`, `!!! warning`, `!!! danger`.
- Keep chapter / section length consistent across the doc set.
- Cross-link related chapters by relative path (chapter-to-chapter only) so mkdocs renders them as a graph.

## When to write a new doc vs. update an existing one

- **New chapter / section**: the topic is a coherent unit larger than ~500 words and doesn't fit naturally into any existing chapter.
- **New ADR**: a non-trivial design decision is being made or has just been made. Format: Context → What we tried → Remaining options → Decision → Consequences → References.
- **Update existing**: a fact changed, a behavior changed, a flag was added or removed.
- **No new doc**: the change is implementation detail with no external surface. Update the relevant inline comment instead.

See `checklist.md` for the structured doc-accuracy pass.
