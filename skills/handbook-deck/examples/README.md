# Examples

Four reference scripts for the deck skill. Each was produced by running the skill against a real handbook (a 3-chapter pilot handbook for [`vita-min`](https://github.com/codeforamerica/vita-min), VITA/TCE's free tax filing platform — MIT-licensed, chosen so these examples can live in a public repo) and rendered against the current `lib.js`. Fork them as starting points; the file:line references are specific to that project, but the slide *shapes* are generic.

| File | Mode | Slides | What it demonstrates |
|---|---|---|---|
| [`starter-batch.js`](starter-batch.js) | sampler | 4 | The minimal starter — section opener, 3-card row, code card + commentary, stat dashboard. Fork this when you're building a deck from scratch in a new project. |
| [`overview.js`](overview.js) | overview | 4 | One slide per chapter (3 chapters + opener). Each slide uses a 2×2 `card` grid of takeaways. Stakeholder/intro deck shape — the same pattern scales to a full handbook of any size. |
| [`technical-eval.js`](technical-eval.js) | technical | 6 | Two-chapter deep dive (the calculation engine + the PDF-filling pipeline). Exercises `statBlock` dashboards, `table` + `statBlock` on the same slide, `numberedCard` rows, `codeCard` + commentary pairs. |
| [`custom-debug.js`](custom-debug.js) | custom | 6 | Cross-chapter workflow story ("Debugging a wrong number on a filer's PDF" pulls from chs 01, 02, 03). Multiple `table`s + a 6-card 3×2 `numberedCard` workflow with color progression. |

## How to use one

```bash
# 1. From the consuming project, set up the deck directory
mkdir -p docs/engineer_handbook/decks
cd docs/engineer_handbook/decks

# 2. Copy lib.js from the plugin
cp ../../../.claude/plugins/eng-docs-toolkit/skills/handbook-deck/lib.js .

# 3. Copy one of these examples and rename
cp ../../../.claude/plugins/eng-docs-toolkit/skills/handbook-deck/examples/overview.js .

# 4. Install once (use NODE_EXTRA_CA_CERTS if your machine has corp certs)
cp ../../../.claude/plugins/eng-docs-toolkit/skills/handbook-deck/examples/package.json .
npm install
# or with corp certs:
NODE_EXTRA_CA_CERTS=$(brew --prefix)/etc/ca-certificates/cert.pem npm install

# 5. Edit the example to match your handbook content, then build
node overview.js
soffice --headless --convert-to pdf handbook-overview.pptx
pdftoppm -jpeg -r 100 handbook-overview.pdf ov
# build a contact sheet via Python/Pillow; view it; iterate
```

## Why these specific examples

These four scripts were used to **rigorously test the deck skill** against four real user scenarios:

- Can a user drop in with zero existing decks and get a working first slide batch? (starter-batch)
- Can the toolkit render a stakeholder-friendly skim of a handbook, one slide per chapter? (overview)
- Can it produce a focused engineer-onboarding deck for two related chapters with code, stats, and tables on the same slide? (technical-eval)
- Can it tell a cross-chapter workflow story where the source material doesn't map 1:1 to the handbook structure? (custom-debug)

In all four cases the answer was yes, with zero overflow, zero layout collisions, and zero rendering errors across 20 slides (4 + 4 + 6 + 6). Reuse them with confidence as templates; the helper composition in each is the part that matters.

## Notes on adaptation

- **Content is specific.** Every example cites real `app/lib/efile/tax_calculator.rb`-style refs from the source project. Replace these with refs from your own codebase.
- **Layout is generic.** The grid math (4-card 2×2, 3×2 workflow, statBlock dashboards) ports directly. The helpers don't care what handbook they're rendering.
- **Brand is overridable.** All four use the CfA palette via `C` from `lib.js`. To rebrand: fork the skill, edit `brand.md` + the `C` palette in `lib.js`, and these examples render in your brand without further edits.
