---
name: handbook-deck
description: Build PowerPoint decks from engineering handbook chapters using pptxgenjs running locally, with a shared layout library, the Code for America brand kit, and a render-and-inspect QA loop. Use when the user asks to build, generate, or produce a deck / slides / presentation from Markdown documentation in `docs/engineer_handbook/chapters/` or a similar long-form Markdown handbook.
---

# Handbook Deck

This skill turns long-form Markdown documentation into a presentable PowerPoint deck. Compose every slide from the shared helpers in `lib.js` — that is what makes the deck look coherent across 60+ slides without per-slide willpower.

This skill **runs locally** via Claude Code on the engineer's machine. The build pipeline (`pptxgenjs` → PDF via `soffice` → JPGs via `pdftoppm` → contact sheet via Pillow) executes on the host. If the user reports any of those tools missing, point them at `scripts/check-deps.sh` in the plugin root before proceeding — there's no point starting a deck if the QA loop can't run.

## Read these before writing any slide code

1. **`brand.md`** in this skill folder — the CfA palette, font stack, layout primitives, and the explicit list of things never to do (no color bars, no accent stripes, no title underlines, etc.). This skill is self-contained on the pptxgenjs rules; everything load-bearing is in `brand.md` or in `lib.js`.
2. **The source chapters** — actually read them, not skim. Extract specific file paths, line numbers, constants, PR/issue numbers. They go in two places on every content slide: inline in the prose, and in a monospace reference strip at the bottom.

## The non-obvious rules that produce a polished deck

Five rules — skipping any of them is how decks look broken.

1. **Build `lib.js` first.** Before any slide code, scaffold `lib.js` with the palette, layout constants, and the composable helpers it exports (`contentScaffold`, `sectionOpener`, `refStrip`, `card`, `numberedCard`, `codeCard`, `statBlock`, `table`, `brandSquares`, `iconPng`). Every slide is assembled from these. Never inline styling per slide — change the helper, not the slide.

2. **Source material discipline.** Read the chapters in full. Extract concrete specifics: `app/lib/efile/tax_calculator.rb:42`, `PR #229`, constants like `CLIENT_INACCESSIBLE_STATUSES`. These land **in two places** on every content slide:
   - Inline in the prose or in a code card
   - In the monospace reference strip at the bottom (`refStrip`)

3. **Visual QA loop, every batch.** After building each batch (~25–30 slides):
   - `node batchN.js` → produces `batchN.pptx`
   - `soffice --headless --convert-to pdf batchN.pptx`
   - `pdftoppm -jpeg -r 100 batchN.pdf out` → JPGs (one per slide)
   - Build a PIL contact sheet from the JPGs: `python3 -c "<contact-sheet snippet>"` (the SKILL knows the snippet — assemble into rows of 3 or 4)
   - **Actually view it.** Read tool on each JPG, or open the contact sheet. Look at every slide thumbnail.
   - Open the densest 4–5 slides full size; fix any text overflow, layout collisions, or contrast issues
   - Then content-grep: `undefined | \[object | \bNaN\b | placeholder | TODO: | \${ ` (word-boundary NaN so it doesn't match `tenant` / `dominant`)
   - If pptxgenjs's output ZIP isn't opening in PowerPoint cleanly, the standard fix is to unzip + re-zip with `-X` (no extra fields) — Claude Desktop's bundled skill includes a `rezip.py` helper; for local builds you can do it inline with `cd /tmp/pptx-rezip && unzip ... && zip -X ...`.

4. **Plain expert voice, not pitch jargon.** Slide titles state what the slide is about. Captions cite real files and functions. No marketing language, no "leverage," no "empower." If the source chapter doesn't say it, the slide doesn't say it. See **Voice discipline** below for the specific AI-tell phrases and punctuation habits to avoid, and what to imitate instead.

5. **Prompt the user for mode, then ship one file.** Don't ask "which chapters?" — ask "which version?" (overview / technical / custom / partition). The mode determines depth and structure. Build the whole deck server-side; internal batching is a QA mechanic, not a user-facing handoff. The user wants a presentation, not a sequence of approvals. Partition mode has an approval gate on the proposed structure (see below), because it's a decision that shapes the whole deck, not a batch to sign off on.

## Workflow

### 0. Check whether the handbook has a rendered site yet

Reuse the exact check `handbook-maintenance` and `handbook-generation` already have — don't re-describe it here. If `mkdocs.yml` doesn't exist in the target project, this handbook has no permanent home to render as a site yet.

This doesn't block building the deck — proceed either way. But flag it to the user before building, don't build past it silently:

> This handbook doesn't have a rendered site yet (no `mkdocs.yml`) — want me to scaffold one first with `setup-handbook-site.sh`, or just build the deck for now?

Per the README, the mkdocs site is the primary, most polished surface this toolkit produces; the deck is a secondary way to repurpose the same content. A deck built from chapters that never get a rendered site is a common way for a handbook effort to quietly stall right after the deck ships — everyone has slides, nobody has a place to read the source material they came from.

### 1. Prompt the user for mode before writing anything

When the user asks for a deck, the first thing you do is pick a mode. If the invocation doesn't already specify one (via `/build-deck mode=…` or natural-language equivalent), ask:

> Which version of the deck?
>
> 1. **Overview** — 1 slide per chapter, every chapter. Reads in 10 minutes. For stakeholders, intros, all-hands.
> 2. **Technical** — 2–4 slides per chapter, every chapter, with code cards, diagrams, the trace fields, the constants. Reads in 30–45 minutes. For onboarding engineers.
> 3. **Custom** — you give me a list of topics (which may not map 1:1 to handbook chapters), and choose overview or technical depth for the set.
> 4. **Partition** — you name a set of topic sections (e.g. "the retrieval story, the platform, quality & ops"). The LLM groups the handbook's chapters into those topics, orders them, and generates slides proportional to chapter count. Three depths: **overview** (1 slide/chapter), **technical** (3 slides/chapter), **deep-dive** (5–7 slides/chapter, with verbatim code from the codebase, actual math, schema DDL, edge cases, and a worked example). Reads in 15 minutes to 90 minutes depending on depth. Good for shaping the handbook to a specific audience.

Wait for the answer. Don't infer. The same handbook produces four very different decks, and "wrong choice" wastes 30 minutes and ~$2 of API time.

### 2. Plan the deck per mode

**Overview** (1 slide per chapter): each slide gets
- Eyebrow: `ch NN · <chapter name>`
- Title: the chapter's one-line summary (from the chapter's subtitle / first paragraph)
- 3–4 short body lines or one small card with the key takeaways
- Refs strip with the 1–2 most important file:line / PR references

