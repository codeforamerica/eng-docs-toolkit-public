#!/usr/bin/env bash
# setup-handbook-site.sh — scaffold an mkdocs-material site for a project's
# engineering handbook, branded from skills/handbook-deck/brand.md so the
# site and the deck never end up in two different color schemes.
#
# Usage: setup-handbook-site.sh [handbook-dir] [--deploy] [--wire-ci]
#   handbook-dir defaults to $HANDBOOK_DIR, else docs/engineer_handbook/chapters
#   --deploy: also write a GitHub Pages deploy workflow (opt-in — this makes
#     the site publicly reachable, which is a bigger decision than scaffolding
#     local files, so it's never on by default)
#   --wire-ci: also write the check-handbook-impact.yml PR-comment workflow
#     (opt-in — it changes what happens on every future PR in this repo, and
#     needs pull-requests:write on the default GITHUB_TOKEN, so it's a call
#     for the team to make, not something to assume)
#
# Never overwrites an existing mkdocs.yml, .claude/launch.json, or dependency
# file — those are hand-tuned per project (nav structure, extra plugins,
# other preview servers already configured). If any of them already exist,
# this prints what to do manually instead of guessing how to merge into them.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
PLUGIN_ROOT="$(cd "$SCRIPT_DIR/.." >/dev/null 2>&1 && pwd)"
BRAND_MD="$PLUGIN_ROOT/skills/handbook-deck/brand.md"
PLUGIN_JSON="$PLUGIN_ROOT/.claude-plugin/plugin.json"

# Capture any inherited $HANDBOOK_DIR env var before the arg-parsing loop
# below would otherwise shadow it — precedence is: positional arg > env var
# > default, matching the usage comment at the top of this file.
HANDBOOK_DIR_ENV="${HANDBOOK_DIR:-}"

DEPLOY=false
WIRE_CI=false
HANDBOOK_DIR_ARG=""
for arg in "$@"; do
  case "$arg" in
    --deploy) DEPLOY=true ;;
    --wire-ci) WIRE_CI=true ;;
    *) HANDBOOK_DIR_ARG="$arg" ;;
  esac
done
HANDBOOK_DIR="${HANDBOOK_DIR_ARG:-${HANDBOOK_DIR_ENV:-docs/engineer_handbook/chapters}}"

REPO_ROOT="$(pwd)"

hex_for() {
  # hex_for <token> — pull a hex value out of brand.md's palette tables.
  # e.g. hex_for blurpleDark -> 2B1A78 (no leading #)
  # `|| true` matters: grep exits 1 (not an error) if a token's row doesn't
  # match, and under pipefail that would otherwise kill the whole script
  # right here — the exact bug class already fixed in the other 3 scripts.
  grep -E "\`$1\`" "$BRAND_MD" | grep -oE '#[0-9A-Fa-f]{6}' | head -1 | tr -d '#' || true
}

json_field() {
  # json_field <file> <field> — best-effort read, empty string on any
  # failure. Same implementation as setup-deck-dir.sh's version: $1/$2 go in
  # as argv, never interpolated into JS source, and $1 is resolved to an
  # absolute path before require() — a bare relative path makes require()
  # do a node_modules package lookup instead of reading the file, which
  # fails silently.
  node -e '
    const path = require("path");
    try {
      const data = require(path.resolve(process.argv[1]));
      process.stdout.write(String(data[process.argv[2]] || ""));
    } catch (e) {}
  ' "$1" "$2" 2>/dev/null || true
}

PRIMARY="$(hex_for blurpleDark)"
PRIMARY_LIGHT="$(hex_for blurpleMid)"
ACCENT="$(hex_for blurpleMid)"

PLUGIN_VERSION="$(json_field "$PLUGIN_JSON" version)"
[ -n "$PLUGIN_VERSION" ] || PLUGIN_VERSION="unknown"

if [ -z "$PRIMARY" ] || [ -z "$PRIMARY_LIGHT" ]; then
  echo "setup-handbook-site: couldn't read the brand palette from $BRAND_MD — aborting rather than guessing colors" >&2
  exit 1
fi

