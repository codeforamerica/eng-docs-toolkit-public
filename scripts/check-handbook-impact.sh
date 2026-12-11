#!/usr/bin/env bash
# check-handbook-impact.sh — deterministic, no-LLM check for whether a set of
# changed files is referenced anywhere in the maintained handbook.
#
# This stays cheap because handbook-maintenance's Output conventions require
# absolute GitHub blob URLs for any reference outside docs_dir (../.. relative
# links break on the built mkdocs site — see skills/handbook-maintenance/SKILL.md).
# That means "which chapters reference this file" is a grep over those URLs,
# not something needing model judgment.
#
# Usage:
#   git diff --name-only main...HEAD | scripts/check-handbook-impact.sh [handbook-dir]
#
# handbook-dir defaults to $HANDBOOK_DIR, else docs/engineer_handbook/chapters.
# Changed file paths are read one-per-line from stdin, relative to repo root.
#
# Output: markdown to stdout listing each changed file that's referenced,
# which chapter(s) reference it, and the exact URL(s). Empty output (no
# stdout at all) means no overlap — the caller should skip commenting.
#
# Avoids bash 4+ features (associative arrays, etc.) — macOS ships bash 3.2,
# and this script should run the same locally as in CI.

set -euo pipefail

HANDBOOK_DIR="${1:-${HANDBOOK_DIR:-docs/engineer_handbook/chapters}}"

if [ ! -d "$HANDBOOK_DIR" ]; then
  echo "check-handbook-impact: no handbook directory at $HANDBOOK_DIR, nothing to check" >&2
  exit 0
fi

REMOTE_URL="$(git remote get-url origin 2>/dev/null || echo "")"
# Normalize git@github.com:org/repo.git and https://github.com/org/repo.git to org/repo
ORG_REPO="$(echo "$REMOTE_URL" | sed -E 's#^(git@github\.com:|https://github\.com/)##; s#\.git$##')"

if [ -z "$ORG_REPO" ]; then
  echo "check-handbook-impact: couldn't determine org/repo from origin remote ($REMOTE_URL), nothing to check" >&2
  exit 0
fi

CHANGED_FILES="$(cat)"
if [ -z "$CHANGED_FILES" ]; then
  exit 0
fi

URL_PATTERN="https://github\.com/${ORG_REPO}/(blob|tree)/[^/]+/([^)#[:space:]]+)"

# Flat "path<TAB>chapter (url)" index, one line per reference found anywhere
# in the handbook. A plain file instead of an associative array so this runs
# the same under bash 3.2 (macOS default) and bash 5 (CI runners).
INDEX="$(mktemp)"
trap 'rm -f "$INDEX"' EXIT

while IFS= read -r -d '' chapter_file; do
  chapter_name="$(basename "$chapter_file")"
  # grep exits 1 (not an error, just "no matches") for any chapter that cites
  # no absolute URLs at all — under `pipefail` that would kill the whole
  # script right here via set -e, silently, before later chapters ever get
  # checked. `|| true` on the full pipeline is required, not decorative.
  grep -ohE "$URL_PATTERN" "$chapter_file" 2>/dev/null | while IFS= read -r url; do
    ref_path="$(echo "$url" | sed -E "s#https://github\.com/${ORG_REPO}/(blob|tree)/[^/]+/##")"
    [ -z "$ref_path" ] && continue
    # path<TAB>chapter only — a file can be cited many times (once per line
    # anchor) within the same chapter; the reviewer needs "which chapter to
    # check," not a repeat per citation. Dedup via `sort -u` below relies on
    # dropping the URL here so repeat citations collapse to one line.
    printf '%s\t%s\n' "$ref_path" "$chapter_name" >> "$INDEX"
  done || true
done < <(find "$HANDBOOK_DIR" -name '*.md' -print0)

FOUND_ANY=false
REPORT=""

while IFS= read -r changed_file; do
  [ -z "$changed_file" ] && continue
  matches="$(awk -F'\t' -v f="$changed_file" '$1 == f {print $2}' "$INDEX" 2>/dev/null | sort -u || true)"
  if [ -n "$matches" ]; then
    FOUND_ANY=true
    chapter_list="$(echo "$matches" | paste -sd ',' - | sed 's/,/, /g')"
    REPORT="${REPORT}"$'\n'"- \`${changed_file}\` — referenced in: ${chapter_list}"
  fi
done <<< "$CHANGED_FILES"

if [ "$FOUND_ANY" = true ]; then
  echo "This PR changes files the engineering handbook references directly:"
  echo "$REPORT"
  echo ""
  echo "Consider running \`/audit-handbook\` (or asking Claude Code to check the chapters above) before or after merging, so the handbook doesn't drift from what changed here."
fi