Result: ~15 slides for a 15-chapter handbook, ~5 minutes to build, presents in 10.

**Technical** (2–4 slides per chapter, **every chapter** in the handbook): cover the entire handbook at depth. For each chapter, decide between 2, 3, or 4 slides based on the chapter's natural sub-structure:
- 2 slides: overview + one deep dive (small chapters)
- 3 slides: overview + two deep dives (most chapters)
- 4 slides: overview + three deep dives + worked example (chapters with a flagship pattern, e.g. retrieval, ingestion)

**Do not narrow scope to a subset of chapters** — that's custom mode. Technical mode means "the same handbook as overview, but at depth." If the user wants only e.g. chs 10–12 at technical depth, the right answer is "custom mode, technical depth, scope=10–12." Confirm scope before building if you find yourself wanting to skip chapters.

Each deep-dive slide pulls in real code: a `codeCard` with constants or schemas, a `table` for comparisons, `numberedCard`s for sequential steps, `statBlock`s for current numbers. Add a `sectionOpener` (with `brandSquares` motif) between logical groupings (foundations / pipelines / platform / quality).

Result: ~40–60 slides for a 17-chapter handbook, presents in 30–45 minutes.

**Custom**: confirm the topic list with the user before building. Each topic is named like a chapter (eyebrow + title), but the source material can span multiple chapters. Then ask overview vs technical for the set — applies to every topic uniformly. Useful for stakeholder decks ("just the eval, just the ingestion") or for sub-team handoffs.

**Partition** (chapters grouped into user-named topics, sized by chapter count): different from custom mode — here the topics ARE handbook chapters, just regrouped and reordered. Slide count scales with the chapters in each topic.

If the invocation doesn't already include `topics=…` and `depth=…`, ask for both:
- The list of topic sections (free-text, comma-separated, 2–6 topics typical)
- Depth: **overview** (1 slide/chapter), **technical** (3 slides/chapter), or **deep-dive** (5–7 slides/chapter, with verbatim code, math, schema DDL, edge cases, and a worked example)

### What each depth actually contains

**Overview (1 slide/chapter)**: a 4-card takeaway grid. ~2 lines per card. Total deck for a 12-chapter partition: ~16–20 slides. Presents in 15 minutes.