# RGB components of the accent color, for a low-opacity rgba() hover fill —
# mkdocs-material's --md-accent-fg-color--transparent has no hex equivalent.
ACCENT_R=$((16#${ACCENT:0:2}))
ACCENT_G=$((16#${ACCENT:2:2}))
ACCENT_B=$((16#${ACCENT:4:2}))

REMOTE_URL="$(git remote get-url origin 2>/dev/null || echo "")"
ORG_REPO="$(echo "$REMOTE_URL" | sed -E 's#^(git@github\.com:|https://github\.com/)##; s#\.git$##')"
if [ -n "$ORG_REPO" ]; then
  REPO_URL="https://github.com/${ORG_REPO}"
else
  REPO_URL=""
  ORG_REPO="your-org/your-repo"
  echo "  couldn't determine org/repo from origin remote — mkdocs.yml's repo_url/repo_name will need manual edits" >&2
fi

echo "Handbook site setup (brand: #${PRIMARY} / #${PRIMARY_LIGHT})"

# Always ensure these exist, regardless of which branches below run — an
# existing mkdocs.yml means the mkdocs.yml branch is skipped entirely, but
# the starter-chapter step still needs HANDBOOK_DIR to be there.
#
# The CSS directory must live INSIDE $HANDBOOK_DIR (mkdocs's docs_dir), not
# under a hardcoded docs/ — mkdocs only copies files from within docs_dir
# into the built site, and the default HANDBOOK_DIR is docs/engineer_handbook/chapters,
# a sibling of docs/stylesheets, not a parent. extra_css: stylesheets/extra.css
# in mkdocs.yml resolves relative to docs_dir, so writing the file to
# docs/stylesheets/ silently drops it from every build — the brand palette
# never loads and the site falls back to mkdocs-material's default indigo.
CSS_DIR="$HANDBOOK_DIR/stylesheets"
mkdir -p "$CSS_DIR" "$HANDBOOK_DIR"

# --- mkdocs.yml ---------------------------------------------------------
if [ -f mkdocs.yml ]; then
  echo "  mkdocs.yml already exists — leaving it untouched."
  echo "  to adopt the CfA palette manually, see the template this script would"
  echo "  have written: ${PLUGIN_ROOT}/scripts/templates/mkdocs.yml"
else
  # HANDBOOK_DIR/REPO_URL contain "/" — use "#" as the sed delimiter, not "/",
  # or the substitution breaks on its own replacement text.
  sed \
    -e "s#__HANDBOOK_DIR__#${HANDBOOK_DIR}#g" \
    -e "s#__REPO_URL__#${REPO_URL}#g" \
    -e "s#__ORG_REPO__#${ORG_REPO}#g" \
    -e "s#__PROJECT_NAME__#$(basename "$REPO_ROOT")#g" \
    "$PLUGIN_ROOT/scripts/templates/mkdocs.yml" > mkdocs.yml
  if [ -z "$REPO_URL" ]; then
    # No git remote to derive repo_url from — a relative edit_uri with no
    # repo_url is invalid per mkdocs's own validation (it warns on every
    # build). Drop both lines rather than ship a config that always warns;
    # the "manual edits" note above already tells the user how to add them.
    sed -i.bak '/^repo_url:/d; /^edit_uri:/d' mkdocs.yml && rm -f mkdocs.yml.bak
  fi
  echo "  created mkdocs.yml"
fi

# --- brand CSS -----------------------------------------------------------
if [ -f "$CSS_DIR/extra.css" ]; then
  echo "  ${CSS_DIR}/extra.css already exists — leaving it untouched."
else
  sed \
    -e "s/__PRIMARY__/${PRIMARY}/g" \
    -e "s/__PRIMARY_LIGHT__/${PRIMARY_LIGHT}/g" \
    -e "s/__ACCENT__/${ACCENT}/g" \
    -e "s/__ACCENT_R__/${ACCENT_R}/g" \
    -e "s/__ACCENT_G__/${ACCENT_G}/g" \
    -e "s/__ACCENT_B__/${ACCENT_B}/g" \
    "$PLUGIN_ROOT/scripts/templates/extra.css" > "$CSS_DIR/extra.css"
  echo "  created ${CSS_DIR}/extra.css (brand colors from brand.md)"
fi

# --- starter chapter -------------------------------------------------------
if [ -z "$(find "$HANDBOOK_DIR" -name '*.md' -print -quit 2>/dev/null)" ]; then
  sed -e "s/__PROJECT_NAME__/$(basename "$REPO_ROOT")/" \
    "$PLUGIN_ROOT/scripts/templates/index.md" > "$HANDBOOK_DIR/index.md"
  echo "  created ${HANDBOOK_DIR}/index.md (placeholder — no chapters exist yet)"
else
  echo "  ${HANDBOOK_DIR} already has content — left untouched."
fi

# --- local preview wiring --------------------------------------------------
if [ -f .claude/launch.json ]; then
  echo "  .claude/launch.json already exists — leaving it untouched."
  echo "  to preview locally, add a configuration that runs: mkdocs serve"
else
  mkdir -p .claude
  cat > .claude/launch.json <<'EOF'
{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "handbook-site",
      "runtimeExecutable": "mkdocs",
      "runtimeArgs": ["serve"],
      "port": 8000
    }
  ]
}
EOF
  echo "  created .claude/launch.json (preview_start name: handbook-site)"
fi

# --- dependencies -----------------------------------------------------------
echo "  dependencies: this script never edits dependency files automatically"
echo "  (too easy to corrupt a hand-tuned pyproject.toml/requirements.txt)."
if [ -f pyproject.toml ]; then
  echo "  add them yourself: uv add mkdocs mkdocs-material pymdown-extensions"
elif [ -f requirements.txt ]; then
  echo "  add to requirements.txt: mkdocs, mkdocs-material, pymdown-extensions"
else
  echo "  no pyproject.toml or requirements.txt found — install however this project manages Python deps: mkdocs mkdocs-material pymdown-extensions"
fi

# --- optional deploy workflow -----------------------------------------------
if [ "$DEPLOY" = true ]; then
  if [ -f .github/workflows/deploy-handbook-site.yml ]; then
    echo "  .github/workflows/deploy-handbook-site.yml already exists — leaving it untouched."
  else
    mkdir -p .github/workflows
    # Substitute the real installed plugin version, not a plain cp — the
    # template's own comment says to pin this, and a bare copy would leave
    # the placeholder unresolved (or, before this fix, a hardcoded @main).
    sed \
      -e "s#__TOOLKIT_REF__#v${PLUGIN_VERSION}#g" \
      "$PLUGIN_ROOT/scripts/templates/deploy-handbook-site.yml" > .github/workflows/deploy-handbook-site.yml
    echo "  created .github/workflows/deploy-handbook-site.yml, pinned to v${PLUGIN_VERSION} — this makes the site"
    echo "  PUBLICLY reachable via GitHub Pages once merged. Enable Pages in the repo's"
    echo "  Settings > Pages, source: GitHub Actions, before this workflow can deploy."
  fi
else
  echo "  skipping GitHub Pages deploy workflow (pass --deploy to add it)"
fi

# --- optional handbook-impact-check CI workflow -----------------------------
if [ "$WIRE_CI" = true ]; then
  if [ -f .github/workflows/check-handbook-impact.yml ]; then
    echo "  .github/workflows/check-handbook-impact.yml already exists — leaving it untouched."
  else
    mkdir -p .github/workflows
    sed \
      -e "s#__TOOLKIT_REF__#v${PLUGIN_VERSION}#g" \
      -e "s#__HANDBOOK_DIR__#${HANDBOOK_DIR}#g" \
      "$PLUGIN_ROOT/scripts/templates/check-handbook-impact.yml" > .github/workflows/check-handbook-impact.yml
    echo "  created .github/workflows/check-handbook-impact.yml, pinned to v${PLUGIN_VERSION} — this comments"
    echo "  on any future PR that touches a file the handbook cites. Needs pull-requests:write"
    echo "  on the default GITHUB_TOKEN; check Settings > Actions > Workflow permissions if it"
    echo "  doesn't post."
  fi
else
  echo "  skipping the check-handbook-impact.yml PR-comment workflow (pass --wire-ci to add it)"
fi

# --- gitignore the build output ---------------------------------------------
# `mkdocs build` writes a site/ directory that should never be committed.
# Unlike the files above, appending to an existing .gitignore is safe (it's
# additive, not a config someone hand-tunes the way mkdocs.yml's nav is), so
# this one always runs rather than skipping when the file already exists.
if [ -f .gitignore ]; then
  if ! grep -qx 'site/' .gitignore; then
    printf '\nsite/\n' >> .gitignore
    echo "  appended site/ to .gitignore"
  fi
else
  printf 'site/\n' > .gitignore
  echo "  created .gitignore (site/)"
fi

echo "Handbook site setup complete. Preview locally with: mkdocs serve"
