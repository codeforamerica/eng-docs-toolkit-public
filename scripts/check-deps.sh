#!/usr/bin/env bash
# check-deps.sh — verify the host has the deps the deck skill needs.
# Exits 0 if everything's present, 1 otherwise.
#
# Run before first use:
#   ./scripts/check-deps.sh

set -u

missing=0

check() {
  local cmd="$1"
  local install_hint="$2"
  if command -v "$cmd" >/dev/null 2>&1; then
    printf "  \033[32m✓\033[0m %-12s %s\n" "$cmd" "$(command -v "$cmd")"
  else
    printf "  \033[31m✗\033[0m %-12s not found\n" "$cmd"
    printf "    install: %s\n" "$install_hint"
    missing=$((missing + 1))
  fi
}

check_py_pillow() {
  if python3 -c "import PIL" >/dev/null 2>&1; then
    printf "  \033[32m✓\033[0m %-12s (Python Pillow)\n" "PIL"
  else
    printf "  \033[31m✗\033[0m %-12s not found (Python Pillow)\n" "PIL"
    printf "    install: pip3 install Pillow (or: brew install pillow)\n"
    missing=$((missing + 1))
  fi
}

OS="$(uname -s)"
case "$OS" in
  Darwin)
    NODE_HINT="brew install node"
    SOFFICE_HINT="brew install --cask libreoffice"
    PDFTOPPM_HINT="brew install poppler"
    ;;
  Linux)
    NODE_HINT="sudo apt install -y nodejs npm"
    SOFFICE_HINT="sudo apt install -y libreoffice"
    PDFTOPPM_HINT="sudo apt install -y poppler-utils"
    ;;
  *)
    NODE_HINT="see https://nodejs.org"
    SOFFICE_HINT="see https://www.libreoffice.org/download/"
    PDFTOPPM_HINT="see https://poppler.freedesktop.org/"
    ;;
esac

echo "Checking eng-docs-toolkit system dependencies..."
echo

check node "$NODE_HINT"
check npm  "$NODE_HINT"
check soffice "$SOFFICE_HINT"
check pdftoppm "$PDFTOPPM_HINT"
check python3 "see https://www.python.org/downloads/"
check_py_pillow

echo
if [ "$missing" -eq 0 ]; then
  printf "\033[32mAll dependencies present.\033[0m You can build decks.\n"
  exit 0
else
  printf "\033[31m%d dependencies missing.\033[0m Install the ones above and re-run.\n" "$missing"
  exit 1
fi
