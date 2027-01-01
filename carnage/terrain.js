// Le terrain est calculé en Blood (dossier blood/, compilé dans noyau.js) ; ici, seulement de quoi lui parler.
// Chaque circuit y a sa place, bâtie une fois puis gardée.
import NOYAU from './noyau.js';

const B = (await WebAssembly.instantiate(Uint8Array.from(atob(NOYAU), c => c.charCodeAt(0)))).instance.exports;
B.__wasm_call_ctors?.();
export const RIEN = 0xFFFFFFFF; // « aucun », en Blood
const PLACE = 26000, tampon = B.blood_alloc(PLACE * 8, 16) >>> 0;
const nombres = n => new Float64Array(B.memory.buffer, tampon, n); // à relire à chaque fois : la mémoire peut déménager
const donner = points => { const l = points.flat(); nombres(l.length).set(l); return [tampon, l.length]; };
const points = n => Array.from({ length: n }, (_, i) => ({ x: nombres(PLACE)[i * 2], z: nombres(PLACE)[i * 2 + 1] }));
const terrains = [];
let t = 0; // l'adresse du terrain en service

export function choisir(k) {
  if (!(k in terrains)) { const taille = B.carnage_taille(); terrains[k] = B.blood_alloc(taille, 16) >>> 0; new Uint8Array(B.memory.buffer, terrains[k], taille).fill(0); }
  t = terrains[k];
}
// Bâtir, dans cet ordre : la route, les pistes, le relief, les passerelles
export const tracer = par => { B.carnage_tracer(t, ...donner(par)); return points(B.carnage_lire_route(t, tampon, PLACE)); };
const lirePiste = k => points(B.carnage_lire_piste(t, k, tampon, PLACE));
export const rue = (k, debout, g, a, b) => { B.carnage_rue(t, +debout, g, a, b); return lirePiste(k); };
export const chemin = (k, par) => { B.carnage_chemin(t, ...donner(par)); return lirePiste(k); };
export const pisteSous = (k, l, rampe) => { B.carnage_piste_sous(t, l.de, l.a, l.cote, rampe); return lirePiste(k); };
export function relever(graine, relief, n) { // rend les hauteurs, rangée par rangée
  B.carnage_relever(t, graine, relief); B.carnage_lire_niveaux(t, tampon, PLACE);
  return Array.from({ length: n + 1 }, (_, i) => [...nombres(PLACE).subarray(i * (n + 1), (i + 1) * (n + 1))]);
}
export function dresser(l, rampe) { // une passerelle : son départ et ses points, avec leur hauteur
  const n = B.carnage_dresser(t, l.de, l.a, l.cote, rampe, l.trou ?? 0, l.elan ?? 0.7, tampon, PLACE), s = nombres(3 + n * 3);
  return { x: s[0], z: s[1], cap: s[2], points: Array.from({ length: n }, (_, i) => ({ x: s[3 + i * 3], z: s[4 + i * 3], y: s[5 + i * 3] })) };
}
export function dalles() { // toutes celles des passerelles déjà dressées
  B.carnage_quadriller(t);
  const n = B.carnage_lire_dalles(t, tampon, PLACE), s = nombres(n * 7);
  return Array.from({ length: n }, (_, i) => { const [x, y, z, cap, long, pente, rang] = s.subarray(i * 7); return { x, y, z, cap, long, pente, rang }; });
}
export const rampes = l => { B.carnage_sans_rampes(t); for (const o of l) B.carnage_rampe(t, o.x, o.z, o.cap, o.type.rampe, o.y, o.pente); };
// Interroger
export const hauteur = (x, z) => B.carnage_hauteur(t, x, z);
export const sol = (x, z, alt = -Infinity) => B.carnage_sol(t, x, z, alt);
export const surRoute = (x, z) => B.carnage_sur_route(t, x, z);
export const surPiste = (x, z, seule = RIEN) => B.carnage_sur_piste(t, x, z, seule) >>> 0; // RIEN au-delà de 45 m
export const sable = (x, z) => B.carnage_sable(x, z) === 1;
export const dalleEn = (x, z, y, dessous) => B.carnage_tablier(t, x, z, y, +dessous) >>> 0;
export const hautDalle = (k, x, z) => B.carnage_haut_dalle(t, k, x, z);
export const coince = (x, z, y) => B.carnage_coince(t, x, z, y) === 1;