**Technical (3 slides/chapter)**: the current default.
- Slide 1: 4-card takeaway grid with background prose (~100 words explaining the *why* for someone new).
- Slide 2: one deep-dive on the chapter's core pattern (code card + supporting card, numbered sequence, or table + code card).
- Slide 3: a second deep-dive on a different aspect (algorithm, failure modes, worked example).
- Total for a 12-chapter partition: ~40–50 slides. Presents in 30–45 minutes.

**Deep-dive (5–7 slides/chapter)**: full technical depth for engineers who will modify this subsystem. Each chapter includes:
- Slide 1 — **Mental model / background**: extended prose (150–200 words) in a big card, with 2–3 supporting cards below.
- Slide 2 — **Verbatim code**: full-width `codeCard` (12+ inches) showing the actual function, class, or module from the codebase. Not summarized. If a function is over 30 lines, split across two slides.
- Slide 3 — **Schema / data structures**: actual SQL DDL, Pydantic model, or type definitions. Include indices and triggers, not just columns.
- Slide 4 — **Math / algorithm**: when the chapter has a formal algorithm or a math-y decision (BM25 scoring, bootstrap CIs, cost formulas, cap-and-rank budgets), show the math in monospace with real variable names. Use unicode `≤ ≥ ∑ →`. Cite the paper if there is one.
- Slide 5 — **Edge cases + failure modes**: table or numbered cards showing what goes wrong (past regressions from git history, NULL handling, race conditions, retry logic) and how the code handles each.
- Slide 6 (flagship chapters only) — **Worked example**: one real question flowing through the system, with actual trace fields, actual chunk IDs, actual synthesis output. Show what the log looks like when this chapter's code runs.
- Slide 7 (optional) — **Perf numbers + tradeoffs**: latency, cost, throughput, storage. Real numbers from the eval or Anthropic billing dashboard, not made up.

Not every chapter needs all 7. Small chapters can be 3–4 slides. Flagship chapters (retrieval, ingestion, taxonomy) should be 6–7. Total deck for a 12-chapter partition: ~60–80 slides. Presents in 60–90 minutes.

**When to use each depth:**
- Overview: stakeholders, all-hands, an intro handoff.
- Technical: onboarding a new engineer to the whole system.
- Deep-dive: onboarding someone who will *own* a subsystem (routing, ingestion, eval), or a design-review deck.

**Scaling reminder:** a 4-topic partition at deep-dive depth can reach 80 slides. If the user hasn't scoped, warn them at the approval gate and offer to narrow (fewer topics, or a subset of chapters within each topic).

Then, **before writing any slide code**:
1. Read chapter titles + first-paragraph summaries only (this is planning, not authoring — save the full read for after approval)
2. Assign each chapter to exactly one of the user's topics (clean partition — no chapter in two topics)
3. Order chapters within each topic by logical dependency, not just numeric order (e.g. taxonomy before retrieval, not by chapter number)
4. Order the topics themselves by logical dependency (foundational-first by default)
5. **Show the proposed structure back to the user** in this compact outline format:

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

