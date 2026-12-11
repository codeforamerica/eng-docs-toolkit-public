#!/usr/bin/env bash
# setup-deck-dir.sh — idempotent setup for a project's deck output directory.
#
# Creates the directory, syncs lib.js without clobbering local customizations,
# copies package.json, and runs npm install. Safe to re-run before every deck
# build — the skill calls this instead of freehanding mkdir/cp/npm each time.
#
# Usage: setup-deck-dir.sh [output-dir] [--adopt-local]
#   output-dir defaults to $DECK_OUTPUT_DIR, else docs/engineer_handbook/decks
#   --adopt-local: if lib.js has diverged from the last sync (real customization
#     OR just a formatter touching whitespace), re-baseline the manifest against
#     the CURRENT local file without overwriting it — resumes drift-tracking
#     from here forward. Without this flag, a diverged lib.js is never modified
#     or re-baselined; the only other way to resume tracking is deleting it.
#
# Call with an absolute plugin-relative path via ${CLAUDE_PLUGIN_ROOT} and an
# output dir resolved against ${CLAUDE_PROJECT_DIR} — see SKILL.md.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
PLUGIN_ROOT="$(cd "$SCRIPT_DIR/.." >/dev/null 2>&1 && pwd)"

ADOPT_LOCAL=false
OUT_DIR=""
for arg in "$@"; do
  case "$arg" in
    --adopt-local) ADOPT_LOCAL=true ;;
    *) OUT_DIR="$arg" ;;
  esac
done
OUT_DIR="${OUT_DIR:-${DECK_OUTPUT_DIR:-docs/engineer_handbook/decks}}"

LIB_SRC="$PLUGIN_ROOT/skills/handbook-deck/lib.js"
PKG_SRC="$PLUGIN_ROOT/skills/handbook-deck/examples/package.json"
MANIFEST_NAME=".eng-docs-toolkit.json"

hash_of() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  else
    sha256sum "$1" | awk '{print $1}'
  fi
}

json_field() {
  # json_field <file> <field> — best-effort read, empty string on any failure.
  # $1/$2 are passed as argv, never interpolated into JS source, so a path
  # containing a quote or backslash can't break out of a string literal.
  # $1 is resolved to an absolute path before require(): a bare relative
  # path (no leading ./, ../, or /) makes require() do a node_modules
  # package lookup instead of reading the file — it fails silently and
  # this always returns "" for every caller using a relative path, which
  # includes this script's own documented default output directory.
  node -e '
    const path = require("path");
    try {
      const data = require(path.resolve(process.argv[1]));
      process.stdout.write(String(data[process.argv[2]] || ""));
    } catch (e) {}
  ' "$1" "$2" 2>/dev/null || true
}

PLUGIN_VERSION="$(json_field "$PLUGIN_ROOT/.claude-plugin/plugin.json" version)"
[ -n "$PLUGIN_VERSION" ] || PLUGIN_VERSION="unknown"

mkdir -p "$OUT_DIR"
echo "Deck output directory: $OUT_DIR"

# .gitignore — create once; never overwrite (project may have added entries).
if [ ! -f "$OUT_DIR/.gitignore" ]; then
  cat > "$OUT_DIR/.gitignore" <<'EOF'
*.pptx
*.pdf
*.png
*.jpg
node_modules/
EOF
  echo "  created .gitignore"
fi

# package.json — create once; never overwrite (project may have pinned different versions).
if [ ! -f "$OUT_DIR/package.json" ]; then
  cp "$PKG_SRC" "$OUT_DIR/package.json"
  echo "  created package.json"
fi

# lib.js — sync only when untouched since the last sync. Never clobber local
# customizations; a project can freely edit its copy once it exists.
MANIFEST="$OUT_DIR/$MANIFEST_NAME"
SRC_HASH="$(hash_of "$LIB_SRC")"

# The manifest's `customized` flag distinguishes WHY libHash was recorded:
# false = "this hash is a pristine copy from the plugin" (safe to auto-refresh
# once the file drifts from it, since drifting just means the plugin moved on).
# true = "this hash is an accepted customization" (never auto-refresh even if
# the file is untouched since this exact recording — untouched-since-adoption
# does not mean untouched-since-upstream, and overwriting it is exactly the
# data loss this manifest exists to prevent).
write_manifest() {
  local hash="$1" customized="$2"
  printf '{"pluginVersion":"%s","libHash":"%s","customized":%s}\n' "$PLUGIN_VERSION" "$hash" "$customized" > "$MANIFEST"
}

if [ ! -f "$OUT_DIR/lib.js" ]; then
  cp "$LIB_SRC" "$OUT_DIR/lib.js"
  write_manifest "$SRC_HASH" false
  echo "  copied lib.js (plugin v$PLUGIN_VERSION)"
