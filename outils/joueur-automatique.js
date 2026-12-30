// Cherche une façon de finir le niveau en jouant avec les vrais boutons : preuve qu'il est faisable.
const fs = require("fs"), path = require("path");
const octets = fs.readFileSync(path.join(__dirname, "../build/jeu.wasm"));
const e = new WebAssembly.Instance(new WebAssembly.Module(octets)).exports;
e.__wasm_call_ctors?.();
const taille = e.jeu_taille() >>> 0;
const jeu = e.blood_alloc(taille, 16) >>> 0, vue = e.blood_alloc(8192, 16) >>> 0;
const memoire = () => new Uint8Array(e.memory.buffer, jeu, taille);
const CASE = 4096, PAS = 8;
const G = 1, D = 2, S = 4, T = 8;

function lire() {
  e.jeu_vue(jeu, vue, 2048);
  const v = new Int32Array(e.memory.buffer, vue, 27);
  return { phase: v[0], t: v[1], x: v[2], y: v[3], vy: v[5], sol: v[7], coeurs: v[8], abri: v[9], ampoules: v[10], total: v[11], etoiles: v[22],
    boss: v[16], bx: v[17], by: v[18], bt: v[19 + 1], pv: v[21] };
}

// Garde à chaque étape les meilleures parties, note chacune, et recommence.
function chercher(depart, actions, largeur, etapes, note, cle, fini) {
  let faisceau = [{ etat: depart, suite: null }];
  for (let n = 0; n < etapes; n++) {
    const vus = new Map();
    for (const p of faisceau) for (const a of actions) {
      memoire().set(p.etat);
      for (let i = 0; i < PAS; i++) e.jeu_pas(jeu, a);
      const v = lire();
      if (v.phase === 1) continue;
      const q = { etat: memoire().slice(), suite: { a, avant: p.suite }, v, n: note(v) };
      if (fini(v)) return q;
      const k = cle(v), autre = vus.get(k);
      if (!autre || autre.n < q.n) vus.set(k, q);
    }
    faisceau = [...vus.values()].sort((a, b) => b.n - a.n).slice(0, largeur);
    if (!faisceau.length) return null;
  }
  return null;
}
const boutons = (q) => { const r = []; for (let s = q.suite; s; s = s.avant) r.push(s.a); return r.reverse(); };

e.jeu_nouveau(jeu);
const debut = memoire().slice();
const course = chercher(debut, [D, D | S, D | T, D | S | T, 0, G, G | S, S], 160, 1200,
  (v) => v.x + v.coeurs * 3 * CASE, (v) => `${v.x >> 11},${v.y >> 11},${v.vy >> 8},${v.coeurs}`, (v) => v.boss > 0);
if (!course) { console.log("ÉCHEC : l'arène n'est pas atteignable"); process.exit(1); }
console.log(`ok : arène atteinte en ${(course.v.t / 60).toFixed(0)} s, ${course.v.coeurs} cœurs`);

const combat = chercher(course.etat, [0, G, D, G | T, D | T, D | S, G | S, S, T], 160, 900,
  (v) => -v.pv * 1000 + v.coeurs * 1500 - (v.boss === 5 ? Math.abs(Math.abs(v.bx - v.x) - 4 * CASE) / CASE * 20 : 0),
  (v) => `${v.x >> 11},${v.y >> 11},${v.vy >> 8},${v.coeurs},${v.pv},${v.boss}`, (v) => v.phase === 2);
if (!combat) { console.log("ÉCHEC : le boss n'est pas battable"); process.exit(1); }
console.log(`ok : boss vaincu, partie finie en ${(combat.v.t / 60).toFixed(0)} s avec ${combat.v.coeurs} cœurs`);

// Une partie parfaite existe-t-elle ? On va chercher les ampoules une par une, de gauche à droite.
memoire().set(debut);
const objets = () => {
  e.jeu_vue(jeu, vue, 2048);
  const tete = new Int32Array(e.memory.buffer, vue, 27), base = 27 + tete[23] * 6;
  return Array.from({ length: tete[24] }, (_, i) => [...new Int32Array(e.memory.buffer, vue + 4 * (base + i * 4), 4)]);
};
let etat = debut, prises = 0;
const ampoules = objets().map((o, i) => ({ i, genre: o[0], x: o[1], y: o[2] })).filter((o) => o.genre === 1).sort((a, b) => a.x - b.x);
for (const o of ampoules) {
  memoire().set(etat);
  if (objets()[o.i][3]) { prises++; continue; }
  const prise = () => objets()[o.i][3] === 1;
  const robots = () => { const r = new Int32Array(e.memory.buffer, vue + 27 * 4, 72); let c = ""; for (let i = 0; i < 12; i++) if (r[i * 6 + 4] === 1) c += `${i}:${r[i * 6 + 1] >> 12}`; return c; };
  const q = chercher(etat, [D, D | S, D | T, 0, G, G | S, G | T, S], 700, 200,
    (v) => -Math.abs(v.x - o.x) - 2 * Math.abs(v.y - o.y) + v.coeurs * 2 * CASE,
    (v) => `${v.x >> 11},${v.y >> 11},${v.vy >> 8},${robots()}`, prise);
  if (!q) { console.log(`ÉCHEC : ampoule de la colonne ${Math.floor(o.x / CASE)} hors d'atteinte`); process.exitCode = 1; continue; }
  etat = q.etat;
  prises++;
}
console.log(`${prises === ampoules.length ? "ok" : "ÉCHEC"} : ${prises}/${ampoules.length} ampoules atteintes dans une même partie`);

// Rejoue la suite de boutons trouvée depuis le début, et la garde pour le test du navigateur.
const suite = [...boutons(course), ...boutons(combat)];
memoire().set(debut);
for (const a of suite) for (let i = 0; i < PAS; i++) e.jeu_pas(jeu, a);
const ok = lire().phase === 2;
console.log(ok ? `ok : partie rejouée à l'identique (${suite.length} gestes)` : "ÉCHEC : la partie rejouée diffère");
fs.writeFileSync(path.join(__dirname, "../build/partie.json"), JSON.stringify({ pas: PAS, suite }));

if (!ok) process.exitCode = 1;
