# Brand kit — Code for America

The single source of truth for visual identity in handbook decks. Every helper in `lib.js` reads from these values. Don't hardcode hex codes anywhere else.

To rebrand for a different org: fork this skill, edit this file, and update `lib.js` to import from your new palette. Layout and rules can stay.

## Palette

### Primary — dark blurple

| Token | Hex | Use |
|---|---|---|
| `blurpleDark` | `#2B1A78` | Section openers, big titles, primary brand color |
| `blurpleMid` | `#5650BE` | Eyebrow text, secondary accents, ref-strip text |
| `blurpleLight` | `#C2C0E8` | Subtle backgrounds, separators |

### Secondary — light blue

| Token | Hex | Use |
|---|---|---|
| `blueA` | `#A1B4EA` | Code-card body text on dark backgrounds |
| `blueB` | `#C9D4F3` | Card fills, subtle highlights |
| `blueC` | `#E6EBF9` | Default card background — the workhorse |

### Accents

| Token | Hex | Use |
|---|---|---|
| `red` | `#AF121D` | Warnings, "do not" callouts, errors. Use sparingly. |
| `yellow` | `#FFB446` | Stat numbers, highlights, attention. The bright accent. |
| `green` | `#006152` | Eyebrows, "good path" indicators, monospace ref text |

### Neutrals

| Token | Hex | Use |
|---|---|---|
| `sand` | `#F7EDE8` | Soft section backgrounds (warm alternative to white) |
| `black` | `#000000` | Body text on light backgrounds |
| `white` | `#FFFFFF` | Default slide background |

## Typography

| Role | Font | Notes |
|---|---|---|
| Headings | **Cambria** | Serif. Sets the "engineering handbook" tone — avoids generic tech-deck feel. |
| Body | **Calibri** | Sans-serif. Readable at 11–14pt. |
| Mono | **Courier New** | For file paths, code, reference strips, eyebrows. |

All three are safe across Windows / macOS / LibreOffice — they render the same in `soffice --convert-to pdf` as they do in PowerPoint. Don't substitute "fancier" alternatives (Inter, JetBrains Mono, etc.) — they fall back to ugly defaults when the deck is opened on a machine without them installed.

## Layout

- **Slide size**: `LAYOUT_WIDE` (13.33" × 7.5", 16:9)
- **Default margin**: 0.5" on all sides
- **Eyebrow position**: top-left, ~0.35" from top
- **Title position**: directly below eyebrow, ~0.7" from top
- **Reference strip position**: bottom, ~0.4" from bottom edge, full-width
- **Card corner radius**: `rectRadius: 0.08`
- **Code card corner radius**: `rectRadius: 0.05` (slightly tighter; reads more "code")

## The "don'ts"

Each of these was learned from a real deck that looked broken before the fix.

- **No color bars or accent stripes along edges.** They date the deck immediately and add visual noise.
- **No underlines on titles.** Use weight or color contrast instead.
- **No drop shadows that span shapes.** If you must use a shadow, build a **fresh shadow object per shape** — sharing one across shapes produces inconsistent rendering in LibreOffice.
- **No rasterized charts.** Use `slide.addChart(...)` with native pptx chart types. Rasterized charts pixelate when projected.
- **No emojis in titles or body text.** Use Pictogrammers icons or react-icons rasterized to PNG via `sharp`. Emojis render inconsistently across PowerPoint versions.
- **No fonts beyond the three above.** Substitution destroys layout.
- **No marketing voice.** No "leverage," "empower," "unlock the power of." Engineering decks state what the system does in plain language.
- **No bullets when prose is shorter.** A short paragraph beats three bullet fragments. Use bullets only when there's a genuine parallel list.
- **No more than ~80 words per content slide.** Density over decoration, but readability over density.
- **No "Source: …" footnotes.** Use the bottom reference strip (`refStrip`).

## En-dash bullets

When bullets are warranted, use the en-dash glyph as the marker:

```javascript
slide.addText(items, {
  bullet: { code: "2013" },  // en-dash U+2013
  // ...
});
```

This is small but it's the visual difference between "stock PowerPoint template" and "designed deck."

## Shadow recipe

When you do need a soft shadow on a card (use sparingly):

```javascript
const cardShadow = () => ({
  type: "outer",
  blur: 8,
  offset: 2,
  angle: 90,
  color: "B8C0D0",
  opacity: 0.4,
});

// IMPORTANT: call the function for each shape — do not share one object.
slide.addShape("rect", { /* ... */, shadow: cardShadow() });
```

Sharing a single shadow object across shapes causes inconsistent rendering in some viewers.
