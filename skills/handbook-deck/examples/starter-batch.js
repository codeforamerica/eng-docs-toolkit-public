// starter-batch.js — minimal template for a deck batch.
//
// Copy this into your project's docs/engineer_handbook/decks/ directory,
// rename to batch1.js (or chXX.js), and start filling in slides.
//
//   cd docs/engineer_handbook/decks
//   npm i pptxgenjs sharp react-icons react react-dom
//   node batch1.js
//   soffice --headless --convert-to pdf batch1.pptx
//   pdftoppm -jpeg -r 100 batch1.pdf out
//   # then VIEW the JPGs — every one — and fix before declaring done.

const {
  newPres,
  contentScaffold,
  sectionOpener,
  card,
  codeCard,
  statBlock,
  C,
} = require("./lib");

const pres = newPres({ title: "Starter deck" });

// -----------------------------------------------------------------------------
// 1. Section opener — full-bleed, dark blurple
// -----------------------------------------------------------------------------
sectionOpener(pres.addSlide(), {
  eyebrow: "batch 1 of 3",
  title: "Foundations",
  subtitle: "What this system is, why it's shaped this way, and how to get it running locally.",
});

// -----------------------------------------------------------------------------
// 2. Content slide with three cards in a row
// -----------------------------------------------------------------------------
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 01 · what's different",
    title: "Three things that make the submission model non-trivial",
    refs: [
      "efile_submission.rb:31 (polymorphic data_source)",
      "efile_submission_state_machine.rb:43 (guard_transition)",
      "efile_submission_state_machine.rb:126 (:resubmitted)",
    ],
  });

  // 3-column card grid
  const W = 4.0,
    H = 4.2,
    Y = 2.0;
  const X0 = 0.5,
    GAP = 0.4;

  card(s, {
    x: X0 + 0 * (W + GAP),
    y: Y,
    w: W,
    h: H,
    title: "One polymorphic association, two product lines",
    body: "belongs_to :data_source, polymorphic: true covers both a federal TaxReturn and any state StateFile*Intake. The same EfileSubmission model and state machine drive GYR/CTC and all 6 state products.",
  });

  card(s, {
    x: X0 + 1 * (W + GAP),
    y: Y,
    w: W,
    h: H,
    title: "Guards gate the move into :bundling",
    body: "A global ENV kill switch, plus a per-state currently-stopped list resolved through STATES_INFO. Both run before a submission can leave :preparing.",
    fill: C.blueB,
  });

  card(s, {
    x: X0 + 2 * (W + GAP),
    y: Y,
    w: W,
    h: H,
    title: "Resubmission creates a new row, not a reset",
    body: "The :resubmitted callback creates a fresh EfileSubmission carrying previous_submission_id — the history of attempts is a chain of rows, never mutated in place.",
  });
}

// -----------------------------------------------------------------------------
// 3. Content slide with a code card
// -----------------------------------------------------------------------------
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 01 · guards",
    title: "The global kill switch",
    refs: ["efile_submission_state_machine.rb:43-45"],
  });

  codeCard(s, {
    x: 0.7,
    y: 2.0,
    w: 6.5,
    h: 3.5,
    eyebrow: "ruby · guard_transition",
    code:
      "guard_transition(to: :bundling) do |_submission|\n" +
      "  ENV['HOLD_OFF_NEW_EFILE_SUBMISSIONS']\n" +
      "    .blank?\n" +
      "end",
  });

  card(s, {
    x: 7.6,
    y: 2.0,
    w: 5.0,
    h: 3.5,
    title: "One env var, every submission",
    body:
      "Blocks the transition into :bundling for the entire platform. A second guard right below it does the same thing scoped to a comma-separated list of state codes — the ENV-configured per-state kill switch used during a single state's outage.",
  });
}

// -----------------------------------------------------------------------------
// 4. Stats overview slide
// -----------------------------------------------------------------------------
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "current state",
    title: "Current numbers",
    refs: ["app/lib/pdf_filler/", "app/lib/efile/", "app/state_machines/efile_submission_state_machine.rb"],
  });

  const W = 2.6,
    H = 1.8,
    Y = 2.0;
  const X0 = 0.7,
    GAP = 0.3;

  const stats = [
    { value: "36", label: "PdfFiller classes", color: C.yellow },
    { value: "22", label: "TaxCalculator subclasses", color: C.yellow },
    { value: "15", label: "submission state machine states", color: C.green },
    { value: "6", label: "state products (AZ/ID/MD/NC/NJ/NY)", color: C.green },
  ];

  stats.forEach((stat, i) => {
    statBlock(s, {
      x: X0 + i * (W + GAP),
      y: Y,
      w: W,
      h: H,
      ...stat,
    });
  });
}

pres.writeFile({ fileName: "starter-deck.pptx" }).then((fname) => {
  console.log(`Wrote ${fname}`);
});