6. **Wait for approval.** If the user edits, apply the edits and re-show (don't build after a "yes but also…"). Only build when they say "yes" / "go" / equivalent to the CURRENT proposal.
7. On approval, build. Read each assigned chapter in full (this is where the deep read happens, not step 1). Produce section openers between topics — the section opener's eyebrow is the topic ordinal ("part two"), and the title is the topic name in title case.

Handling unassigned chapters:
- If a chapter clearly doesn't fit any topic, **surface it** in the "Unassigned" block above. Don't force-fit silently.
- Suggest one of: add a new topic to cover it, merge into an existing topic, or skip it entirely.
- Never drop a chapter without telling the user.

Result: overview depth typically ~15–25 slides; technical depth typically ~25–50 slides. Presents in 15–40 minutes.

Output filename: `handbook-partition-<slug>.pptx` where slug is a kebab-case abbreviation of the topics (e.g. `handbook-partition-retrieval-platform-ops.pptx`). Keep it under 40 chars.

### 2b. Every mode ends with a "what's next" section (2–3 slides)

Regardless of which mode you're building, the final section of the deck is a **"what's next" closer** — 2–3 slides on what the team is tackling next: hardening paths, unresolved gaps, planned experiments, in-flight work.

**Don't invent it.** You have context (git log, open PRs, appendix A tribal knowledge, chapter 00 project-history if present, `spikes/` directories, current-posture tables like the one in ch 15) — that context is a **seed**, not the final content. Draft 3–5 candidate items from what you can find, then **ask the user which of these are actually next, which to drop, and which real items you missed**. Do this before writing the slides — same approval-gate discipline as partition mode.

The output section:
- **Slide 1**: section opener — eyebrow `part N · what's next`, title `Where we're going`, subtitle 1–2 lines
- **Slide 2** (always): 3–6 planned items as a card grid or `numberedCard` sequence. Each item names WHO/WHAT/WHEN if known ("multi-tenancy filter · Danielle · before first partner"). If none of that is known, name only the technical work.
- **Slide 3** (optional, add when there's genuine open-question content): "still-open questions" — decisions not yet made, forks in the road, things where the team wants feedback. Use `card` with `fill: C.sand` to signal "this is a discussion, not a plan."

If the user has no next-steps context and doesn't want a projection, they can skip this section — but the SKILL's default is to prompt for it, not to omit it silently. A handbook deck that ends on the last chapter's content looks unfinished. Ending on "here's what's next" shows a plan.

### 3. Build the whole deck — one file, one handoff

Regardless of mode, output is **one `.pptx`**. The user doesn't see batches; they see a finished deck.

Internally, for the QA loop, you may render and inspect in groups of ~25–30 slides (so the contact sheet stays viewable), but that's a build-time mechanic. Don't ask the user to "review batch 1" — just build the whole thing, QA-loop it section by section, fix issues, and hand off the single file.

For decks under 30 slides (overview mode, small handbooks): build it all in one pass.

For decks over 30 slides (technical mode, full handbooks): build in render-groups of ~25–30 slides for the QA loop, but assemble into one `.pptx` at the end. Use the same `pres` object across groups; just call `pres.writeFile` once at the end.

### 4. Set up the deck directory in the consuming project

Default location: `docs/engineer_handbook/decks/` (override with `DECK_OUTPUT_DIR`). Run the plugin's setup script instead of freehanding `mkdir`/`cp`/`npm install`. Use `${CLAUDE_PLUGIN_ROOT}` for the script itself and `${CLAUDE_PROJECT_DIR}` for the output path — both are substituted automatically by Claude Code, and anchoring both explicitly means the command is correct no matter what the current working directory happens to be (do **not** write the bare relative form `scripts/setup-deck-dir.sh ...` or phrase this as "run from the plugin root" — either one silently creates the deck directory inside the plugin's own checkout instead of the consuming project):

```bash
"${CLAUDE_PLUGIN_ROOT}/scripts/setup-deck-dir.sh" "${CLAUDE_PROJECT_DIR}/${DECK_OUTPUT_DIR:-docs/engineer_handbook/decks}"
```

This is idempotent — run it before every deck build, not just the first one. It:

- Creates the output directory and a `.gitignore` (`*.pptx`, `*.pdf`, `*.png`, `*.jpg`, `node_modules/`) if missing
- Copies `package.json` (pins `pptxgenjs` / `sharp` / `react-icons`) if missing
- Syncs `lib.js` from the plugin, but **never clobbers project customizations**: it tracks a content hash plus a `customized` flag in `.eng-docs-toolkit.json`, and only refreshes `lib.js` when the project's copy is an untouched, non-customized copy of what was last synced. If the project has edited `lib.js`, the script leaves it alone and prints a `diff` command instead of overwriting — do not manually `cp` over it to "fix" a stale version; that's the one thing this script exists to prevent. If a diff turns out to be incidental (e.g. a formatter touched whitespace, not a real customization), re-run with `--adopt-local` to resume tracking from the current file without discarding it.
- Runs `npm install` only if `node_modules/` doesn't exist yet; on failure it prints npm's full error output instead of dying silently

Result:

```
docs/engineer_handbook/decks/
├── lib.js                  # synced from the plugin; customize freely once it exists
├── .eng-docs-toolkit.json  # sync manifest (plugin version + lib.js hash) — don't hand-edit
├── batch1.js               # slide content for the first batch
├── package.json            # copy of examples/package.json — pins the deps
└── .gitignore              # *.pptx, *.pdf, *.png, *.jpg, node_modules
```

If system deps (LibreOffice, Poppler, Pillow) aren't installed, stop and point the user at `scripts/check-deps.sh` in the plugin root. There's no fallback for these — without them the QA loop can't run and the deck isn't verifiable.

### 5. Write the batch script

`batchN.js` imports from `lib.js` and assembles slides. Pattern:

```javascript
const { newPres, contentScaffold, refStrip, card, codeCard, statBlock, C } = require("./lib");
const pres = newPres();

const s = pres.addSlide();
contentScaffold(s, {
  eyebrow: "ch 02 · the calculation engine",
  title: "set_line has three calling conventions",
  refs: [
    "tax_calculator.rb:42-59 (set_line)",
    "tax_form_line.rb:17-20 (value access tracking)",
    "ny/it201.rb:33 (object+field convention)",
  ],
});
// ... cards, code cards, etc. via lib helpers
// NEVER inline styling.

pres.writeFile({ fileName: "batch1.pptx" });
```

### 6. QA loop (do not skip)

```bash
node batchN.js                                # → batchN.pptx
soffice --headless --convert-to pdf batchN.pptx       # → batchN.pdf
pdftoppm -jpeg -r 100 batchN.pdf out          # → out-1.jpg ... out-N.jpg

# Contact sheet (one image with every slide as a thumbnail):
python3 <<'PY'
from PIL import Image
import glob, math
jpgs = sorted(glob.glob("out-*.jpg"))
imgs = [Image.open(j) for j in jpgs]
cols = 3
rows = math.ceil(len(imgs) / cols)
w, h = imgs[0].size
sheet = Image.new("RGB", (w*cols, h*rows), "white")
for i, im in enumerate(imgs):
    sheet.paste(im, ((i%cols)*w, (i//cols)*h))
sheet.thumbnail((2400, 2400))
sheet.save("contact-sheet.jpg", quality=85)
PY

# Use the Read tool on contact-sheet.jpg and every out-*.jpg. Look at every slide.
# Open the densest 4–5 individually at full resolution.

grep -RE 'undefined|\[object|\bNaN\b|placeholder|TODO:|\$\{' batchN.js
```

Read each JPG via the Read tool — Claude Code can view images. If you see overflow, collisions, contrast issues, or anything wrong, fix the generator script (or `lib.js`) and re-run. **Do not** declare done without viewing every slide.

### 7. Hand off

One `.pptx` named by mode: `handbook-overview.pptx`, `handbook-technical.pptx`, `handbook-custom-<topic-set>.pptx`, or `handbook-partition-<slug>.pptx`. Copy to `$DECK_OUTPUT_DIR` (default `docs/engineer_handbook/decks/`). Tell the user the path and the slide count. Report separately: total slide count, count of content slides, and count of "what's next" slides so the user sees the closing section landed.

If the user wants iteration on a specific slide or chapter after seeing the deck, that's a separate invocation — not "build batch 2." Re-run the skill with `--scope chapter=07` or similar to rebuild only that section.

## Voice discipline

See [`skills/shared/authoring-guide.md`](../shared/authoring-guide.md) for the full voice discipline (AI-tell headings, the ban list, em dashes, sentence rhythm, show-don't-summarize) and the visual-composition guidance (when a diagram, table, or callout actually earns its place). It's shared with `handbook-generation` so a project's slides and its chapters don't drift into two different voices. Everything below is deck-specific on top of that — the shared doc's "headings" guidance covers slide titles too, in the same terms.

### Title-slide subtitle: an agenda, not deck metadata

The title slide's subtitle is not a description of the deck ("Fifteen chapters, regrouped into four sections, expanded to technical depth, reads in about forty minutes"). It is an **agenda tease**: one line that names what the audience is about to see. Two shapes work:

- **One-line topic list.** "Overview & architecture, ingestion, search & retrieval, and evaluation."
- **One-sentence system description + topic list.** "A tax-filing platform spanning federal and 6 state products. Four parts: intake & submission, the calculation engine, the PDF pipeline, and deployment."

### Section-opener subtitles: keep them short and list-y

Section-opener subtitles preview the chapters that follow, not the entire theory of the section. Keep them under 20 words. Ideal shape is a comma-separated list of the chapter subjects:

- Good: `Project history, mental model, data layer, MCP server, auth, observability, deployment.`
- Bad: `Project history, the Statesman state machine that gates every submission through 15 states, the calculation engine's dependency tracking, the 36 PdfFiller classes and their shared contract, and deployment. This is what you need to know to navigate any file in the codebase.`

### Background before technical, in deck terms

The shared doc's "background before technical" applies directly; in slide terms that means a card grid of four items with one line each is usually too lean. Prefer: one prose paragraph (100–150 words) plus 2–3 short supporting cards, or a table with a "what this does" *and* "why we do it" column, or a code card next to a card explaining the problem it solves. If a domain expert or new engineer couldn't understand the slide without having read the whole handbook, it's too lean.

## Hyperlinks are required

Every reference to a PR, commit, file:line, ADR, or external URL should be a real hyperlink, not plain text. The reader can't act on `PR #29` if it doesn't link anywhere.

### `refStrip` accepts `{text, url}` objects

`lib.js`'s `refStrip` (and by extension `contentScaffold`'s `refs` array) accepts either a string or an object with `{text, url}`. Use the object form whenever a URL is knowable:

```javascript
contentScaffold(s, {
  eyebrow: "ch 02 · calculation engine",
  title: "set_line wraps every formula in tracking",
  refs: [
    { text: "tax_calculator.rb:42-59", url: "https://github.com/codeforamerica/vita-min/blob/main/app/lib/efile/tax_calculator.rb#L42-L59" },
    { text: "efile_submission_state_machine.rb#L29-41", url: "https://github.com/codeforamerica/vita-min/blob/main/app/state_machines/efile_submission_state_machine.rb#L29-L41" },
    { text: "README.md#L39-40", url: "https://github.com/codeforamerica/vita-min/blob/main/README.md#L39-L40" },
  ],
});
```

### URL patterns

For a project hosted on GitHub, the patterns are:

- **PR**: `https://github.com/<org>/<repo>/pull/<N>`
- **Commit**: `https://github.com/<org>/<repo>/commit/<hash>`
- **File:line**: `https://github.com/<org>/<repo>/blob/main/<path>#L<line>` (or `#L<a>-L<b>` for ranges)
- **Issue**: `https://github.com/<org>/<repo>/issues/<N>`
- **ADR**: usually a file:line link into `docs/adr/`

Verify the org/repo before writing links. If the consuming project isn't on GitHub, adapt to its host (GitLab, Gitea, etc.).

### When a URL isn't knowable

Plain strings still work. Use them for internal shorthand like "the Statesman state machine" or "the 36-filler contract" where linking wouldn't help.

### Don't over-link inside body text

`refStrip` is the primary place for links. Inline hyperlinks inside a card body get lost visually. Reserve inline links for cases where the body is quoting a specific thing (e.g. a code card's eyebrow can be a link when the code is verbatim from one file — otherwise use the `refs` array).

## Common gotchas

- **`create_file` fails if the path already exists.** Either delete first or use bash `cat >`. This applies to batch scripts (`batchN.js`) — **never** to `decks/lib.js` or `decks/.eng-docs-toolkit.json`. Those two are only ever touched by `scripts/setup-deck-dir.sh`; deleting-and-recreating `lib.js` by hand destroys the drift-detection that protects a project's customizations.
- **Grid layouts:** before placing a "note" or label in a computed grid, check which cell is actually empty. Most layout collisions come from a label landing on top of an occupied cell.
- **5-card row math.** For a 5-card row across the slide width, use `W=2.4, GAP=0.2, X0=0.5` — that fits exactly inside the 13.33" slide. `W=4.0` (which works for 3 cards) overflows; the cards after column 2 will be off-slide and clipped. Same rule for any N-card row: solve `N*W + (N-1)*GAP + 2*margin ≤ 13.33`.
- **Numeric titles must match the array.** Titles like "Seven steps" / "Three lenses" / "Four failure modes" mirror an array's length. Easy to drift when you edit the array later. Before declaring a slide done, count the cards and verify the title matches `items.length`. A `grep -E 'Three|Four|Five|Six|Seven|Eight|Nine|Ten' batchN.js` is a quick smell-test.
- **`table()` auto-sizes row heights.** If a cell wraps to two lines, the row grows. A fixed `h=` budget that worked for short text will overflow when text wraps, and the next element below the table will collide. Either keep cell text on one line, or give the table 50% more height than it looks like it needs, or move the next element down and re-render to confirm.
- **`const` reassignment inside layout loops** is a fast way to break a build silently — use `let` for any value mutated in a loop.
- **For long generators**, write the file in one shot rather than many small `str_replace` edits. Long edit chains compound formatting issues.
- **Don't paraphrase code.** If you cite `_MAX_TOTAL = 35`, the constant is literally `_MAX_TOTAL = 35` in the source. Verify before citing.

## Output conventions

- One `.pptx` per batch, named by chapter range: `ch00-05.pptx`, `ch06-09.pptx`, etc.
- Output directory: `$DECK_OUTPUT_DIR` if set, else `docs/engineer_handbook/decks/`
- `.gitignore` the artifacts (`*.pptx`, `*.pdf`, `*.png`); commit the source `.js` files so the build is reproducible
- Final deck file goes in the project's outputs directory; tell the user the path
