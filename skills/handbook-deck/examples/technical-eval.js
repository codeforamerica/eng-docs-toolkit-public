// technical-eval.js — TECHNICAL MODE deck, focused on calculation-to-PDF.
// Exercises statBlock + table + numberedCard + codeCard in a different
// content domain than starter-batch.js. ~6 slides; chapters 02 + 03.

const {
  newPres,
  contentScaffold,
  sectionOpener,
  card,
  numberedCard,
  codeCard,
  statBlock,
  table,
  brandSquares,
  C,
} = require("./lib");

const pres = newPres({ title: "Calculation to PDF — technical deep dive" });

// ============================================================================
// 1. Section opener
// ============================================================================
{
  const s = pres.addSlide();
  sectionOpener(s, {
    eyebrow: "ch 02 + ch 03 · calculation engine & PDF pipeline",
    title: "From a tax line to a signed PDF",
    subtitle:
      "22 TaxCalculator subclasses compute every line through one tracked method; 36 PdfFiller classes turn that computed data into the exact form the IRS and the filer see.",
  });
  brandSquares(s, { x: 10.8, y: 0.9, size: 1.5 });
}

// ============================================================================
// 2. Current state — statBlock dashboard + calling-convention table
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 02 · current state",
    title: "Where the calculation engine lives right now",
    refs: ["app/lib/efile/tax_calculator.rb", "app/lib/efile/ny/it213.rb", "app/lib/pdf_filler/"],
  });

  const W = 2.95,
    H = 1.7,
    Y = 1.9,
    GAP = 0.2,
    X0 = 0.6;

  const stats = [
    { value: "22", label: "TaxCalculator subclasses", color: C.yellow },
    { value: "1", label: "tracked method: set_line", color: C.yellow },
    { value: "$330", label: "worked NY Empire State Child Credit", color: C.green },
    { value: "36", label: "PdfFiller classes downstream", color: C.blurpleMid },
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

  table(s, {
    x: 0.6,
    y: 3.9,
    w: 12.1,
    h: 2.5,
    leadColumnLabel: true,
    headers: ["convention", "example", "when it's used"],
    rows: [
      ["Inline lambda", "set_line(:LINE_ID, -> { ... })", "formula is short"],
      ["Symbol method", "set_line(:LINE_ID, :method_name)", "formula needs its own method"],
      ["Object + field", "set_line(:IT201_LINE_1, @direct_file_data, :fed_wages)", "pull a value straight off another object, no calculation needed"],
    ],
  });
}

// ============================================================================
// 3. The canonical orchestration method — codeCard + commentary
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 03 · the shared contract",
    title: "Every filler relies on one method",
    refs: ["app/helpers/pdf_helper.rb:46-57"],
  });

  codeCard(s, {
    x: 0.5,
    y: 2.0,
    w: 6.3,
    h: 4.0,
    eyebrow: "ruby · PdfHelper#output_file",
    code:
      "def source_pdf_path\n" +
      "  \"app/lib/pdfs/#{source_pdf_name}.pdf\"\n" +
      "end\n\n" +
      "def output_file\n" +
      "  pdf_tempfile = Tempfile.new(\n" +
      "    [source_pdf_name, \".pdf\"], \"tmp/\")\n" +
      "  PdfForms.new.fill_form(\n" +
      "    source_pdf_path, pdf_tempfile.path,\n" +
      "    hash_for_pdf)\n" +
      "  pdf_tempfile\n" +
      "end",
  });

  card(s, {
    x: 7.1,
    y: 2.0,
    w: 5.7,
    h: 1.9,
    title: "What each filler actually defines",
    body: "source_pdf_name points at a blank, vendored IRS/state PDF. hash_for_pdf is a {field_name => value} map each filler builds from computed data — that's the entire per-form contract.",
  });
  card(s, {
    x: 7.1,
    y: 4.05,
    w: 5.7,
    h: 1.95,
    title: "pdftk does the real work",
    body: "The pdf-forms gem wraps the pdftk CLI to stamp hash_for_pdf's values into the template's AcroForm fields — no custom PDF-writing code anywhere in app/lib/pdf_filler/.",
  });
}

