#!/bin/sh
# Installe Blood 0.0.27 (version fixée dans package.blood) dans ~/.blood.
# Prérequis : Linux x86-64 ou macOS Apple Silicon, Clang 16+, wasm-ld pour le navigateur.
set -eu
V=0.0.27
if [ "$("$HOME/.blood/bin/blood" --version 2>/dev/null | cut -d' ' -f2)" != "$V" ]; then
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL "https://raw.githubusercontent.com/anomalyco/blood/v$V/tools/install/install.sh" -o "$tmp/install.sh"
  sh "$tmp/install.sh" --version "$V"
fi
"$HOME/.blood/bin/blood" --version
