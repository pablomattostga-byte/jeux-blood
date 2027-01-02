#!/bin/sh
# Compile les règles de Carnage écrites en Blood (carnage/blood/) et les range dans carnage/noyau.js, que la page charge.
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.blood/bin:$PATH"
mkdir -p build
blood test
blood check
blood lint
blood build jeux_blood.carnage --target wasm32-unknown-unknown --emit cdylib -o build/carnage.wasm
printf '// Écrit par outils/noyau-carnage.sh à partir de carnage/blood/ : ne pas modifier à la main.\nexport default "%s";\n' "$(base64 -w0 build/carnage.wasm)" > carnage/noyau.js
node outils/rangs.js >> carnage/noyau.js # où chaque champ est rangé, pour que la page lise l'état sur place
echo "ok : carnage/noyau.js ($(wc -c < carnage/noyau.js) octets)"
