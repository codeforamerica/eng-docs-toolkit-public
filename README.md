# eng-docs-toolkit

A Claude Code plugin for engineering documentation: write the handbook, keep it accurate against the code, generate the deck — **all locally, in one project**.

Designed for Claude Code running on your machine. Claude Desktop's sandbox can build small decks, but it caps out around ~30 slides and the output is iffy on dense layouts. This plugin runs the deck generator on your laptop, which removes both limits.

## What's in it

| Skill | When it fires |
|---|---|
| [`handbook-generation`](skills/handbook-generation/) | Generate a full engineering handbook from a codebase that has little or none yet — infers chapter structure, drafts chapters in parallel, verifies each against the code, lands as one PR. Also the right tool for a partial handbook missing whole chapters (it gap-fills automatically, never touching what's already there). For fixing or auditing chapters that already exist and have gone stale, that's `handbook-maintenance` instead. |
| [`handbook-deck`](skills/handbook-deck/) | Build a PowerPoint deck from a chapter or set of chapters in a long-form Markdown handbook. Uses `pptxgenjs` locally; renders to PDF + JPGs for a visual QA loop before declaring done. |
| [`handbook-maintenance`](skills/handbook-maintenance/) | Author, audit, or update technical docs against the codebase. Codifies the "verify against the code first, never trust the existing doc" discipline — and never silently overwrites a human's own edits to the handbook. |

All three share [`skills/shared/authoring-guide.md`](skills/shared/authoring-guide.md) for voice and visual composition, so a generated chapter, an audited chapter, and a slide never drift into different voices. The deck skill ships with the CfA brand kit (palette, fonts, layout primitives in `lib.js`) — the same palette `handbook-generation`'s site scaffolding uses. The maintenance skill codifies the audit pattern that catches doc-vs-code drift before it ships, and can be wired into CI via a reusable GitHub Actions workflow that nudges a PR when it touches a file the handbook references — see [Keeping the loop closed](#keeping-the-loop-closed-a-pr-check-not-an-autonomous-rewrite) below. All three work entirely offline — they use the Anthropic API for content generation, but the build pipeline is local.

---

## Which deck mode do I want?

The same handbook can turn into four very different decks. Picking wrong means re-running the whole thing — a rough estimate from internal use is ~30 minutes and ~$2 of API time for a mid-sized handbook, so the skill always asks before it starts reading source material.

```mermaid
flowchart TD
    A[Who is this deck for?] --> B{Stakeholders,<br/>all-hands, an intro?}
    B -->|yes| OV[["Overview mode<br/>1 slide/chapter"]]
    B -->|no| C{Onboarding an engineer<br/>to the WHOLE system?}
    C -->|yes| TECH[["Technical mode<br/>2–4 slides/chapter"]]
    C -->|no| D{Only a few topics,<br/>not the whole handbook?}
    D -->|yes| CUST[["Custom mode<br/>you name the topics"]]
    D -->|no| E{Reshaping the handbook<br/>into new sections?}
    E -->|yes| PART[["Partition mode<br/>LLM regroups chapters"]]
```

### The four modes, side by side

| Mode | Chapters covered | Depth | Typical size | Read time | Best for |
|---|---|---|---|---|---|
| **Overview** | Every chapter | 1 slide/chapter | ~15 slides (17-ch handbook) | ~10 min | Stakeholders, all-hands, an intro handoff |
| **Technical** | Every chapter | 2–4 slides/chapter | ~40–60 slides | 30–45 min | Onboarding a new engineer to the whole system |
| **Custom** | Only the topics you name | overview or technical (your choice, applied to the set) | varies with topic count | varies | A sub-team handoff, or a stakeholder deck on "just the eval" / "just ingestion" |
| **Partition** | Every chapter, regrouped into named sections | overview / technical / deep-dive | scales with chapters × depth | 15–90 min | Reshaping the whole handbook for a specific audience |

Overview and technical always cover **every** chapter — they differ in depth, not scope. Custom and partition both let you narrow or reshape scope; the difference is that custom topics are freeform (may not map to chapters 1:1), while partition topics are a clean regrouping of the existing chapters.

### Partition mode's three depths

Partition mode has its own depth dial, independent of the top-level mode choice:

| Depth | Slides/chapter | What's on each slide | Read time (12-ch partition) | Best for |
|---|---|---|---|---|
| **Overview** | 1 | A 4-card takeaway grid, ~2 lines per card | ~15 min | Quick orientation |
| **Technical** | 3 | (1) takeaway grid + ~100-word background, (2) one deep dive on the chapter's core pattern, (3) a second deep dive (algorithm, failure modes, or worked example) | 30–45 min | Onboarding to the whole system |
| **Deep-dive** | 5–7 | Mental model → verbatim code → schema/DDL → math/algorithm → edge cases & failure modes → worked example → perf numbers | 60–90 min | Onboarding someone who will *own* a subsystem, or a design-review deck |

A 4-topic partition at deep-dive depth can reach 80 slides — the skill warns you at the approval gate if scope looks large, and offers to narrow it.

### Every deck, regardless of mode, ends the same way

**A 2–3 slide "what's next" closer.** The skill drafts candidate items from git log, open PRs, `spikes/` directories, and current-posture tables in the handbook, then asks you to confirm/edit before writing those slides. A deck that ends on the last chapter's content looks unfinished. A deck that ends on next steps shows a plan.

---

## What the maintained handbook renders like

`handbook-maintenance` authors and audits the Markdown that [mkdocs-material](https://squidfunk.github.io/mkdocs-material/) renders — and if a project doesn't have that set up yet, `scripts/setup-handbook-site.sh` scaffolds it (see below). The skill's conventions (admonitions, absolute links for anything outside `docs_dir`, consistent chapter structure) are written to look good once mkdocs turns them into HTML. This is the **primary, most polished surface** this toolkit produces — the deck generator below is a secondary way to repurpose the same maintained content, not the main event. These are real pages from a handbook maintained with this skill:

### Home — chapter list, full nav, dark/light toggle
![Handbook home](images/samples/handbook-home.jpg)

### A chapter — deep table of contents, inline code citations
![Handbook chapter](images/samples/handbook-chapter.jpg)

### An architecture flow diagram — Mermaid, rendered inline from a fenced code block
![Handbook flow diagram](images/samples/handbook-flow-diagram.jpg)

### A native table inside a chapter — working cross-repo links
![Handbook reference table](images/samples/handbook-adr-table.jpg)

The maintenance skill's audit discipline compounds as a handbook grows: broken links and stale claims get caught before they ship, instead of accumulating silently across a docs set nobody re-reads end to end.

### Scaffolding a new handbook site

A brand-new project has no `mkdocs.yml`, no theme, nowhere for chapters to render. `handbook-maintenance` checks for this before drafting anything and offers to run:

```bash
"${CLAUDE_PLUGIN_ROOT}/scripts/setup-handbook-site.sh"
```

This creates `mkdocs.yml`, a branded stylesheet (colors pulled directly from `skills/handbook-deck/brand.md` — the site and the deck read the same palette, so they never drift into two different color schemes), a starter chapter if none exist, and `.claude/launch.json` so `mkdocs serve` works with `preview_start` immediately. It's idempotent and never overwrites anything already there — `mkdocs.yml`, `.claude/launch.json`, and any existing chapters are hand-tuned per project, so a second run just reports what's already set up instead of guessing how to merge into it. It never edits a project's dependency file (`pyproject.toml`/`requirements.txt`) automatically either — too easy to corrupt one by guessing at TOML structure — it prints the exact command to run instead.

Pass `--deploy` to also add a GitHub Pages deploy workflow (a thin stub pointing at a reusable workflow this repo hosts). Pass `--wire-ci` to add the PR-comment impact check described in [Keeping the loop closed](#keeping-the-loop-closed-a-pr-check-not-an-autonomous-rewrite) below. Both are opt-in, never automatic — one makes a site publicly reachable, the other changes what happens on every future PR, and neither is something the script should assume for you.

---

## What the deck output looks like

The deck generator turns the same maintained handbook into slides — useful, but it's a **v0.1**: functional and internally consistent, not yet held to the same visual bar as the handbook site above. If you're on the UX/design side at CfA and have an eye for slide layout, we'd genuinely welcome a look at `lib.js`'s helpers and `brand.md`'s rules — that's the highest-leverage place to improve it, since every slide is composed from the same handful of helpers.

Four slides from a real chapter, generated by the toolkit:

<table>
<tr>
<td width="50%"><img src="images/samples/section-opener.jpg" alt="Section opener"></td>
<td width="50%"><img src="images/samples/comparison-table.jpg" alt="Comparison table"></td>
</tr>
<tr>
<td width="50%"><img src="images/samples/numbered-cards.jpg" alt="Numbered cards"></td>
<td width="50%"><img src="images/samples/code-card.jpg" alt="Code card"></td>
</tr>
</table>

Every slide is composed from helpers in [`lib.js`](skills/handbook-deck/lib.js): `contentScaffold`, `sectionOpener`, `card`, `numberedCard`, `codeCard`, `statBlock`, `table`, `brandSquares`, `refStrip`, `iconPng`. Change a helper, change every slide that uses it — coherence is automatic across a 60-slide deck, but the layouts themselves are a first pass.

---

## How a deck actually gets built

```mermaid
flowchart LR
    MD["Markdown handbook<br/>docs/engineer_handbook/chapters/"] --> READ["Claude reads chapters<br/>extracts file:line, PR/issue refs"]
    READ --> JS["batchN.js<br/>(built from lib.js helpers)"]
    JS --> PPTX[".pptx<br/>via pptxgenjs"]
    PPTX --> PDF["PDF<br/>via soffice"]
    PDF --> JPG["JPGs<br/>via pdftoppm"]
    JPG --> QA{"Visual QA<br/>every slide viewed"}
    QA -->|overflow / collision found| JS
    QA -->|clean| FINAL["Final .pptx<br/>handed off"]
```

Nothing renders blind. Every batch of ~25–30 slides gets built, converted to a PDF, rasterized to JPGs, assembled into a contact sheet, and actually looked at (Claude Code can view images) before moving on.

---

## System dependencies

Before installing the plugin, install these on your machine. The deck skill won't work without them.

```bash
# macOS
brew install node libreoffice poppler

# Ubuntu / Debian
sudo apt install -y nodejs npm libreoffice poppler-utils python3-pil

# Windows
# every script in this toolkit is #!/usr/bin/env bash — run them from WSL
# (wsl --install) or Git Bash (comes with Git for Windows), not cmd/PowerShell.
```

Quick sanity check after installing:

```bash
./scripts/check-deps.sh   # from this repo
```

You'll see `✓` for each dep that's available, `✗` with an install hint for anything missing. This checks the **deck pipeline's** dependencies only (`handbook-deck`) — the handbook-site path (`handbook-maintenance`, `handbook-generation`) needs `mkdocs` + `mkdocs-material` + `pymdown-extensions` instead, which `setup-handbook-site.sh` tells you how to add for your project's own dependency manager (`uv add ...` / `requirements.txt`) rather than checking for globally, since those are project-level Python deps, not system tools.

| Dep | What for |
|---|---|
| `node` + `npm` | runs `pptxgenjs`, `sharp`, `react-icons` (the deck library) |
| `soffice` (LibreOffice) | `soffice --headless --convert-to pdf` for rasterization |
| `pdftoppm` (Poppler) | converts the PDF to JPGs for the visual QA loop |
| `python3` + Pillow | builds the contact sheet from the JPGs |

### Conda environment (recommended)

Keeps Pillow and any future Python deck-tooling out of your base interpreter. The toolkit ships `environment.yml`; from a consuming project:

```bash
# Once, after the plugin is cloned into the project:
conda env create -f .claude/plugins/eng-docs-toolkit/environment.yml
conda activate eng-docs
```

The env is named `eng-docs`. Update it later with `conda env update -f .claude/plugins/eng-docs-toolkit/environment.yml --prune` if the spec changes. Node deps still install per-project into the deck output's `node_modules/`.

---

## Install the plugin

### Recommended: install from the marketplace

This repo ships its own `.claude-plugin/marketplace.json`, so no manual file editing is needed:

```
/plugin marketplace add codeforamerica/eng-docs-toolkit-public
/plugin install eng-docs-toolkit@eng-docs-toolkit
```

Both commands have non-interactive CLI equivalents (`claude plugin marketplace add ...` / `claude plugin install ...`) if you're wiring this into a setup script or CI. Adding a marketplace is just a pointer to this repo — nothing is published anywhere centrally, and normal git auth (SSH key, PAT, org membership) still gates access the same way `git clone` would if this were ever a private repo.

**One prerequisite:** if your org restricts which marketplaces can be added via the `strictKnownMarketplaces` managed setting, ask whoever administers that config to allowlist `codeforamerica/eng-docs-toolkit-public` first — otherwise the `add` command is blocked by policy before it touches the network.

Updates aren't automatic; run `/plugin marketplace update` to pull in new plugin versions.

### Fallback: manual clone

If your org doesn't use the plugin marketplace yet:

```bash
mkdir -p .claude/plugins
git clone https://github.com/codeforamerica/eng-docs-toolkit-public .claude/plugins/eng-docs-toolkit
```

Then add to your project's `.claude/settings.json` (create it if needed):

```jsonc
{
  "plugins": [".claude/plugins/eng-docs-toolkit"]
}
```

Add `.claude/plugins/` to your `.gitignore` if you don't want the plugin checked in, or use a submodule for version pinning:

```bash
git submodule add https://github.com/codeforamerica/eng-docs-toolkit-public .claude/plugins/eng-docs-toolkit
```

**Verify `${CLAUDE_PLUGIN_ROOT}` actually resolves before relying on it.** Every script in this toolkit is invoked as `"${CLAUDE_PLUGIN_ROOT}/scripts/..."`, and whether that variable gets populated for a manually-referenced plugin (as opposed to a marketplace install) has varied across Claude Code versions. Ask Claude Code to run `echo $CLAUDE_PLUGIN_ROOT` right after installing — if it's empty, either update Claude Code, or fall back to the plugin's actual absolute path (e.g. `.claude/plugins/eng-docs-toolkit` resolved to a full path) when invoking any script until it's populated correctly.

---

## Usage

After install, just ask Claude Code in plain English — no need to memorize flags:

> *"Generate an engineering handbook from this codebase."*

> *"Build an overview deck of the handbook."*

> *"Build a technical deck of the whole handbook."*

> *"Build a partition-mode deck with these topics: retrieval, platform, quality & ops."*

> *"Audit the handbook against the code and tell me which claims have drifted."*

The skills handle the rest: workflow, QA loop, output location. If you don't specify a mode, Claude Code asks which one before reading any source material.

Three slash commands shorten common invocations:

| Command | What it does |
|---|---|
| `/generate-handbook` | Generate a handbook from scratch, or gap-fill missing chapters into an existing one — see [`handbook-generation`](skills/handbook-generation/) |
| `/build-deck mode=overview` | 1 slide per chapter, every chapter |
| `/build-deck mode=technical` | 2–4 slides per chapter, every chapter |
| `/build-deck mode=custom topics="..."` | User-named topics that may not map 1:1 to chapters |
| `/build-deck mode=partition topics="..." depth=overview\|technical\|deep-dive` | User-named topic sections; the LLM groups chapters into them and sizes proportionally. **Approval gate** on the proposed structure before build. |
| `/audit-handbook` | Run the doc-accuracy audit against the current codebase |

### Partition mode: what the approval gate looks like

Before writing a single slide, partition mode shows you the proposed structure and waits for a yes:

```
Proposed structure — partition mode, technical depth (3 slides/chapter)

Topic 1 · "the retrieval story"  (13 slides = 1 opener + 4 ch × 3)
  ch 04 · topic taxonomy
  ch 07 · retrieval pipeline
  ch 08 · synthesis & rules
  ch 09 · LLM usage patterns

Topic 2 · "the platform"  (10 slides = 1 opener + 3 ch × 3)
  ch 10 · MCP server
  ch 11 · auth & multi-tenancy
  ch 12 · observability

Topic 3 · "quality & ops"  (10 slides)
  ch 13 · eval framework
  ch 14 · quality & issue resolution
  ch 15 · deployment

Unassigned (no clean fit for the topics you gave me):
  ch 00 · project history       [suggest: add a "how it got here" topic, OR skip]
  ch 01 · why & mental model    [suggest: add a "foundations" topic, OR merge into topic 1]

Total: ~34 slides + 1 title + 2–3 next-steps slides.

Approve, or tell me what to change (move ch X to topic Y, add/remove a topic, reorder, etc.).
```

Edit it as many times as you want — Claude Code only builds once you approve the current version. Chapters that don't cleanly fit any topic are always surfaced, never silently dropped.

---

## First deck — what happens, step by step

```mermaid
flowchart TD
    S1["1 · Run scripts/setup-deck-dir.sh<br/>(idempotent — safe on every build, not just the first)"] --> S2["2 · Read the requested chapters in full<br/>extract file:line refs, PR/issue numbers"]
    S2 --> S3["3 · Write a batch script (batch1.js)"]
    S3 --> S4["4 · Run it: .pptx → PDF → JPGs → contact sheet<br/>opens for visual inspection"]
    S4 --> S5["5 · Fix overflow / layout collisions<br/>re-run until clean"]
    S5 --> S6["6 · Hand off the final .pptx<br/>pause before starting the next batch"]
```

Step 1 replaces what used to be three manual steps (`mkdir`, copy `lib.js`, `npm install`) with one idempotent script call — see [`scripts/setup-deck-dir.sh`](scripts/setup-deck-dir.sh). It creates the output directory and `.gitignore` if missing, copies `lib.js` and `package.json` on first run, and on every later run only refreshes `lib.js` if the project hasn't customized it: it tracks a content hash (plus whether that hash is a pristine copy or an accepted customization) in `.eng-docs-toolkit.json`, and refuses to overwrite a copy that's diverged, printing a `diff` command instead. That's what makes "the project can customize `lib.js` without forking" (below) actually safe — a plain `cp` on every run would silently wipe project-specific edits the moment the plugin shipped an update. If a diff turns out to be incidental rather than a real customization, `--adopt-local` re-baselines tracking against the current file without touching it.

Plan ahead for ~10 minutes per batch the first time (longer if the QA loop catches issues), faster on subsequent batches as `lib.js` stabilizes for the project.

---

## Where decks live in the consuming project

```
<consuming-project>/
├── docs/
│   └── engineer_handbook/
│       ├── chapters/                # the handbook markdown (committed)
│       │   └── ch01.md … ch17.md
│       └── decks/
│           ├── .gitignore              # committed — *.pptx, *.pdf, *.png, *.jpg, node_modules/
│           ├── lib.js                  # committed — synced from the plugin, project-customizable
│           ├── .eng-docs-toolkit.json  # committed — sync manifest, don't hand-edit
│           ├── package.json            # committed — pins pptxgenjs / sharp / react-icons
│           ├── overview.js             # committed — one .js per deck you build
│           ├── technical.js            # committed
│           ├── node_modules/           # gitignored — `npm install` once, reused after
│           ├── handbook-overview.pptx  # gitignored — build output
│           ├── handbook-technical.pptx # gitignored
│           └── out-*.jpg               # gitignored — render artifacts from the QA loop
```

The `decks/` directory sits **alongside** the handbook chapters, not separately, so the deck scripts live next to the source material they pull from. Only the build artifacts (`*.pptx`, `*.pdf`, `*.png`, `*.jpg`, `node_modules/`) are gitignored. `lib.js`, `package.json`, the sync manifest, and every batch `.js` script are committed, so the exact generator that produced a given deck is reproducible from git history alone — you're never relying on regenerating it from scratch and hoping the output matches.

---

## Keeping the handbook accurate: `handbook-maintenance`

Docs decay faster than code. This skill runs a verify-against-codebase pass instead of trusting whatever the doc already says.

```mermaid
flowchart LR
    R["Read the doc fully<br/>extract every factual claim"] --> V["Verify each claim<br/>grep, read, query, run the test"]
    V --> M["✓ verified · ✗ wrong · ? unverifiable"]
    M --> F["Fix in source-of-truth order:<br/>code claim first, prose second"]
    F --> RV["Re-verify after edit"]
```

For audits spanning more than ~3 docs, it spawns one parallel agent per doc and aggregates a single findings table. From internal use: a parallel pass against a real 20+ chapter handbook caught genuine drift — stale tool lists, wrong line numbers, references to deleted features — that an earlier sequential pass over the same handbook had missed.

`/audit-handbook` runs this against `docs/engineer_handbook/chapters/` plus root-level `README.md` / `CLAUDE.md` by default, and **only reports** — it never edits, so fix decisions stay with you:

```markdown
## Audit results

| Doc | Total claims | ✓ Verified | ✗ Wrong | ? Unverifiable |
|---|---|---|---|---|

## Drift findings

| Claim | Where claimed | Current truth | Original-sin doc |
|---|---|---|---|

## Recommended fix order
1. ...
```

### Your team's handbook edits are never silently overwritten

Once a project has a maintained handbook, people edit it directly — fixing a wrong sentence, adding context an audit pass wouldn't have known to write. Re-running the audit shouldn't wipe that out. `handbook-maintenance`'s **Protecting human edits** rule checks `git blame`/`git log` on a passage before rewriting it: if the last touch was a human commit and the claims are still true, the wording is left alone even if the skill would have phrased it differently. If the code has since made a human-authored passage factually wrong, the skill flags the conflict for a person to reconcile instead of silently rewriting it. This is the same drift-detection principle `handbook-deck`'s `lib.js` sync uses — content-hash there, git history here.

### Keeping the loop closed: a PR check, not an autonomous rewrite

`scripts/check-handbook-impact.sh` is a deterministic, no-LLM check: since every out-of-`docs_dir` reference in the handbook is required to be an absolute GitHub URL (see above), "which chapters reference this file" is a grep, not something needing model judgment. Wired into `.github/workflows/check-handbook-impact.yml` — a **reusable workflow** — it runs on every PR and comments (idempotently, updating the same comment rather than piling up new ones) when the PR touches a file the handbook cites, nudging whoever's reviewing to run `/audit-handbook` before or after merging. No LLM call, no API key, no auto-generated PR — just a pointer at the right moment, with a human deciding whether and how to act on it.

To wire this into a consuming project, run:

```bash
"${CLAUDE_PLUGIN_ROOT}/scripts/setup-handbook-site.sh" --wire-ci
```

This writes a thin caller workflow, pinned to the currently-installed plugin version (never `@main` — an unpinned reusable workflow here would mean every PR re-fetches and executes this repo's current main branch inside a job holding `pull-requests: write`). It's the same idempotent, never-overwrite behavior as the rest of the script — re-running it after the file already exists just reports that and leaves it alone.

If you'd rather add it by hand (or you're not using the plugin), the generated file looks like this:

```yaml
# .github/workflows/check-handbook-impact.yml
name: Check handbook impact
on:
  pull_request:
    types: [opened, synchronize]
jobs:
  check:
    uses: codeforamerica/eng-docs-toolkit-public/.github/workflows/check-handbook-impact.yml@v0.9.0
    with:
      pr_number: ${{ github.event.pull_request.number }}
      base_ref: ${{ github.event.pull_request.base.ref }}
      handbook_dir: docs/engineer_handbook/chapters
      toolkit_ref: v0.9.0
```

Pin `@v0.9.0` and `toolkit_ref` to the same tag — there's no reliable way for the reusable workflow to introspect which ref it was called at, so the two have to be kept in lockstep explicitly. No secrets required for this workflow: it never calls the Anthropic API.

---

## Project conventions the skills assume

The skills look for these by default; override via env vars or by passing arguments in the invocation.

| What | Default | Override |
|---|---|---|
| Handbook source | `docs/engineer_handbook/chapters/` | `HANDBOOK_DIR` env var |
| Deck output | `docs/engineer_handbook/decks/` | `DECK_OUTPUT_DIR` env var |
| Brand kit | `skills/handbook-deck/brand.md` (CfA) | Fork the skill and edit `brand.md` |

---

## License

[PolyForm Noncommercial 1.0.0](LICENSE). Use is permitted for any noncommercial purpose, including by educational, government, and nonprofit organizations — which covers civic-tech reuse. Commercial use requires a separate license.

## Contributing

Issues and PRs welcome. The three skills are meant to stay small surfaces. If you want to add a fourth (e.g. an ADR-writer, a glossary-checker), open an issue first so we can talk about scope before you write code.

## Open questions we'd like help with

`handbook-generation` is new and the questions below don't have settled answers yet — this is where we want outside eyes, not a finished spec:

- **Audit rigor.** Step 5's verification pass confirms every citation resolves to real code, but it's narrower than a full `handbook-maintenance` audit (there's no prior claim to check a fresh chapter against). Is grep-confirming citations enough, or does freshly generated content need a second, independent verification pass before it's trusted at the same level as a hand-audited chapter?
- **The publishing pipeline.** Right now a generated handbook lands as one PR and a human reviews it before merge — same as everything else in this toolkit. Is a single PR the right unit of review for 10+ generated chapters at once, or should large generations split into smaller reviewable batches?
- **The AI-generated disclaimer.** `handbook-generation` now stamps every fresh chapter with a short provenance note (see the skill's Step 4) that says it was AI-drafted and audited as of a given commit, and that a human's later edit supersedes it. Is that the right level of disclosure, or too easy to skim past?
- **Tone and AI-jargon.** `skills/shared/authoring-guide.md` has this toolkit's own ban list and voice rules, refined against real decks and chapters. [conorbronsdon/avoid-ai-writing](https://github.com/conorbronsdon/avoid-ai-writing) is a more exhaustive, actively maintained catalog of the same problem — should it get wired into the QA loop as an actual check (the way `handbook-deck` already content-greps for `undefined`/`NaN`/`TODO:`), or is a "read this before drafting" pointer enough?

If you have a strong opinion on any of these, open an issue rather than just fixing it quietly — these are judgment calls that affect every chapter this toolkit generates, worth discussing before they're locked in by whoever gets to it first.
