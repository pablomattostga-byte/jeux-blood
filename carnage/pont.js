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
export const gene = (x, y, z, r) => { nombres(3).set([x, y, z]); return B.carnage_degager(scene, tampon, r) === 1; }; // un mur est-il là ?
export function bousculer(l, debout) { // ils se bousculent au lieu de se superposer
  const s = nombres(l.length * 3); l.forEach((z, i) => { s[i * 3] = z.x; s[i * 3 + 1] = z.z; s[i * 3 + 2] = +debout(z); });
  B.carnage_bousculer(tampon, l.length); const r = nombres(l.length * 3); l.forEach((z, i) => { z.x = r[i * 3]; z.z = r[i * 3 + 1]; });
}

// ---------- La foule : zombies et colosses. Chacun est recopié chez Blood le temps d'un instant, dans l'ordre de foule.blood ----------
B.carnage_rangs(tampon, 9);
const RANGS = [...new Uint32Array(B.memory.buffer, tampon, 9)], reserver = n => B.blood_alloc(n * 8, 16) >>> 0;
const regles = reserver(RANGS[0]), bete = reserver(RANGS[1]), colosse = reserver(RANGS[2]), elan = reserver(RANGS[3]), course = reserver(RANGS[4]), pilote = reserver(RANGS[5]);
const ranger = (ou, l) => new Float64Array(B.memory.buffer, ou, l.length).set(l), relire = (ou, n) => new Float64Array(B.memory.buffer, ou, n);
export const SIGNAL = { LOIN: 1, SAUTE: 2, BIPE: 4, VU: 8, CRIE: 16, REPERE: 32, PIETINE: 64, LEVE: 2, ECRASE: 4, CALME: 1 }; // ce qu'ils font savoir
export const SUITE = { ECLATE: 1, TIENT: 2, COGNE: 3, AGRIPPE: 4, FAUCHE: 5, POUSSE: 6, MORD: 8 }; // ce qui arrive quand une voiture les touche
const GENRES = ['errant', 'enrage', 'traqueur', 'gonfle', 'hurleur', 'porteur', 'kamikaze'], ETATS = ['marche', 'arme', 'frappe'];
const bits = (l, oui) => l.reduce((m, v, i) => oui(v) ? m | 1 << i : m, 0);
export function regler(R, heure, dt, finie) { // ce qui vaut pour tous le temps d'une image
  ranger(regles, [heure, dt, R.vitesseZombies, R.reaction, R.vitesseEnrage, R.vitesseKamikaze, R.vitessePorteur, R.vitesseTraqueur, R.rayonTraque,
    R.lachePas / 3.6, R.vitesseRenverse / 3.6, R.resisteTraqueur / 3.6, R.masseZombie, +finie, 0, 0]);
}
export function actualiser(l) { // leurs vitesses changent au fil des chocs : le traqueur vise avec les dernières
  const s = lieux(); l.forEach((v, i) => { const u = v.corps.velocity; s.set([u.x, u.y, u.z], DEBUT + i * VOITURE + 3); });
  relire(regles, RANGS[0]).set([bits(l, v => v.morte), bits(l, v => v.absente)], 14);
}
const ecrireBete = (z, voitures, furieux, taille, carrure) => ranger(bete, [z.x, z.y, z.z, z.cap, z.chezX, z.chezZ, z.large, z.phase, z.pousse, z.repos, z.course, z.bip ?? 0,
  GENRES.indexOf(z.genre), +!!furieux, +!!z.vu, z.cible ? voitures.indexOf(z.cible) : -1, taille, carrure, 0, 0]);