elif [ "$ADOPT_LOCAL" = true ]; then
  # Re-baseline against the current local file without touching it — resumes
  # drift-tracking whether the divergence was a real customization or just
  # incidental (formatter, line-ending normalization). Recorded as customized
  # so a future run never silently overwrites it just because it's untouched.
  LOCAL_HASH="$(hash_of "$OUT_DIR/lib.js")"
  write_manifest "$LOCAL_HASH" true
  echo "  adopted current lib.js as the new sync baseline (plugin v$PLUGIN_VERSION) — file untouched"
elif [ -f "$MANIFEST" ]; then
  LOCAL_HASH="$(hash_of "$OUT_DIR/lib.js")"
  RECORDED_HASH="$(json_field "$MANIFEST" libHash)"
  IS_CUSTOMIZED="$(json_field "$MANIFEST" customized)"
  if [ "$LOCAL_HASH" != "$RECORDED_HASH" ]; then
    # Hand-edited since the last thing we recorded about it, regardless of
    # whether that prior record was a pristine copy or an adopted baseline.
    echo "  lib.js has been edited since the last sync record. Left untouched. To review:"
    echo "    diff \"$OUT_DIR/lib.js\" \"$LIB_SRC\""
    echo "  re-run with --adopt-local to resume tracking from the current file."
  elif [ "$IS_CUSTOMIZED" = "true" ]; then
    # Matches its recorded baseline exactly, but that baseline is an accepted
    # customization, not a plugin copy — never auto-refresh this.
    if [ "$LOCAL_HASH" != "$SRC_HASH" ]; then
      echo "  lib.js is an accepted customization (adopted via --adopt-local)."
      echo "  plugin has changes upstream — left your copy untouched. To review:"
      echo "    diff \"$OUT_DIR/lib.js\" \"$LIB_SRC\""
    fi
  elif [ "$LOCAL_HASH" != "$SRC_HASH" ]; then
    # Untouched pristine copy, and the plugin has moved on — safe to refresh.
    cp "$LIB_SRC" "$OUT_DIR/lib.js"
    write_manifest "$SRC_HASH" false
    echo "  refreshed lib.js to plugin v$PLUGIN_VERSION (no local changes since last sync)"
  fi
else
  # lib.js exists with no manifest: predates this script, or the manifest was
  # deleted. Don't guess whether it's customized — leave it alone.
  echo "  lib.js exists with no sync manifest — leaving untouched."
  echo "  re-run with --adopt-local to start tracking it (keeps the file as-is),"
  echo "  or rm \"$OUT_DIR/lib.js\" and re-run to take the plugin's current version."
fi

# npm install — first run only; subsequent runs reuse node_modules. Output is
# captured and only shown on failure, so a clean run stays quiet but a broken
# one (bad registry, version conflict) doesn't die with zero explanation.
if [ ! -d "$OUT_DIR/node_modules" ]; then
  echo "  running npm install in $OUT_DIR..."
  if ! NPM_OUTPUT="$(cd "$OUT_DIR" && npm install 2>&1)"; then
    echo "$NPM_OUTPUT" >&2
    echo "  npm install failed — see output above" >&2
    exit 1
  fi
fi

# A committed package-lock.json rots into CVEs without an automated bumper.
# We never edit the project's dependabot.yml (it usually has entries we can't
# safely merge) — print the block to add, like --wire-ci does for workflows.
check_dependabot_coverage() {
  local root rel dep_file
  root="$(git -C "$OUT_DIR" rev-parse --show-toplevel 2>/dev/null)" || return 0
  # Only when the lockfile is actually committed — an ephemeral deck dir
  # (lockfile gitignored) needs no bumper, so don't nag it.
  git -C "$OUT_DIR" ls-files --error-unmatch package-lock.json >/dev/null 2>&1 || return 0
  rel="$(node -e 'const p=require("path");process.stdout.write("/"+p.relative(process.argv[1],p.resolve(process.argv[2])))' "$root" "$OUT_DIR" 2>/dev/null)" || return 0
  [ "$rel" != "/" ] || return 0
  dep_file="$root/.github/dependabot.yml"
  # Match the quoted directory: line, not the bare path — a comment mentioning
  # the path, or a longer sibling dir (…/decks-v2), must not read as "covered".
  if [ -f "$dep_file" ] && grep -qF "directory: \"$rel\"" "$dep_file"; then
    return 0
  fi
  echo "  NOTE: $OUT_DIR commits package-lock.json but has no Dependabot npm coverage;"
  echo "  it won't get security bumps automatically. Add to .github/dependabot.yml:"
  echo ""
  echo "    - package-ecosystem: \"npm\""
  echo "      directory: \"$rel\""
  echo "      schedule:"
  echo "        interval: \"weekly\""
}
check_dependabot_coverage

echo "Deck directory ready: $OUT_DIR"
