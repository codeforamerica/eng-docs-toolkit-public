// lib.js — shared pptxgenjs helpers for the Code for America engineering deck.
//
// Every slide in a deck should be composed from these primitives.
// Never inline styling on a slide — change the helper, not the slide.
//
// See brand.md for the palette, fonts, layout primitives, and the "don'ts."
// See SKILL.md for the workflow and QA loop.

const pptxgen = require("pptxgenjs");

// ============================================================================
// Palette — Code for America brand
// ============================================================================
// Tokens are bare hex strings (no `#`) — pptxgenjs convention.
const C = {
  // Primary — dark blurple
  blurpleDark: "2B1A78",
  blurpleMid: "5650BE",
  blurpleLight: "C2C0E8",

  // Secondary — light blue
  blueA: "A1B4EA",
  blueB: "C9D4F3",
  blueC: "E6EBF9",

  // Accents
  red: "AF121D",
  yellow: "FFB446",
  green: "006152",

  // Neutrals
  sand: "F7EDE8",
  black: "000000",
  white: "FFFFFF",

  // Code card background (intentionally not a brand color — semantically code)
  codeBg: "1A1A2E",
};

// ============================================================================
// Page + typography
// ============================================================================
const PAGE = {
  layout: "LAYOUT_WIDE", // 13.33" x 7.5"
  W: 13.33,
  H: 7.5,
  margin: 0.5,
};

const FONT = {
  heading: "Cambria",
  body: "Calibri",
  mono: "Courier New",
};

// ============================================================================
// Presentation
// ============================================================================

/** Create a new presentation with CfA defaults applied. */
function newPres({ title, author } = {}) {
  const pres = new pptxgen();
  pres.layout = PAGE.layout;
  pres.author = author || "Code for America";
  if (title) pres.title = title;
  return pres;
}

// ============================================================================
// Slide scaffolds
// ============================================================================

/**
 * Content slide scaffold: eyebrow + title + (optional) bottom ref strip.
 * Leaves the body area free for cards, code cards, stats, mermaid, etc.
 *
 * Coordinates used: top 1.4" reserved (eyebrow + title);
 * bottom 0.4" reserved (refStrip). Body lives between.
 */
function contentScaffold(slide, { eyebrow, title, refs, bg } = {}) {
  slide.background = { color: bg || C.white };

  if (eyebrow) {
    slide.addText(eyebrow, {
      x: PAGE.margin,
      y: 0.35,
      w: PAGE.W - 2 * PAGE.margin,
      h: 0.3,
      fontFace: FONT.mono,
      fontSize: 11,
      color: C.green,
      bold: true,
    });
  }

  if (title) {
    slide.addText(title, {
      x: PAGE.margin,
      y: 0.7,
      w: PAGE.W - 2 * PAGE.margin,
      h: 0.7,
      fontFace: FONT.heading,
      fontSize: 28,
      color: C.blurpleDark,
      bold: true,
    });
  }

  if (refs && refs.length) refStrip(slide, refs);

  return slide;
}

/** Full-bleed section-opener slide. Big title, optional subtitle. */
function sectionOpener(slide, { eyebrow, title, subtitle, bg } = {}) {
  slide.background = { color: bg || C.blurpleDark };

  if (eyebrow) {
    slide.addText(eyebrow, {
      x: PAGE.margin,
      y: 1.0,
      w: PAGE.W - 2 * PAGE.margin,
      h: 0.4,
      fontFace: FONT.mono,
      fontSize: 14,
      color: C.yellow,
      bold: true,
    });
  }

  slide.addText(title, {
    x: PAGE.margin,
    y: 1.7,
    w: PAGE.W - 2 * PAGE.margin,
    h: 1.6,
    fontFace: FONT.heading,
    fontSize: 56,
    color: C.white,
    bold: true,
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: PAGE.margin,
      y: 3.5,
      w: PAGE.W - 2 * PAGE.margin,
      h: 1.0,
      fontFace: FONT.body,
      fontSize: 18,
      color: C.blurpleLight,
    });
  }

  return slide;
}

/**
 * Bottom reference strip. Monospace, blurpleMid, one line.
 *
 * Each ref is either a plain string OR an object {text, url}. Objects render
 * as hyperlinks (underlined). Plain strings render as-is.
 *
 * Example:
 *   refStrip(s, [
 *     { text: "PR #29", url: "https://github.com/.../pull/29" },
 *     { text: "tax_calculator.rb:42", url: "https://github.com/.../blob/main/app/lib/efile/tax_calculator.rb#L42" },
 *     "CLIENT_INACCESSIBLE_STATUSES",     // plain, no link known
 *   ]);
 */
