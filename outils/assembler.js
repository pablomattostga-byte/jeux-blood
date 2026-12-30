// Réunit la page et le moteur WebAssembly dans un seul fichier : build/docteur-bocal.html.
const fs = require("fs"), path = require("path");
const racine = path.resolve(__dirname, "..");
const page = fs.readFileSync(path.join(racine, "web/index.html"), "utf8");
const wasm = fs.readFileSync(path.join(racine, "build/jeu.wasm")).toString("base64");
const repere = /<!-- JEU_WASM[^>]*-->/;
if (!repere.test(page)) throw new Error("repère JEU_WASM introuvable dans web/index.html");
const sortie = path.join(racine, "build/docteur-bocal.html");
fs.writeFileSync(sortie, page.replace(repere, `<script>globalThis.JEU_WASM = "${wasm}";</script>`));
console.log(`ok : ${path.relative(racine, sortie)} (${Math.round(fs.statSync(sortie).size / 1024)} Ko)`);
