#!/bin/sh
# Contrôle complet avant de considérer une tâche terminée.
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.blood/bin:$PATH"
mkdir -p build
blood test
blood check
blood lint
blood build -o build/jeux_blood
blood build jeux_blood.web --target wasm32-unknown-unknown --emit cdylib -o build/jeu.wasm
node outils/joueur-automatique.js
node outils/assembler.js
node outils/test-navigateur.js