function refStrip(slide, items) {
  const runs = [{ text: "refs   ·   ", options: {} }];
  // Build only the runs that actually have content first, so the separator
  // logic below never depends on the original items[] index — an item
  // missing `.text` produces no run and must not still get a trailing dot.
  const itemRuns = [];
  items.forEach((item) => {
    if (typeof item === "string") {
      itemRuns.push({ text: item, options: {} });
    } else if (item && typeof item === "object" && item.text) {
      const opts = {};
      if (item.url) {
        opts.hyperlink = { url: item.url };
        opts.underline = { style: "sng" };
        opts.color = C.blurpleDark; // distinct from plain-ref blurpleMid — underline alone is easy to miss in the QA JPGs
      }
      itemRuns.push({ text: item.text, options: opts });
    }
  });
  itemRuns.forEach((run, i) => {
    runs.push(run);
    if (i < itemRuns.length - 1) {
      runs.push({ text: "   ·   ", options: {} });
    }
  });
  slide.addText(runs, {
    x: PAGE.margin,
    y: PAGE.H - 0.4,
    w: PAGE.W - 2 * PAGE.margin,
    h: 0.25,
    fontFace: FONT.mono,
    fontSize: 9,
    color: C.blurpleMid,
  });
}

// ============================================================================
// Building blocks
// ============================================================================

/**
 * A content card: light fill, optional title, body text. The workhorse.
 * Use for explanation blocks, lists, comparisons, "what to notice" sidebars.
 */
function card(slide, { x, y, w, h, title, body, fill, titleColor }) {
  const cardFill = fill || C.blueB;

  slide.addShape("rect", {
    x,
    y,
    w,
    h,
    fill: { color: cardFill },
    line: { color: cardFill, width: 0 },
    rectRadius: 0.08,
  });

  let cursor = y + 0.15;

  if (title) {
    slide.addText(title, {
      x: x + 0.2,
      y: cursor,
      w: w - 0.4,
      h: 0.35,
      fontFace: FONT.heading,
      fontSize: 14,
      color: titleColor || C.blurpleDark,
      bold: true,
    });
    cursor += 0.4;
  }

  if (body) {
    slide.addText(body, {
      x: x + 0.2,
      y: cursor,
      w: w - 0.4,
      h: h - (cursor - y) - 0.15,
      fontFace: FONT.body,
      fontSize: 11,
      color: C.black,
      valign: "top",
    });
  }
}

/**
 * Dark mono code card — for SQL, Python snippets, JSON, schemas.
 * `eyebrow` renders in yellow at the top; `code` fills the rest.
 */
function codeCard(slide, { x, y, w, h, eyebrow, code }) {
  slide.addShape("rect", {
    x,
    y,
    w,
    h,
    fill: { color: C.codeBg },
    line: { color: C.codeBg, width: 0 },
    rectRadius: 0.05,
  });

  if (eyebrow) {
    slide.addText(eyebrow, {
      x: x + 0.2,
      y: y + 0.1,
      w: w - 0.4,
      h: 0.25,
      fontFace: FONT.mono,
      fontSize: 9,
      color: C.yellow,
      bold: true,
    });
  }

  slide.addText(code, {
    x: x + 0.2,
    y: y + (eyebrow ? 0.4 : 0.15),
    w: w - 0.4,
    h: h - (eyebrow ? 0.55 : 0.3),
    fontFace: FONT.mono,
    fontSize: 11,
    color: C.blueA,
    valign: "top",
  });
}

/**
 * Stat block: big number + small label. Use sparingly — one per "metrics" slide.
 * Compose 4–6 of these in a grid for a dashboard-style overview slide.
 */
function statBlock(slide, { x, y, w, h, value, label, color }) {
  slide.addText(String(value), {
    x,
    y,
    w,
    h: h * 0.6,
    fontFace: FONT.heading,
    fontSize: 44,
    color: color || C.yellow,
    bold: true,
  });

  slide.addText(label, {
    x,
    y: y + h * 0.6,
    w,
    h: h * 0.35,
    fontFace: FONT.body,
    fontSize: 11,
    color: C.blurpleMid,
  });
}

/**
 * Render a react-icon to a PNG buffer via sharp, then add it to the slide.
 * Requires `react-icons` and `sharp` installed in the project.
 *
 *   await iconPng(slide, FiAlertTriangle, { x: 1, y: 1, w: 0.5, h: 0.5, color: C.red });
 */
async function iconPng(slide, ReactIcon, { x, y, w, h, color }) {
  // Render the icon SVG via react-icons' SVG export
  const ReactDOMServer = require("react-dom/server");
  const React = require("react");
  const svg = ReactDOMServer.renderToStaticMarkup(
    React.createElement(ReactIcon, { color: "#" + (color || C.blurpleDark), size: 256 }),
  );
  const sharp = require("sharp");
  const png = await sharp(Buffer.from(svg)).resize(512, 512).png().toBuffer();
  slide.addImage({ data: "data:image/png;base64," + png.toString("base64"), x, y, w, h });
}

// ============================================================================
// Bullet styling — en-dash glyphs (U+2013), per brand.md
// ============================================================================
const BULLET = { code: "2013" };

