// Le pont vers les règles écrites en Blood (dossier blood/, compilé dans noyau.js) : aucune règle ici, seulement de quoi leur parler.
import NOYAU from './noyau.js';

export const MODULE = await WebAssembly.compile(Uint8Array.from(atob(NOYAU), c => c.charCodeAt(0))); // physique.js en fait un autre exemplaire, pour lui seul
const B = (await WebAssembly.instantiate(MODULE)).exports;
B.__wasm_call_ctors?.();
export const RIEN = 0xFFFFFFFF; // « aucun », en Blood
const PLACE = 26000, tampon = B.blood_alloc(PLACE * 8, 16) >>> 0;
const nombres = n => new Float64Array(B.memory.buffer, tampon, n); // à relire à chaque fois : la mémoire peut déménager
const donner = points => { const l = points.flat(); nombres(l.length).set(l); return [tampon, l.length]; };
const points = n => Array.from({ length: n }, (_, i) => ({ x: nombres(PLACE)[i * 2], z: nombres(PLACE)[i * 2 + 1] }));
// ---------- Le terrain : chaque circuit a sa place, bâtie une fois puis gardée ----------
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

// ---------- Les petits chocs : voitures, blocs, zombies, morceaux ----------
B.carnage_tailles(tampon, 4);
const [SCENE, VOITURE, BLOC, MORCEAU] = [...new Uint32Array(B.memory.buffer, tampon, 4)].map((n, i) => i ? n / 8 : n); // en octets, puis en nombres
const scene = B.blood_alloc(SCENE, 16) >>> 0; new Uint8Array(B.memory.buffer, scene, SCENE).fill(0);
const DEBUT = 1, PLACES = 24, MAX_BLOCS = 2048; // comme dans solides.blood
const lieux = () => new Float64Array(B.memory.buffer, scene, SCENE / 8), comptes = () => new Uint32Array(B.memory.buffer, scene, 2);
export function placerVoitures(l) { // où elles sont en ce moment
  const s = lieux(); comptes()[0] = l.length;
  l.forEach((v, i) => {
    let k = DEBUT + i * VOITURE;
    for (const a of [v.lieu, v.corps.velocity, v.avant, v.haut, v.droite]) { s[k++] = a.x; s[k++] = a.y; s[k++] = a.z; }
    for (const c of v.caisses) for (const n of c) s[k++] = n;
  });
}
export function placerBloc(o) { // cassé, il ne gêne plus personne
  if (!(o.bloc >= 0)) return;
  const c = o.corps.position; lieux().set([c.x, c.z, Math.cos(o.cap), Math.sin(o.cap), o.casse ? -1e9 : o.bl, o.be, o.y + o.cy + o.bh, +!o.type.masse], DEBUT + PLACES * VOITURE + o.bloc * BLOC);
}
export function placerBlocs(objets) {
  const l = objets.filter(o => o.corps && !o.type.rampe).slice(0, MAX_BLOCS);
  comptes()[1] = l.length; l.forEach((o, i) => { o.bloc = i; placerBloc(o); });
}
export function toucher(i, x, y, z, r, debout) { // la sortie la plus courte, ou null
  if (!B.carnage_toucher(scene, i, x, y, z, r, +debout, tampon)) return null;
  const s = nombres(4); return { fond: s[0], x: s[1], y: s[2], z: s[3] };
}
export const contacts = (x, y, z, haut, r) => B.carnage_contacts(scene, x, y, z, haut, r); // les voitures qu'il touche, une par bit
export function ecarter(z, r) { const s = nombres(3); s[0] = z.x; s[1] = z.y; s[2] = z.z; B.carnage_ecarter(scene, tampon, r); z.x = nombres(3)[0]; z.z = nombres(3)[2]; }
export const gene = (x, y, z, r) => { nombres(3).set([x, y, z]); return B.carnage_degager(scene, tampon, r) === 1; }; // un mur est-il là ?
export function bousculer(l, debout) { // ils se bousculent au lieu de se superposer
  const s = nombres(l.length * 3); l.forEach((z, i) => { s[i * 3] = z.x; s[i * 3 + 1] = z.z; s[i * 3 + 2] = +debout(z); });
  B.carnage_bousculer(tampon, l.length); const r = nombres(l.length * 3); l.forEach((z, i) => { z.x = r[i * 3]; z.z = r[i * 3 + 1]; });
}
// Un morceau garde son état dans m.s, rangé comme dans solides.blood ; m.p et m.q le suivent, pour le dessin
const AGE = 16, BRUIT = 23;
export function morceau({ p, v, q, axe, tour, r, plat, couche, de = -1, ...reste }) {
  const c = couche ?? { x: 0, y: 0, z: 0, w: 1 };
  return { ...reste, p, q, age: 0, s: Float64Array.of(p.x, p.y, p.z, v.x, v.y, v.z, q.x, q.y, q.z, q.w, axe.x, axe.y, axe.z, tour, r, plat, 0, c.x, c.y, c.z, c.w, +!!couche, de, 0) };
}
export function bouger(l, pesanteur, dt, bruit) {
  for (let d = 0; d < l.length; d += 1000) { // par paquets : le tampon n'est pas infini
    const lot = l.slice(d, d + 1000); let s = nombres(PLACE); lot.forEach((m, i) => s.set(m.s, i * MORCEAU));
    B.carnage_bouger(scene, t, tampon, lot.length, pesanteur, dt, Math.random() * 2 ** 32 >>> 0); s = nombres(PLACE);
    lot.forEach((m, i) => { m.s.set(s.subarray(i * MORCEAU, (i + 1) * MORCEAU)); m.p.fromArray(m.s, 0); m.q.fromArray(m.s, 6); m.age = m.s[AGE]; if (m.s[BRUIT]) bruit(m.s[BRUIT]); });
  }
}
