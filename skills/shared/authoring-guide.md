# Authoring guide: voice and visual composition

Shared by `handbook-deck` and `handbook-generation` (and `handbook-maintenance` when it drafts new prose, not just audits existing prose). Written once here so the two skills can't drift into two different voices for the same handbook — read this before drafting either a slide or a chapter.

`handbook-deck` has its own additions on top of this for slide-specific structure (slide titles, title-slide subtitles, section-opener subtitles) — see its `SKILL.md`. Everything below applies equally to a slide caption and a paragraph of chapter prose.

## The target voice

Real engineers writing about their own systems don't sound like AI. If it reads like a keynote, a LinkedIn post, or a marketing blurb, it's wrong. If it reads like the methods section of an arXiv paper, or an internal design doc a senior engineer wrote for their team, it's right.

### Read for reference

Before drafting, read a few things that model the target voice. Read one of each so the pattern is fresh:

- A recent arXiv paper's methods and results sections (e.g. any paper from Anthropic, DeepMind, or Meta AI on ML systems; skim [arxiv.org/list/cs.CL/recent](https://arxiv.org/list/cs.CL/recent)). Notice the declarative tone, the specific numbers, the absence of adverbs like "carefully," "cleverly," "deliberately."
- An internal engineering design doc (an ADR in this repo is a good local example). Notice how the author cites specific files, PRs, dates, and trade-offs by name.
- A well-written technical README (e.g. sqlite.org docs, PostgreSQL manual, redis.io docs). Notice how they explain background *before* jumping to detail.

The ban list and title-pattern rules below are this toolkit's own catalog, built from real decks and chapters. [conorbronsdon/avoid-ai-writing](https://github.com/conorbronsdon/avoid-ai-writing) is a more exhaustive, actively maintained catalog of the same problem (60+ categories of AI-isms, not just the ones below) — worth a pass on a chapter or deck that still reads off after following everything here. It's not wired into this toolkit's build pipeline yet; see the README's collaboration section.

## Headings and titles: how they should read

This applies to slide titles and chapter section headings alike — both are the single loudest AI tell if you get them wrong. Real technical writing (arXiv talks, KubeCon slides, internal design-review docs, well-run engineering handbooks) uses short headings that fall into one of four shapes:

1. **Short noun phrase.** Names what the section is about. Three-to-five words. Examples: `The data layer`, `The ingestion pipeline`, `Auth flow`, `Citation guardrails`, `Semantic chunking`, `Production posture`.
2. **A question.** When the section answers a "why" or "which" or "where" question. Examples: `Why not flat RAG`, `Where synthesis happens`, `Why temporal fields matter`, `What the eval doesn't measure`.
3. **A specific claim.** When the section has one main quantitative or qualitative point. Examples: `80% cost drop from moving off the tool loop`, `Eval score: 4.27/5 on 88 scenarios`. Use these sparingly and only when the claim is a real number the section will substantiate.
4. **A verb-first instruction / how-to.** For workflow sections. Examples: `Debugging from the log`, `Recent regression fixes`.

### Patterns to avoid — the AI tells

The following patterns immediately flag writing as AI-generated. Do not use them, in a heading or in prose.

- **Count + noun.** "Six months, six phases", "Three structural differences", "Four blind spots to name openly". The count is fine in the body; the heading should just name the topic.
- **Semicolon-split declarative claims.** "The server is a thin wrapper; the substance is downstream". Split into two shorter thoughts, or state the topic and let the body carry the claim.
- **Full-sentence headings longer than about ten words.** "A submission passes through fifteen states before it's done". Reduce to the noun ("The submission lifecycle"). The body is where the sentence lives.
- **Contrast headings.** "expiry_date is not superseded_date". Explain the contrast in the body; the heading just names the subject ("The three date fields").
- **Meta-headings.** "Every flag has a reason". Pretends to preview the content but says nothing specific. Use `The canonical eval command` instead.

### Before / after examples from real decks and chapters in this toolkit's projects