/**
 * Numbered card — like `card`, but with a colored circle and number at top-left.
 * The visual signature of "step 1, step 2, step 3" sequences and "1: routing,
 * 2: cap, 3: picker, 4: synthesis" mode cards. Circle color defaults to green;
 * pass `circleColor` to tint per category (red for routing failures, etc.).
 */
function numberedCard(slide, { x, y, w, h, n, title, body, fill, circleColor, titleColor }) {
  const cardFill = fill || C.blueB;
  const cs = 0.55; // circle diameter

  slide.addShape("rect", {
    x, y, w, h,
    fill: { color: cardFill },
    line: { color: cardFill, width: 0 },
    rectRadius: 0.08,
  });

  // Numbered circle, top-left
  slide.addShape("ellipse", {
    x: x + 0.25,
    y: y + 0.25,
    w: cs,
    h: cs,
    fill: { color: circleColor || C.green },
    line: { color: circleColor || C.green, width: 0 },
  });
  slide.addText(String(n), {
    x: x + 0.25,
    y: y + 0.25,
    w: cs,
    h: cs,
    fontFace: FONT.heading,
    fontSize: 16,
    color: C.white,
    bold: true,
    align: "center",
    valign: "middle",
  });

  // Title below the circle
  let cursor = y + 0.25 + cs + 0.15;
  if (title) {
    slide.addText(title, {
      x: x + 0.25,
      y: cursor,
      w: w - 0.5,
      h: 0.4,
      fontFace: FONT.heading,
      fontSize: 14,
      color: titleColor || C.blurpleDark,
      bold: true,
    });
    cursor += 0.45;
  }

  if (body) {
    slide.addText(body, {
      x: x + 0.25,
      y: cursor,
      w: w - 0.5,
      h: h - (cursor - y) - 0.2,
      fontFace: FONT.body,
      fontSize: 11,
      color: C.black,
      valign: "top",
    });
  }
}

/**
 * Two- (or N-)column comparison table. Uses pptxgenjs's native addTable so it
 * remains native and editable in PowerPoint (per the "no rasterized charts /
 * tables" brand rule).
 *
 *   table(slide, {
 *     x: 0.5, y: 2.0, w: 6.0, h: 3.0,
 *     headers: ["agentic loop", "pipeline"],
 *     rows: [
 *       ["Claude picks tools", "Python decides"],
 *       ["5–15 calls", "1 synthesis call"],
 *     ],
 *   });
 */
function table(slide, { x, y, w, h, headers, rows, headerColor, rowFill, leadColumnLabel }) {
  const data = [];

  if (headers) {
    data.push(
      headers.map((text, i) => ({
        text,
        options: {
          bold: true,
          color: C.white,
          fontFace: FONT.heading,
          fontSize: 13,
          fill: { color: headerColor || C.blurpleDark },
          valign: "middle",
          align: i === 0 && leadColumnLabel ? "left" : "center",
        },
      })),
    );
  }

  rows.forEach((row, i) => {
    data.push(
      row.map((text, ci) => ({
        text,
        options: {
          color: C.black,
          fontFace: FONT.body,
          fontSize: 11,
          valign: "middle",
          align: ci === 0 && leadColumnLabel ? "left" : "center",
          fill: { color: i % 2 === 0 ? rowFill || C.blueC : C.white },
          bold: ci === 0 && leadColumnLabel,
        },
      })),
    );
  });

  slide.addTable(data, {
    x, y, w, h,
    border: { type: "none", pt: 0 },
    rowH: h / data.length,
  });
}

/**
 * Brand-squares motif — three layered colored squares offset diagonally.
 * The CfA visual signature on section-opener slides. Place in the top-right
 * corner; pass `size` to control scale (default 1.5 inches).
 */
function brandSquares(slide, { x, y, size, colors } = {}) {
  const s = size || 1.5;
  const off = s * 0.22;
  const [c1, c2, c3] = colors || [C.blurpleMid, C.green, C.yellow];

  // Back square (offset up-left)
  slide.addShape("rect", {
    x: x - off, y: y - off, w: s, h: s,
    fill: { color: c1 },
    line: { color: c1, width: 0 },
    rectRadius: 0.12,
  });

  // Middle square (centered)
  slide.addShape("rect", {
    x, y, w: s, h: s,
    fill: { color: c2 },
    line: { color: c2, width: 0 },
    rectRadius: 0.12,
  });

  // Front square (offset down-right)
  slide.addShape("rect", {
    x: x + off, y: y + off, w: s, h: s,
    fill: { color: c3 },
    line: { color: c3, width: 0 },
    rectRadius: 0.12,
  });
}

module.exports = {
  C,
  PAGE,
  FONT,
  BULLET,
  newPres,
  contentScaffold,
  sectionOpener,
  refStrip,
  card,
  numberedCard,
  codeCard,
  statBlock,
  table,
  brandSquares,
  iconPng,
};
