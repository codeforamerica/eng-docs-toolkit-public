#!/usr/bin/env bash
# inventory-codebase.sh — cheap, deterministic pre-pass for handbook-generation.
#
# Lists top-level source directories with file counts and a language/
# framework signal, so the chapter-structure-inference step starts from real
# numbers instead of re-deriving "what's in this repo" via expensive
# exploration on every invocation. Judgment (which directories form a
# logical chapter) stays with the agent; this script only gathers facts.
#
# Usage: inventory-codebase.sh [repo-root]
#   repo-root defaults to the current directory.
#
# Output: markdown to stdout.

set -euo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

echo "# Codebase inventory"
echo

echo "## Project markers"
for f in README.md package.json pyproject.toml go.mod Cargo.toml Gemfile requirements.txt docker-compose.yml; do
  [ -f "$f" ] && echo "- \`$f\`"
done
echo

echo "## Existing docs"
for d in docs/adr docs/engineer_handbook "docs/engineer_handbook/chapters"; do
  if [ -d "$d" ]; then
    count="$(find "$d" -name '*.md' 2>/dev/null | wc -l | tr -d ' ')"
    echo "- \`$d/\` — $count markdown file(s)"
  fi
done
[ -f CLAUDE.md ] && echo "- \`CLAUDE.md\` present"
echo

echo "## Top-level source directories"
echo
printf '| Directory | Files | Language signal |\n|---|---|---|\n'
# Excludes common non-source directories outright rather than trying to be
# clever about it — node_modules/.git/build output add noise, not signal.
EXCLUDE_RE='^(\.git|node_modules|\.venv|venv|dist|build|site|__pycache__|\.pytest_cache|coverage|vendor)$'
for dir in */; do
  d="${dir%/}"
  [[ "$d" =~ $EXCLUDE_RE ]] && continue
  [ -d "$d" ] || continue

  # grep -v exits 1 (not an error) when a directory's every file happens to
  # sit inside an excluded subdirectory (e.g. only node_modules/ present) —
  # under pipefail that would otherwise kill the script here, silently,
  # before later directories get checked. wc/tr still produce the correct
  # "0" regardless; `|| true` just stops that from being treated as failure.
  file_count="$(find "$d" -type f 2>/dev/null | grep -vE '/(\.git|node_modules|\.venv|dist|build|__pycache__)/' | wc -l | tr -d ' ' || true)"
  [ "$file_count" -eq 0 ] && continue

  # Rough language signal: most common source extension in the directory.
  lang="$(find "$d" -type f \( -name '*.py' -o -name '*.js' -o -name '*.ts' -o -name '*.tsx' -o -name '*.jsx' -o -name '*.go' -o -name '*.rb' -o -name '*.tf' -o -name '*.sh' -o -name '*.yml' -o -name '*.yaml' -o -name '*.md' \) 2>/dev/null \
    | sed -E 's/.*\.([a-z]+)$/\1/' | sort | uniq -c | sort -rn | head -1 | awk '{print $2}')"
  [ -z "$lang" ] && lang="mixed/unknown"

  printf '| `%s/` | %s | %s |\n' "$d" "$file_count" "$lang"
done
echo

echo "## Notes"
echo "- This is a directory-level signal only. Read entry points and existing docs before proposing chapter structure — don't infer subsystem boundaries from file counts alone."