export function vivre(z, i, tour, voitures, furieux, taille, carrure, libre) { // rend ses signaux, sa distance à ma voiture, et les voitures qu'il touche
  ecrireBete(z, voitures, furieux, taille, carrure);
  const [moi] = voitures, p = moi.corps.position, u = moi.corps.velocity, signal = B.carnage_vivre(scene, t, regles, bete, p.x, p.y, p.z, u.x, u.y, u.z, +!moi.morte, +libre, i, +tour), s = relire(bete, RANGS[1]);
  z.x = s[0]; z.y = s[1]; z.z = s[2]; z.cap = s[3]; z.chezX = s[4]; z.chezZ = s[5]; z.phase = s[7]; z.pousse = s[8]; z.repos = s[9]; z.course = s[10]; z.bip = s[11]; z.vu = !!s[14]; z.cible = s[15] < 0 ? null : voitures[s[15]];
  return [signal, s[18], s[19]];
}
export function rencontrer(z, v, h, voitures, furieux, libre) { // rend ce qui arrive, et ce que la voiture y perd ; h : la sortie rendue par toucher
  ecrireBete(z, voitures, furieux, 1, 1); ranger(tampon, [h.fond, h.x, h.y, h.z]); relire(elan, RANGS[3]).fill(0);
  const p = v.corps.position, u = v.corps.velocity, suite = B.carnage_rencontrer(regles, bete, tampon, p.x, p.y, p.z, u.x, u.y, u.z, v.corps.mass, +(v === voitures[0]), +!voitures[0].morte, +libre, elan), s = relire(bete, 3);
  z.x = s[0]; z.z = s[2];
  return [suite & 7, !!(suite & SUITE.MORD), relire(elan, RANGS[3])];
}
export function marcher(c, moi, finie, armer, dt) { // un colosse ; rend ses signaux
  ranger(colosse, [c.x, c.y, c.z, c.cap, c.bras, c.pas ?? 0, ETATS.indexOf(c.etat), c.t, c.repos]);
  const p = moi.corps.position, signal = B.carnage_marcher(t, colosse, p.x, p.y, p.z, +!moi.morte, +finie, armer, dt), s = relire(colosse, RANGS[2]);
  c.x = s[0]; c.y = s[1]; c.z = s[2]; c.cap = s[3]; c.bras = s[4]; c.pas = s[5]; c.etat = ETATS[s[6]]; c.t = s[7]; c.repos = s[8];
  return signal;
}

// ---------- Les adversaires, dans l'ordre de pilotes.blood ----------
const CARACTERES = ['chef', 'pilote', 'belier', 'crampon', 'bouchon', 'kamikaze', 'zinzin', 'froussard'];
export function encadrer(c, caracteres, moi) { // la course en ce moment, et ma voiture
  const p = moi.corps.position, u = moi.corps.velocity;
  ranger(course, [c.heure, c.dt, c.croisiere, c.agressivite, c.dureteAgressivite, c.dureteAllure, c.groupe, c.suiveurs, c.restants, c.duree, +!!c.meutier, +!!c.ville, ...CARACTERES.flatMap(k => [caracteres[k].portee, caracteres[k].hargne, caracteres[k].calme]),
    p.x, p.y, p.z, u.x, u.y, u.z, moi.allure, moi.etape, moi.voie, moi.loin, moi.piste ? moi.piste.rang : -1, moi.rang, moi.sensPiste, 0, 0]);
}
export function conduire(v, fuyard, attaquants, derriere, pistes) { // rend ses signaux ; son volant et ses pédales sont dans v.cmd
  const p = v.corps.position, a = v.avant, d = v.droite; relire(course, RANGS[4]).set([attaquants, derriere], RANGS[4] - 2);
  ranger(pilote, [p.x, p.y, p.z, a.x, a.y, a.z, d.x, d.y, d.z, v.haut.y, v.allure, v.vie, v.auSol, v.corps.id, CARACTERES.indexOf(v.type.caractere), v.type.allure, +!!v.rival, +fuyard, v.voie,
    v.etape, v.sensRoute, v.piste ? v.piste.rang : -1, v.rang, v.sensPiste, v.guet, +v.attaque, v.humeur, v.rancune, v.recule, v.bloquee, 0, 0, 0]);
  const signal = B.carnage_conduire(t, course, pilote), s = relire(pilote, RANGS[5]);
  v.etape = s[19]; v.sensRoute = s[20]; v.piste = s[21] < 0 ? null : pistes[s[21]]; v.rang = s[22]; v.sensPiste = s[23]; v.guet = s[24]; v.attaque = !!s[25]; v.humeur = s[26]; v.rancune = s[27]; v.recule = s[28]; v.bloquee = s[29];
  v.cmd.volant = s[30]; v.cmd.gaz = s[31]; v.cmd.frein = s[32];
  return signal;
}

// ---------- La conduite, dans l'ordre de conduite.blood ----------
const reglages = reserver(RANGS[6]), auto = reserver(RANGS[7]), instant = reserver(RANGS[8]);
export const GESTE = { SAUTE: 1, LANCE: 2, VARIE: 4, FINIE: 8, RATE: 16, PALIER: 32, ETINCELLE: 64, TURBO: 128, FLAMME: 256, GLISSE: 512 }; // ce que fait ma voiture
export const CONSTAT = { ABIME: 1, CHOC: 2, ECRASE: 4, RECOIT: 8, FIGURES: 16, VOL: 32, TOMBE: 64, TOIT: 128, REDRESSER: 256, PERDUE: 512 }; // ce qui vient de lui arriver
export const ajuster = (R, pesanteur, dt) => ranger(reglages, [R.vitesseMax, R.acceleration, R.vivacite, R.braquage, R.braquageVite, R.freinage, R.adherence, R.arriere, R.derapage, R.roulis, R.raideur, R.amorti, R.angleDerapage, R.elan,
  R.stabiliteAir, R.controleAir, R.saut, R.dureeFigure, R.boostAir, R.redresse, R.rattrape, R.charge, R.dureeTurbo, R.turbo, R.sortie, R.controle, R.courbe, R.amorce, R.glissade, R.fragilite, R.tempsToit, pesanteur, dt]);
