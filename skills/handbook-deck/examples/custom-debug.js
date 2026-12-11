// custom-debug.js — CUSTOM MODE deck.
// User-chosen topic: "Debugging a wrong number on a filer's PDF."
// Cuts across chapters 01 (submission lifecycle), 02 (calculation engine),
// and 03 (PDF filling) — the source material doesn't map 1:1 to a single
// chapter, which is the point of custom mode.

const {
  newPres,
  contentScaffold,
  sectionOpener,
  card,
  numberedCard,
  codeCard,
  table,
  brandSquares,
  C,
} = require("./lib");

const pres = newPres({ title: "Debugging a wrong number on a filer's PDF" });

// ============================================================================
// 1. Section opener
// ============================================================================
{
  const s = pres.addSlide();
  sectionOpener(s, {
    eyebrow: "custom topic · debugging",
    title: "Debugging a wrong number on a PDF",
    subtitle:
      "A filer reports a number on their 1040 that looks wrong. The bug could be in three different places — each has a different fix, and the \"Explain calculations\" page is how you tell them apart.",
  });
  brandSquares(s, { x: 10.8, y: 0.9, size: 1.5 });
}

// ============================================================================
// 2. Four places the wrong number could come from — numberedCard grid
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "the framework",
    title: "Four failure modes, four different fixes",
    refs: [
      "app/lib/efile/tax_form_line.rb",
      "app/lib/pdf_filler/",
      "Chapters 02 · 03",
    ],
  });

  const W = 6.0,
    H = 2.0,
    GAP = 0.25;
  const modes = [
    {
      n: "1",
      title: "Wrong eligibility input",
      body:
        "symptom · a dependent's credit eligibility itself is wrong\nlook at · Efile::DependentEligibility rules for that credit\nfix · eligibility logic doesn't use set_line — check the rule hash directly",
      color: C.red,
    },
    {
      n: "2",
      title: "Wrong calculation",
      body:
        "symptom · \"Explain calculations\" shows the wrong value for a line\nlook at · that line's set_line source + the input lines it read\nfix · bug is in the calculator subclass's formula",
      color: C.yellow,
    },
    {
      n: "3",
      title: "Right value, wrong PDF field",
      body:
        "symptom · \"Explain calculations\" is right, the printed PDF is wrong\nlook at · the filler's hash_for_pdf field-name mapping\nfix · AcroForm field name doesn't match the template",
      color: C.blurpleMid,
    },
    {
      n: "4",
      title: "Overflow / boundary truncation",
      body:
        "symptom · a value is simply missing past the 4th dependent\nlook at · dependent_nodes.first(4) and the AdditionalDependentsPdf start_node\nfix · known form-row limit, not a bug — confirm the overflow page was included",
      color: C.green,
    },
  ];

  modes.forEach((m, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    numberedCard(s, {
      x: 0.5 + col * (W + GAP),
      y: 2.0 + row * (H + GAP),
      w: W,
      h: H,
      n: m.n,
      title: m.title,
      body: m.body,
      circleColor: m.color,
    });
  });
}

// ============================================================================
// 3. Three places to look localize the failure
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "the diagnostic columns",
    title: "Three places to look localize the failure",
    refs: [
      "StateFile::Questions::ConfirmationController#explain_calculations",
      "PdfHelper#output_file",
    ],
  });

  table(s, {
    x: 0.5,
    y: 2.0,
    w: 12.3,
    h: 3.3,
    leadColumnLabel: true,
    headers: ["where to look", "what it tells you", "narrows it to"],
    rows: [
      ["\"Explain calculations\" page", "the computed line value, its formula, and every input line it read", "eligibility/calculation bug vs. everything downstream"],
      ["hash_for_pdf for that filler", "the exact value and field name handed to pdftk for this form", "calculation bug vs. field-mapping bug"],
      ["the filled PDF itself", "what actually printed on the page", "field-mapping/template bug vs. a real form-row limit"],
    ],
  });
}

