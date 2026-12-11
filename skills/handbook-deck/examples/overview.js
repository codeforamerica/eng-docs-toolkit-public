// overview.js — OVERVIEW MODE deck.
// 1 slide per chapter. For a 3-chapter pilot handbook this is 4 slides total
// (opener + 3); the same takeaways() pattern scales to a full handbook of
// any size — just add one more slide block per chapter.

const {
  newPres,
  contentScaffold,
  sectionOpener,
  card,
  brandSquares,
  C,
} = require("./lib");

const pres = newPres({ title: "vita-min — engineer handbook overview" });

// helper: 4-card 2x2 grid for chapter takeaways
function takeaways(slide, items) {
  const W = 6.05,
    H = 2.0,
    GAP = 0.2;
  const X0 = 0.5,
    Y0 = 1.9;
  items.slice(0, 4).forEach((it, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    card(slide, {
      x: X0 + col * (W + GAP),
      y: Y0 + row * (H + GAP),
      w: W,
      h: H,
      title: it.title,
      body: it.body,
    });
  });
}

// ============================================================================
// Section opener
// ============================================================================
{
  const s = pres.addSlide();
  sectionOpener(s, {
    eyebrow: "engineer handbook · overview",
    title: "vita-min",
    subtitle:
      "VITA/TCE's free tax filing platform. One slide per chapter — the intake model, the calculation engine, and the PDF pipeline in a few minutes.",
  });
  brandSquares(s, { x: 10.8, y: 0.9, size: 1.5 });
}

// ============================================================================
// 01 — The intake and submission model
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 01 · intake and submission model",
    title: "One state machine drives every product",
    refs: ["efile_submission.rb", "efile_submission_state_machine.rb", "intake.rb"],
  });
  takeaways(s, [
    { title: "EfileSubmission: one record per attempt", body: "Tracks one transmission to a filing authority. A polymorphic data_source covers both federal TaxReturn and any of the 6 state intake products." },
    { title: "Intake has two federal families", body: "Intake::GyrIntake (Get Your Refund) and Intake::CtcIntake (legacy Child Tax Credit), both STI subclasses of the same base Intake model." },
    { title: "15-state Statesman machine", body: "new → preparing → bundling → queued → transmitted → accepted/rejected, with guard_transitions gating entry to :bundling." },
    { title: "Resubmission chains, never resets", body: "The :resubmitted callback creates a brand-new EfileSubmission row carrying previous_submission_id — history is additive." },
  ]);
}

// ============================================================================
// 02 — The efile calculation engine
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 02 · efile calculation engine",
    title: "Every value is set_line'd, nothing assigned directly",
    refs: ["tax_calculator.rb", "tax_form_line.rb", "value_access_tracker.rb"],
  });
  takeaways(s, [
    { title: "22 TaxCalculator subclasses", body: "One per state's top-level form (Efile::Ny::It201, Efile::Md::Md502Calculator, etc.), all built on the same set_line mechanism." },
    { title: "Three calling conventions", body: "Inline lambda for short formulas, a symbol naming a private method, or object+field to pull a value straight off another object with no calculation at all." },
    { title: "Dependency graph for free", body: "ValueAccessTracker records which other lines were read while computing each one — a side effect of normal evaluation, never maintained by hand." },
    { title: "Powers a real filer-facing feature", body: "StateFile::Questions::ConfirmationController#explain_calculations renders that graph directly — the \"Explain Calculations\" dev-button on the confirmation page." },
  ]);
}

// ============================================================================
// 03 — The PDF-filling pipeline
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 03 · PDF-filling pipeline",
    title: "36 flat classes, one shared two-method contract",
    refs: ["app/lib/pdf_filler/", "pdf_helper.rb", "efile_submission.rb (generate_filing_pdf)"],
  });
  takeaways(s, [
    { title: "No base class, just a mixin", body: "Irs1040Pdf, Az140Pdf, Ny201Pdf, and 33 others each include PdfHelper and define source_pdf_name + hash_for_pdf — that's the whole contract." },
    { title: "pdftk does the actual stamping", body: "PdfHelper#output_file hands the blank template + the field-value hash to the pdf-forms gem, which wraps the pdftk CLI." },
    { title: "Field naming follows the form, not a convention", body: "Irs1040Pdf uses IRS XML element names; Az140Pdf uses literal form-line numbers (\"1a\", \"44C\") because that's how AZ's AcroForm fields are named." },
    { title: "One orchestrator assembles the final PDF", body: "EfileSubmission#generate_filing_pdf merges the federal filler's output with PdfForms.new.cat for GYR/CTC, or picks a per-state bundle_class for state filings." },
  ]);
}

pres.writeFile({ fileName: "handbook-overview.pptx" }).then((fname) => {
  console.log(`Wrote ${fname}`);
});