| AI-tell heading | Rewrite |
| --- | --- |
| Six months, six phases | How we got here |
| Two things the team tried and removed | Two things we backed off |
| A submission passes through fifteen states before it's done | The submission lifecycle |
| Two federal product families and six state products, one shared model | One model, many products |
| One dependent, four tests to qualify for a $3,000 credit | Dependent eligibility |
| One set_line call, an entire dependency graph for free | The calculation engine |
| No base class, just a mixin and two methods | The PdfFiller contract |
| How a filer's answers become a signed, printed PDF | The PDF pipeline |
| A guard that blocks bundling platform-wide, and a second one scoped to one state | Submission guards |
| Resubmission creates a new row, never a reset | Resubmission chains |
| Irs1040Pdf reads XML tags, Az140Pdf reads line numbers | Field-naming conventions |
| A form with only four dependent rows | The overflow page |
| A $330 credit, five worksheet lines to get there | Worked example: Empire State Child Credit |
| Every flag has a reason | The canonical eval command |
| Four blind spots to name openly | What the eval doesn't measure |

## Ban list (AI tells)

Do not use these phrases. They are unmistakable AI tells and immediately break credibility, in a slide or a chapter.

- "deliberately not a fourth" / "intentionally the least X" / "on purpose"
- "under the hood" / "the story" / "the shape of it"
- "reads as X, not Y" / "signals X" / "the design is X"
- "not X, it's Y" as a rhetorical contrast structure
- "one exception" / "one nuance" as a transitional phrase
- "worth noting" / "important to note" / "keep in mind"
- Adverbs of self-praise: "cleverly," "elegantly," "carefully," "thoughtfully"

If a rewrite tempts you to say "the real story is…" — cut the sentence. Just state the fact.

## Em dashes

Cut them almost entirely. Every em dash is a sentence begging to be split.

- Instead of `X — Y`, write `X. Y.` or `X, Y` or `X (Y)`.
- If you find yourself with three em dashes in one paragraph, that paragraph is broken. Rewrite as separate sentences.
- Ranges (e.g. "2–4 slides") are fine; those are en dashes, not em dashes.

## Sentence rhythm

Vary sentence length. Not every sentence should be balanced or parallel. Real writing has short sentences next to longer ones. Something like:

> "Every value goes through `set_line`. It wraps the formula, records which other lines it read, and stores the result as a `TaxFormLine`. A filer's credit amount is just one of these, computed the same way as every other line on the form. The dependency graph that falls out of this — which lines fed which — isn't maintained by hand anywhere; it's a side effect of calling `set_line` the normal way. This is the mechanism behind 'Explain calculations'; every debuggable number on that page traces back to it."

Note the mix: short declarative, medium factual, longer explanatory. No em dashes. No "the story is." No "deliberately."

## Show, don't summarize

If the source cites a real PR number, real commit hash, real file:line, real eval score, real date — put it in the output. Vague claims like "the team pushed quality" are marketing; specific claims like "eval-2026-06-08 scored 4.27/5" are engineering.

## Visual composition: when a diagram earns its place

Background before technical, always: every content section needs both *why* (for someone new) and *what* (the specific implementation). A wall of bullet points with one line each is usually too lean — better shapes:

- One prose paragraph (100–150 words) explaining the background, plus 2–3 concrete specifics (a code snippet, a constant, a table row).
- A table with a "what this does" column *and* a "why we do it" column — not just a list of facts.
- A code block or code card showing the actual code, plus prose next to it explaining what problem the code solves.

If a newcomer couldn't follow the section without having read the rest of the doc, it's too lean.

Reach for a **diagram** (Mermaid `flowchart`/`sequenceDiagram` in prose chapters, `lib.js`'s card/section helpers in slides) when the thing being described is a *shape* — a sequence of steps, a branching decision, a data flow through multiple components. Don't reach for one when the content is a flat list of facts (a table is more honest there) or a single number (state it in prose). A diagram that just re-illustrates a sentence adds nothing; a diagram that shows *what a sentence can't* (which component calls which, in what order, with what falls back to what) earns its place. When in doubt: could a competent engineer redraw this diagram on a whiteboard from the surrounding prose alone? If yes, the diagram is decorative. If no, it's load-bearing — keep it.

Reach for a **table** when comparing 3+ things across the same 2+ dimensions (modes, options, failure cases). Reach for an **admonition/callout** for background a newcomer needs but an expert would skip (a definition, a "here's what RAG means" aside) — it should be skippable without losing the main thread.