// ============================================================================
// 4. Reproduce the exact field mapping
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "reproduce",
    title: "Reconstruct exactly what was handed to pdftk",
    refs: [
      "hash_for_pdf is a plain {field_name => value} map",
      "no DB write, no pipeline rerun needed",
    ],
  });

  codeCard(s, {
    x: 0.5,
    y: 2.0,
    w: 6.5,
    h: 3.8,
    eyebrow: "ruby console · reproduce the field map",
    code:
      "submission = EfileSubmission.find(id)\n" +
      "filler = PdfFiller::Irs1040Pdf.new(submission)\n\n" +
      "# the exact {field_name => value} map that\n" +
      "# PdfHelper#output_file hands to pdftk:\n" +
      "filler.hash_for_pdf['TaxableIncomeAmt15']\n" +
      "filler.hash_for_pdf['AdditionalChildTaxCreditAmt28']",
  });

  card(s, {
    x: 7.3,
    y: 2.0,
    w: 5.5,
    h: 3.8,
    title: "Why this matters",
    body:
      "Because every filler's whole job is source_pdf_name + hash_for_pdf, you can instantiate the filler directly and inspect the field map without regenerating the full submission PDF. If the value here is already wrong, the bug is upstream in the efile calculation — not in this class.",
  });
}

// ============================================================================
// 5. End-to-end triage workflow
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "the workflow",
    title: "From a filer-reported number to a localized fix",
    refs: [
      "Chapter 02 · the calculation engine",
      "Chapter 03 · the PDF-filling pipeline",
    ],
  });

  const W = 4.0,
    H = 1.8,
    GAP = 0.25;
  const steps = [
    {
      n: "1",
      title: "Open \"Explain calculations\"",
      body: "StateFile::Questions::ConfirmationController#explain_calculations for this submission's intake.",
      circleColor: C.green,
    },
    {
      n: "2",
      title: "Check the reported line's value",
      body: "Does it match what the filer sees on the PDF? If not, the PDF-mapping layer isn't the problem yet.",
      circleColor: C.green,
    },
    {
      n: "3",
      title: "Walk its inputs",
      body: "Follow TaxFormLine#inputs back through the lines it read — ValueAccessTracker already recorded the chain.",
      circleColor: C.green,
    },
    {
      n: "4",
      title: "If the line is correct, check hash_for_pdf",
      body: "Instantiate the relevant PdfFiller for this submission and read the field's value directly (see previous slide).",
      circleColor: C.yellow,
    },
    {
      n: "5",
      title: "Compare against the AcroForm field name",
      body: "A right value under the wrong key means the filler's hash_for_pdf has a typo'd or stale field name.",
      circleColor: C.yellow,
    },
    {
      n: "6",
      title: "Rule out the 4-dependent boundary",
      body: "If the missing value is for the 5th+ dependent, confirm AdditionalDependentsPdf was included in pdf_documents.",
      circleColor: C.blurpleMid,
    },
  ];

  steps.forEach((it, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    numberedCard(s, {
      x: 0.5 + col * (W + GAP),
      y: 2.0 + row * (H + GAP),
      w: W,
      h: H,
      ...it,
    });
  });
}

// ============================================================================
// 6. Known limitations to rule out first, and pitfalls
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "known limitations + pitfalls",
    title: "Rule these out before assuming it's a new bug",
    refs: [
      "app/lib/pdf_filler/irs1040_pdf.rb:95-106",
      "app/lib/pdf_filler/irs1040_pdf.rb:52",
    ],
  });

  table(s, {
    x: 0.5,
    y: 2.0,
    w: 12.3,
    h: 2.3,
    leadColumnLabel: true,
    headers: ["symptom", "it's probably", "not a bug because"],
    rows: [
      ["A dependent past the 4th is missing a value on the main 1040", "the 4-dependent form-row limit", "dependent_nodes.first(4) is by explicit design — the overflow page is meant to carry the rest"],
      ["sensitive_fields_hash_for_pdf isn't affecting anything", "dead code", "it's defined on Irs1040Pdf but never called anywhere else in the codebase"],
      ["A credit eligibility flag looks miscalculated", "not a set_line bug", "Efile::DependentEligibility doesn't use TaxFormLine — \"Explain calculations\" won't show its internal reasoning"],
    ],
  });

  card(s, {
    x: 0.5,
    y: 4.6,
    w: 12.3,
    h: 1.9,
    title: "Pitfalls — don't",
    body:
      "Assume a missing value past the 4th dependent is a bug before checking AdditionalDependentsPdf was included. · Look for an eligibility bug inside \"Explain calculations\" — it only covers set_line arithmetic, not DependentEligibility's rule hashes. · Edit @lines directly to \"fix\" a value — every line must go through set_line or the dependency graph silently goes stale.",
    fill: C.sand,
  });
}

pres.writeFile({ fileName: "handbook-custom-debug.pptx" }).then((fname) => {
  console.log(`Wrote ${fname}`);
});