const ETAT = 46, ROUES = ETAT + 27; // où commencent, dans `Auto`, ce qui change d'un pas à l'autre, puis les roues
function ecrireAuto(v, mienne) {
  const { position: p, quaternion: q, velocity: u, angularVelocity: w } = v.corps, { avant: a, haut: h, droite: d, avantDV: g, cmd: c, profil: k } = v;
  ranger(auto, [p.x, p.y, p.z, q.x, q.y, q.z, q.w, u.x, u.y, u.z, w.x, w.y, w.z, a.x, a.y, a.z, h.x, h.y, h.z, d.x, d.y, d.z, g.x, g.y, g.z, v.corps.mass, +mienne, +!!v.morte, c.volant, c.gaz, c.frein, c.main, c.saut, c.haut,
    k.masse, k.vitesse, k.acceleration, k.direction, k.frein, k.adherence, k.roulis, k.controle, k.courbe, k.angle, k.charge, k.turbo,
    v.volant, v.allure, v.glisse, v.perte, v.auSol, v.tempsAir, v.tempsSol, v.tempsDos, +!!v.surToit, v.touche, v.tenu, v.demande, +v.saute, v.travers, v.charge, v.palier, v.turbo, v.sortie, v.sens, v.cap, v.lance, v.figure, v.reste, ...v.faites]);
}
function relireAuto(v, s) {
  const { velocity: u, angularVelocity: w } = v.corps;
  u.set(s[7], s[8], s[9]); w.set(s[10], s[11], s[12]); v.avantDV.set(s[22], s[23], s[24]);
  let i = ETAT; v.volant = s[i++]; v.allure = s[i++]; v.glisse = s[i++]; v.perte = s[i++]; v.auSol = s[i++]; v.tempsAir = s[i++]; v.tempsSol = s[i++]; v.tempsDos = s[i++]; v.surToit = s[i++]; v.touche = s[i++]; v.tenu = s[i++]; v.demande = s[i++]; v.saute = !!s[i++];
  v.travers = s[i++]; v.charge = s[i++]; v.palier = s[i++]; v.turbo = s[i++]; v.sortie = s[i++]; v.sens = s[i++]; v.cap = s[i++]; v.lance = s[i++]; v.figure = s[i++]; v.reste = s[i++]; for (let k = 0; k < 4; k++) v.faites[k] = s[i++];
}
export function piloter(v, mienne) { // avant chaque pas de physique ; rend ce que fait ma voiture
  ecrireAuto(v, mienne);
  const signal = B.carnage_piloter(t, reglages, auto), s = relire(auto, RANGS[7]);
  relireAuto(v, s); v.avant.set(s[13], s[14], s[15]); v.haut.set(s[16], s[17], s[18]); v.droite.set(s[19], s[20], s[21]);
  let i = ROUES; const braquage = s[i++], moteur = s[i++], freins = [s[i++], s[i++]], prises = [s[i++], s[i++]], roulis = s[i++], raideur = s[i++], amorti = s[i++]; v.gagne = s[i++]; v.varie = s[i];
  v.vehicule.wheelInfos.forEach((r, k) => {
    const arriere = +(k > 1);
    r.steering = arriere ? 0 : braquage; r.engineForce = moteur; r.brake = freins[arriere]; r.frictionSlip = prises[arriere]; r.rollInfluence = roulis;
    r.suspensionStiffness = raideur; r.dampingCompression = amorti; r.dampingRelaxation = amorti * 1.2;
  });
  return signal;
}
export function constater(v, mienne, heure, dernierHeurt, heurt, repondre) { // après chaque pas ; `repondre` reçoit les signaux et [force, dégâts, réception, vol, vol sans le saut]
  const touchent = v.vehicule.wheelInfos.filter(r => r.raycastResult.body), n = touchent[0]?.raycastResult.hitNormalWorld ?? { x: 0, y: 0, z: 0 };
  for (let etape = 0; etape < 4;) {
    ecrireAuto(v, mienne);
    ranger(instant, [etape, heure, touchent.length, n.x, n.y, n.z, dernierHeurt, +!!heurt, v.cogne, v.heurte, v.ecrasee, v.remise.t, v.mur, 0, 0, 0, 0, 0]);
    const signal = B.carnage_constater(reglages, auto, instant), s = relire(instant, RANGS[8]); etape = s[0];
    relireAuto(v, relire(auto, RANGS[7]));
    if (signal) repondre(v, signal, s[13], s[14], s[15], s[16], s[17]);
  }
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