// ============================================================================
// 4. Three representative fillers — numberedCard grid
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 03 · one class per form",
    title: "Same contract, three different data sources",
    refs: ["app/lib/pdf_filler/irs1040_pdf.rb", "app/lib/pdf_filler/az140_pdf.rb", "app/lib/pdf_filler/additional_dependents_pdf.rb"],
  });

  const W = 4.0,
    H = 4.0,
    GAP = 0.25;
  const fillers = [
    {
      n: "1",
      title: "Irs1040Pdf",
      body: "Re-parses the federal return XML directly, pulling values via Nokogiri. Falls back to DB fields only where the XML is truncated or missing.",
      circleColor: C.green,
    },
    {
      n: "2",
      title: "Az140Pdf",
      body: "Same XML-builder pattern against Arizona's state return — but its field names are literal form-line numbers (\"1a\", \"44C\"), because that's how AZ's AcroForm is named.",
      circleColor: C.blurpleMid,
    },
    {
      n: "3",
      title: "AdditionalDependentsPdf",
      body: "An \"overflow page\" filler: takes a start_node kwarg (default 4) and fills only dependents past that index, picking up where the main 1040 left off.",
      circleColor: C.yellow,
    },
  ];

  fillers.forEach((it, i) => {
    numberedCard(s, {
      x: 0.5 + i * (W + GAP),
      y: 2.0,
      w: W,
      h: H,
      ...it,
    });
  });
}

// ============================================================================
// 5. Three callers — who actually invokes generate_filing_pdf
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 03 · who calls the orchestrator",
    title: "generate_filing_pdf runs in three different contexts",
    refs: [
      "app/jobs/state_file/build_submission_pdf_job.rb",
      "app/jobs/state_file/create_submission_pdf_job.rb",
      "Hub::StateFile::EfileSubmissionsController",
    ],
  });

  const W = 4.0,
    H = 3.5,
    GAP = 0.25;
  const callers = [
    {
      n: "1",
      title: "BuildSubmissionPdfJob",
      body: "Generates the PDF, attaches it to data_source.submission_pdf via Active Storage, then broadcasts a :ready status over StateFileSubmissionPdfStatusChannel.",
      circleColor: C.green,
    },
    {
      n: "2",
      title: "CreateSubmissionPdfJob",
      body: "Pre-generates the PDF after first trying generate_verified_address, and reports to Datadog if pdftk fails.",
      circleColor: C.green,
    },
    {
      n: "3",
      title: "Controller actions (on demand)",
      body: "Hub::StateFile::EfileSubmissionsController and StateFile::Questions::SubmissionPdfsController call it synchronously to stream a live preview to a volunteer or filer.",
      circleColor: C.blurpleMid,
    },
  ];

  callers.forEach((it, i) => {
    numberedCard(s, {
      x: 0.5 + i * (W + GAP),
      y: 2.0,
      w: W,
      h: H,
      ...it,
    });
  });
}

// ============================================================================
// 6. What this pipeline does NOT do — honest accounting
// ============================================================================
{
  const s = pres.addSlide();
  contentScaffold(s, {
    eyebrow: "ch 02 + ch 03 · honest accounting",
    title: "Known limitations, not hidden ones",
    refs: ["app/lib/pdf_filler/irs1040_pdf.rb:95-106", "app/lib/pdf_filler/irs1040_pdf.rb:52"],
  });

  const W = 6.05,
    H = 1.85,
    GAP = 0.2;
  const X0 = 0.5,
    Y0 = 1.9;

  const blindSpots = [
    {
      title: "Main form hard-caps at 4 dependents",
      body: "dependent_nodes.first(4) on the 1040 itself, with an explicit TODO noting the form only has 4 dependent rows — the 5th+ always goes to the overflow filler.",
    },
    {
      title: "sensitive_fields_hash_for_pdf is dead code",
      body: "Defined on Irs1040Pdf, never called anywhere else in the codebase — defined but unwired, not something currently exercised in production.",
    },
    {
      title: "Eligibility logic sits outside set_line",
      body: "Efile::DependentEligibility doesn't use TaxFormLine at all — the \"Explain calculations\" dependency graph covers line arithmetic, not why a dependent qualified in the first place.",
    },
    {
      title: "combine_pdf is a separate, simpler pipeline",
      body: "write_to_pdf_document_service.rb stamps annotations onto an already-uploaded document — a distinct use case from AcroForm filling, not used by anything under app/lib/pdf_filler/.",
    },
  ];

  blindSpots.forEach((it, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    card(s, {
      x: X0 + col * (W + GAP),
      y: Y0 + row * (H + GAP),
      w: W,
      h: H,
      title: it.title,
      body: it.body,
      fill: i % 2 === 0 ? C.blueB : C.blueC,
    });
  });
}

pres.writeFile({ fileName: "handbook-technical-eval.pptx" }).then((fname) => {
  console.log(`Wrote ${fname}`);
});
