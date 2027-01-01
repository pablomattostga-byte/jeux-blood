// Les règles du jeu : circuit, physique, conduite, adversaires, zombies, dégâts, score, progression.
// Rien ici ne touche à l'écran, aux sons ni aux boutons : ce fichier tourne aussi sans navigateur.
// De three, on ne prend que le calcul : vecteurs, rotations, courbes, teintes.
import { Vector3, Quaternion, Euler, Matrix4, Color, CatmullRomCurve3, CubicBezierCurve3, MathUtils } from 'three';
import * as C from 'cannon-es';
import { REGLAGES } from './reglages.js';
import { SURNOMS, affuter, designer, prime, reussis, tousFaits, cleDefi, additionner } from './carriere.js';
import { CHEFS, PEINTURES, PORTES, SAUT, VEHICULES, CARACTERES, RIVAUX, TYPES, POUVOIRS, SPECIAUX, BUTIN, ZOMBIES, CIRCUITS, ATELIER, NIVEAUX, DURETE, CHEF_DES } from './monde.js';

const borne = (x, a, b) => Math.min(b, Math.max(a, x));
const vers = (vitesse, dt) => 1 - Math.exp(-vitesse * dt); // rapprochement indépendant de la cadence
const hasard = a => (Math.random() * 2 - 1) * a, hasardEntre = (a, e) => (a() * 2 - 1) * e; // e : l'écart de part et d'autre

// ---------- Ce que les règles annoncent : dessin.js, sons.js et interface.js s'y branchent ; sinon, silence ----------
const dehors = {};
const brancher = ecoutes => Object.assign(dehors, ecoutes);
const relais = nom => (...a) => dehors[nom]?.(...a);
const note = relais('note'), bouffee = relais('bouffee'), bruitDeChoc = relais('bruitDeChoc'), bruitMou = relais('bruitMou'), bruitSec = relais('bruitSec');
const jeter = relais('jeter'), onde = relais('onde'), regarder = relais('regarder'); // éclats, cri du hurleur, direction de la caméra
const vetir = relais('vetir'), bosseler = relais('bosseler'), calciner = relais('calciner'), refaire = relais('refaire'), arracher = relais('arracher'), couper = relais('couper'), filmer = relais('filmer'); // les tôles d'une voiture ; un crash à retenir pour la fin
const paysage = relais('paysage'), montrer = relais('montrer'), garnir = relais('garnir'); // un circuit, un objet, le nombre d'objets de chaque sorte
const annoncer = relais('annoncer'), decompter = relais('decompter'), relire = relais('relire'); // un mot à l'écran, l'état des boutons

const memoire = { // ce qui reste sur le téléphone
  lire(cle) { try { return localStorage.getItem(cle); } catch { return null; } },
  ecrire(cle, valeur) { try { localStorage.setItem(cle, valeur); } catch {} },
};

// ---------- Réglages : R contient les valeurs en cours ----------
const lignes = Object.values(REGLAGES).flatMap(g => Object.entries(g));
const origine = Object.fromEntries(lignes.map(([nom, l]) => [nom, l[0]]));
const base = JSON.stringify(origine);
const R = { ...origine };
try { // les essais du joueur survivent, sauf ceux dont la valeur d'origine a changé depuis
  const garde = JSON.parse(memoire.lire('carnage')), avant = JSON.parse(garde.base);
  for (const nom in R) if (nom in garde.valeurs && avant[nom] === origine[nom]) R[nom] = garde.valeurs[nom];
} catch {}

const palier = () => Math.min(progres.circuit, CHEFS - 1) + 2 * progres.niveau; // l'arène est aussi dure que le dernier circuit
const D = {}; // ce que le palier multiplie, relevé au départ de chaque partie
const combien = (nom, des) => palier() < des || carte.arene ? 0 : Math.ceil(R[nom] * Math.min(1.25, 0.5 + 0.25 * (palier() - des))); // ils arrivent peu à peu
const pouvoirs = {}; // ceux en cours : secondes restantes
const pesanteur = () => R.gravite * (pouvoirs.lune ? 0.4 : 1);
const etat = { lenteur: 0, secousse: 0, chocs: 0, brume: 0 }; // secondes de ralenti, tremblement, chocs reçus, secondes de nuage vert

// ---------- Monde ----------
const PAS = 1 / 120, CASE = 5, N = 160, DEMI = CASE * N / 2, BORD = DEMI - 55;
const monde = new C.World();
monde.collisionMatrix = new C.ObjectCollisionMatrix(); monde.collisionMatrixPrevious = new C.ObjectCollisionMatrix(); // celles d'origine se vident case par case : un tiers du temps de calcul
monde.broadphase.collisionPairs = function (w, un, deux) { // d'origine, tout est comparé à tout ; ici, seulement ce qui bouge
  const utiles = w.bodies.filter(b => b.pres || !b.dalle && b.sleepState !== C.Body.SLEEPING); // et rien de ce qui dort loin des voitures
  for (const a of utiles) {
    if (a.type !== C.Body.DYNAMIC || a.sleepState === C.Body.SLEEPING) continue;
    for (const b of utiles) {
      if (b === a || (b.index > a.index && b.type === C.Body.DYNAMIC && b.sleepState !== C.Body.SLEEPING)) continue; // paire déjà vue
      const [x, y] = a.index > b.index ? [a, b] : [b, a];
      if (this.needBroadphaseCollision(x, y)) this.intersectionTest(x, y, un, deux);
    }
  }
};
let proches = null; // ce que les roues peuvent toucher : le sol et les objets près d'une voiture, revus à chaque image
monde.broadphase.aabbQuery = function (w, zone, trouves = []) {
  for (const b of proches ?? w.bodies) {
    if (b.aabbNeedsUpdate) b.updateAABB();
    if (b.aabb.overlaps(zone)) trouves.push(b);
  }
  return trouves;
};
function trier() {
  proches = monde.bodies.filter(b => b.mass === 0 && b.shapes[0] instanceof C.Heightfield || voitures.some(v => Math.abs(v.corps.position.x - b.position.x) < 28 && Math.abs(v.corps.position.z - b.position.z) < 28));
  for (const b of monde.bodies) b.pres = false;
  for (const b of proches) b.pres = true;
}
monde.allowSleep = true; // les objets dorment tant qu'on n'y touche pas
monde.defaultContactMaterial.friction = 0.2;
monde.frictionGravity = new C.Vec3();
monde.defaultContactMaterial.restitution = 0.15;

function hasardFixe(graine) { // suite toujours identique pour une même graine
  return () => { graine = graine + 0x6D2B79F5 | 0; let t = Math.imul(graine ^ graine >>> 15, 1 | graine); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
let carte = CIRCUITS[0]; // le circuit chargé
const route = []; // se remplit au chargement du circuit
function tracer() { // un point tous les 2,5 m
  const c = new CatmullRomCurve3(carte.route.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal');
  c.arcLengthDivisions = 1000;
  route.length = 0; route.push(...c.getSpacedPoints(Math.round(c.getLength() / 2.5)).slice(0, -1));
}
const surRoute = i => route[((i % route.length) + route.length) % route.length];
const capRoute = i => { const a = surRoute(i - 1), b = surRoute(i + 1); return Math.atan2(-(b.z - a.z), b.x - a.x); };
const saut = (d, m) => d > m ? 1 + Math.floor((Math.sqrt(d) - Math.sqrt(m)) / 2.6) : 1; // d et m au carré. À cette distance, les points suivants ne peuvent pas battre m avant un moment : on les passe
function pointRoute(x, z) { // point de route le plus proche : [indice, distance]
  let m = Infinity, k = 0;
  for (let i = 0, d; i < route.length; i += saut(d, m)) { d = (route[i].x - x) ** 2 + (route[i].z - z) ** 2; if (d < m) { m = d; k = i; } }
  return [k, Math.sqrt(m)];
}
// ---------- Routes secondaires : des pistes de terre battue, et une sous chaque passerelle ----------
let PISTE = 5.5; // demi-largeur ; en ville, les rues libres ont celle de la route
const pistes = []; // chacune : points tous les 2,5 m, zone qui l'entoure, chemin (sa ligne de monde.js, avec son butin) ou rien si elle suit une passerelle
function courber(l) { // le tracé d'une passerelle vu du ciel, et le pied de sa rampe
  const b = surRoute(l.de), f = surRoute(l.a), cap = capRoute(l.de) - l.cote * 0.1, fin = capRoute(l.a), rampe = TYPES.envol.rampe;
  const x0 = b.x + Math.sin(capRoute(l.de)) * l.cote * 5.5, z0 = b.z + Math.cos(capRoute(l.de)) * l.cote * 5.5;
  const A = [x0 + Math.cos(cap) * (rampe + 7), z0 - Math.sin(cap) * (rampe + 7)], D = [f.x + Math.sin(fin) * l.cote * 6, f.z + Math.cos(fin) * l.cote * 6];
  const k = 0.36 * Math.hypot(D[0] - A[0], D[1] - A[1]);
  return { x0, z0, cap, courbe: new CubicBezierCurve3(new Vector3(A[0], 0, A[1]), new Vector3(A[0] + Math.cos(cap) * k, 0, A[1] - Math.sin(cap) * k), new Vector3(D[0] - Math.cos(fin) * k, 0, D[1] + Math.sin(fin) * k), new Vector3(D[0], 0, D[1])) };
}
function baliser() {
  pistes.length = 0; PISTE = carte.ville ? LARGE : 5.5;
  if (carte.ville) { // toutes les rues du quadrillage, d'un bout à l'autre
    const [a, b] = [carte.mailles[0], carte.mailles.at(-1)], n = Math.round((b - a) / 2.5);
    for (const sens of [0, 1]) carte.mailles.forEach((g, k) => {
      const points = Array.from({ length: n + 1 }, (_, i) => { const u = a + (b - a) * i / n; return sens ? new Vector3(g, 0, u) : new Vector3(u, 0, g); });
      pistes.push({ points, chemin: { butin: [SAUT, BUTIN, []][(k + sens) % 3] }, zone: sens ? [g, g, a, b] : [a, b, g, g] });
    });
    return;
  }
  const ajouter = (courbe, chemin) => {
    const points = courbe.getSpacedPoints(Math.round(courbe.getLength() / 2.5));
    if (chemin) for (let n = 0; n < 160; n++) { let a = points[0].clone(); for (let i = 1; i < points.length - 1; i++) { const b = points[i].clone(), c = points[i + 1]; points[i].set((a.x + 2 * b.x + c.x) / 4, 0, (a.z + 2 * b.z + c.z) / 4); a = b; } } // arrondit les crochets
    const xs = points.map(p => p.x), zs = points.map(p => p.z);
    pistes.push({ points, chemin, zone: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] });
  };
  for (const l of carte.chemins) { // elle quitte la route en biais et la rejoint de même, dans le sens de la course
    const [de, a] = [l.par[0], l.par.at(-1)].map(([x, z]) => pointRoute(x, z)[0]);
    const biais = (i, [x, z]) => { const q = surRoute(i), c = capRoute(i), s = Math.sign((x - q.x) * Math.sin(c) + (z - q.z) * Math.cos(c)); return new Vector3(q.x + Math.sin(c) * s * 9, 0, q.z + Math.cos(c) * s * 9); };
    ajouter(new CatmullRomCurve3([surRoute(de), biais(de + 10, l.par[1]), ...l.par.slice(1, -1).map(([x, z]) => new Vector3(x, 0, z)), biais(a - 10, l.par.at(-2)), surRoute(a)], false, 'centripetal'), l);
  }
  for (const l of carte.passerelles) ajouter(courber(l).courbe);
}
function pointPiste(x, z, lesquelles = pistes) { // la piste la plus proche : [distance, piste, indice du point] ; au-delà de 45 m, peu importe
  let m = 45 * 45, piste = null, k = 0;
  for (const l of lesquelles) { const { points, zone: [a, b, c, d] } = l; if (x > a - 45 && x < b + 45 && z > c - 45 && z < d + 45)
    for (let i = 0, e; i < points.length; i += saut(e, m)) { e = (points[i].x - x) ** 2 + (points[i].z - z) ** 2; if (e < m) { m = e; piste = l; k = i; } } }
  return [Math.sqrt(m), piste, k];
}
const distPiste = (x, z) => pointPiste(x, z)[0];
const capPiste = (l, i) => { const p = l.points, a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return Math.atan2(a.z - b.z, b.x - a.x); };
const niveaux = [];
function relever() { // la route suit un sol doux ; les bosses n'apparaissent qu'à l'écart
  const h = niveaux, a = hasardFixe(carte.graine), [p, q, r, s, t, u] = Array.from({ length: 6 }, () => a() * 7);
  for (let i = 0; i <= N; i++) {
    h[i] = [];
    for (let j = 0; j <= N; j++) {
      const x = i * CASE - DEMI, z = DEMI - j * CASE, d = pointRoute(x, z)[1];
      const doux = 5 * (1 + Math.sin(x / 120 + p) * Math.cos(z / 140 + q));
      const bosses = Math.max(0, 11 * Math.sin(x / 42 + r) * Math.sin(z / 47 + s) + 4 * Math.sin(x / 24 + z / 31 + t) + 2 * Math.sin(z / 17 + u));
      const bord = Math.max(0, Math.abs(x) - BORD) ** 2 + Math.max(0, Math.abs(z) - BORD) ** 2; // les bords ramènent la voiture
      const k = borne((d - 10) / 40, 0, 1), e = borne((distPiste(x, z) - 6) / 34, 0, 1); // une piste garde le quart des bosses
      h[i].push(doux + carte.relief * bosses * k * k * (3 - 2 * k) * (0.25 + 0.75 * e * e * (3 - 2 * e)) + bord / 60);
    }
  }
}
function hauteur(x, z) { // lue sur les mêmes triangles que la physique et l'image
  const a = borne((x + DEMI) / CASE, 0, N - 0.001), b = borne((DEMI - z) / CASE, 0, N - 0.001), i = a | 0, j = b | 0, f = a - i, g = b - j, h = niveaux;
  return f + g < 1 ? h[i][j] + (h[i + 1][j] - h[i][j]) * f + (h[i][j + 1] - h[i][j]) * g
    : h[i + 1][j + 1] + (h[i][j + 1] - h[i + 1][j + 1]) * (1 - f) + (h[i + 1][j] - h[i + 1][j + 1]) * (1 - g);
}
const LARGE = 8.4; // demi-largeur de la route, bords compris
function nature(x, z, d = pointRoute(x, z)[1]) { // sur quoi roule-t-on ?
  if (d < LARGE || carte.ville && (Math.min(d, distPiste(x, z)) < LARGE + TROTTOIR || dalle(x, z))) return 'route';
  if (carte.ville) return 'terre';
  if (carte.arene && Math.hypot(x, z) < carte.arene) return 'piste';
  if (distPiste(x, z) < PISTE) return 'piste';
  return d > 14 && Math.sin(x / 38 + 1) * Math.sin(z / 33 + 2) + 0.35 * Math.sin(x / 15 - z / 19) > 0.3 ? 'sable' : 'terre';
}
// ---------- Passerelles : des dalles posées bout à bout le long d'une courbe ----------
const DALLES = 2, DALLE = 6, LARGEUR = 15, EPAISSEUR = 0.5, REBORD = 4.5, PENCHE = 0.7; // le plat, puis de chaque côté un bord relevé de 4,5 m, à 40°
const DEMIE = LARGEUR / 2 + REBORD * Math.cos(PENCHE); let grille = new Map(); // grille : quelles dalles au-dessus de chaque case de 8 m
const case8 = (x, z) => Math.floor(x / 8) * 1000 + Math.floor(z / 8);
const passerelles = [];
function dresser() { grille = new Map(); passerelles.length = 0; passerelles.push(...carte.passerelles.map(l => {
  const { x0, z0, cap, courbe } = courber(l), rampe = TYPES.envol.rampe;
  const pente = (hauteur(x0 + Math.cos(cap) * 13, z0 - Math.sin(cap) * 13) - hauteur(x0, z0)) / 13;
  const n = Math.round(courbe.getLength() / DALLE), points = courbe.getSpacedPoints(n), haut0 = hauteur(x0, z0) + rampe * pente + 0.01075 * rampe * rampe;
  // assez haut pour passer dessous, sans jamais monter trop raide
  const besoin = points.map(p => { let m = 0; for (const [u, w] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]]) m = Math.max(m, hauteur(p.x + u, p.z + w)); return m + 4.5; }); // 4 m de libre : une benne passe
  const lisse = points.map((_, i) => Math.max(...besoin.map((h, j) => h - 0.1 * DALLE * Math.abs(i - j))));
  const y = lisse.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n, i + 2); j++) { s += lisse[j]; c++; } return s / c; });
  y.forEach((h, i) => { const e = borne((i - 1) / 5, 0, 1); y[i] = Math.max(haut0, haut0 + (h - haut0) * e); }); // l'arrivée du saut est à plat, au niveau de la rampe
  const trou = l.trou ? Math.round(l.trou * n) : -9;
  if (l.trou) { y[trou] += l.elan ?? 0.7; y[trou - 1] += 0.15; } // un petit tremplin avant le vide
  const dalles = [];
  for (let i = 0; i < n; i++) {
    if (i === trou || i === trou + 1) continue; // le vide : 12 m moins le recouvrement
    const a = points[i], c = points[i + 1], long = Math.hypot(c.x - a.x, c.z - a.z), d = { rang: i / n, x: a.x, y: y[i], z: a.z, cap: Math.atan2(-(c.z - a.z), c.x - a.x), long, pente: (y[i + 1] - y[i]) / long };
    d.passerelle = l; dalles.push(d);
    const vues = new Set();
    for (let u = -1; u <= long + 1; u += 1.5) for (let w = -DEMIE; w <= DEMIE; w += 1.5) vues.add(case8(d.x + Math.cos(d.cap) * u + Math.sin(d.cap) * w, d.z - Math.sin(d.cap) * u + Math.cos(d.cap) * w));
    for (const v of vues) grille.set(v, [...grille.get(v) ?? [], d]);
  }
  const lieu = (e, voie = 0) => { // un point du tablier : e de 0 à 1
    const i = Math.min(n - 1, Math.floor(e * n)), a = points[i], c = points[i + 1], f = e * n - i, cap = Math.atan2(-(c.z - a.z), c.x - a.x);
    return { x: a.x + (c.x - a.x) * f + Math.sin(cap) * voie, y: y[i] + (y[i + 1] - y[i]) * f, z: a.z + (c.z - a.z) * f + Math.cos(cap) * voie, cap };
  };
  return Object.assign(l, { dalles, lieu, points, depart: ['envol', x0, z0, cap], rampe: { x: x0, z: z0, cap } });
})); }
function tablier(x, z, y, dessous = false) { // la dalle sous ce point (ou au-dessus de lui), avec sa hauteur ici
  for (const d of grille.get(case8(x, z)) ?? []) {
    const dx = x - d.x, dz = z - d.z, c = Math.cos(d.cap), s = Math.sin(d.cap), u = dx * c - dz * s, w = Math.abs(dx * s + dz * c);
    if (u < -0.3 || u > d.long + 0.3 || w > DEMIE) continue;
    const ici = d.y + u * d.pente + Math.max(0, w - LARGEUR / 2) * Math.tan(PENCHE);
    if (dessous ? y < ici - 1 : y > ici - 1) { d.ici = ici; return d; }
  }
  return null;
}
function sol(x, z, alt = -Infinity) { // le relief, tremplins compris, et la passerelle si l'on est plus haut qu'elle
  let y = hauteur(x, z);
  for (const o of rampes) {
    const dx = x - o.x, dz = z - o.z, l = o.type.rampe;
    if (dx * dx + dz * dz > (l + 3) ** 2) continue;
    const c = Math.cos(o.cap), s = Math.sin(o.cap), d = dx * c - dz * s;
    if (d > 0 && d < l && Math.abs(dx * s + dz * c) < 5) y = Math.max(y, o.y + d * o.pente + 0.0108 * d * d);
  }
  return Math.max(y, tablier(x, z, alt)?.ici ?? y);
}

const decor = []; // les corps fixes que le circuit suivant remplacera
function fixer(corps) { monde.addBody(corps); decor.push(corps); }
function terrasser() { // le sol
  const corps = new C.Body({ mass: 0, shape: new C.Heightfield([...niveaux], { elementSize: CASE }) });
  corps.position.set(-DEMI, 0, DEMI);
  corps.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  fixer(corps);
}
function daller() { // les passerelles : un corps fixe par dalle, avec ses bords, et deux piliers de loin en loin ; le dessin reprend les mêmes places
  const P = new Vector3(), Q = new Quaternion(), Q2 = new Quaternion(), un = new Vector3(1, 1, 1), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
  const boite = (l, h, e) => new C.Box(new C.Vec3(l / 2, h / 2, e / 2));
  const fixe = place => { const c = new C.Body({ mass: 0 }); c.position.copy(P.setFromMatrixPosition(place)); c.quaternion.copy(Q2.setFromRotationMatrix(place)); c.dalle = true; return c; }; // ignoré tant qu'aucune voiture n'est près
  for (const l of passerelles) l.dalles.forEach((d, i) => {
    Q.setFromAxisAngle(Y, d.cap).multiply(Q2.setFromAxisAngle(Z, Math.atan(d.pente)));
    d.place = new Matrix4().compose(P.set(d.x, d.y, d.z), Q, un);
    d.portee = Math.hypot(d.long, d.long * d.pente) + 0.5;
    const suite = l.dalles[i + 1] ?? l.dalles[i - 1], tourne = suite.cap - d.cap, milieu = d.portee / 2 - 0.25;
    d.bord = d.portee + Math.abs(Math.atan2(Math.sin(tourne), Math.cos(tourne))) * DEMIE; // de quoi fermer les joints dans les virages
    const c = fixe(d.place);
    c.addShape(boite(d.portee, EPAISSEUR, LARGEUR), new C.Vec3(milieu, -EPAISSEUR / 2, 0));
    d.bords = [-1, 1].map(s => {
      const m = new Matrix4().compose(P.set(milieu, 0, s * LARGEUR / 2), Q2.setFromAxisAngle(X, -s * PENCHE), un), q = new C.Quaternion().copy(Q2);
      P.set(0, -EPAISSEUR / 2, s * REBORD / 2).applyMatrix4(m); c.addShape(boite(d.bord, EPAISSEUR, REBORD), new C.Vec3(P.x, P.y, P.z), q);
      return m.premultiply(d.place);
    });
    for (const s of c.shapes) s.collisionFilterGroup = DALLES;
    c.aabbNeedsUpdate = true; fixer(c);
    d.piliers = [];
    if (i % 4 === 2) for (const s of [-1, 1]) { // deux par deux, la piste passe entre
      const x = d.x + Math.sin(d.cap) * s * 7.5, z = d.z + Math.cos(d.cap) * s * 7.5, haut = d.y - EPAISSEUR - hauteur(x, z) + 1;
      if (pointRoute(x, z)[1] < 11 || pistes.some(p => p.chemin && p.points.some(q => Math.hypot(q.x - x, q.z - z) < PISTE + 1.5))) continue; // jamais sur une route
      const pied = new Matrix4().makeTranslation(x, d.y - EPAISSEUR, z), b = fixe(pied);
      b.addShape(boite(1, haut, 1), new C.Vec3(0, -haut / 2, 0)); b.aabbNeedsUpdate = true; fixer(b);
      d.piliers.push([pied, haut]);
    }
  });
}

// ---------- Voitures : l'avant est +x, la droite +z ----------
const RAYON = 0.42, REPOS = 0.47;
const AVANT = new C.Vec3(1, 0, 0), HAUT = new C.Vec3(0, 1, 0), DROITE = new C.Vec3(0, 0, 1);

// Ce qu'un véhicule multiplie quand sa ligne n'en dit rien, et la forme de base : [longueur, hauteur, largeur], puis le recul de la cabine
const NEUTRE = { masse: 1, vitesse: 1, acceleration: 1, direction: 1, adherence: 1, coup: 1, controle: 1, courbe: 1, angle: 1, charge: 1, turbo: 1, terrain: 1, degats: 1, frein: 1, roulis: 1, plus: [] };
function habiller(v, ligne) { // donne à la voiture la forme, le poids et le caractère d'un véhicule
  const p = v.profil = { ...NEUTRE, ...ligne }, [l, h, e] = p.caisse, [cl, ch, ce, cx] = p.cabine, y = h / 2 - 0.2, cy = h - 0.2 + ch / 2 - 0.02;
  for (const f of [...v.corps.shapes]) v.corps.removeShape(f);
  v.corps.mass = 1000 * p.masse;
  v.corps.addShape(new C.Box(new C.Vec3(l / 2, h / 2, e / 2)), new C.Vec3(0, y, 0));
  v.corps.addShape(new C.Box(new C.Vec3(cl / 2, ch / 2, ce / 2)), new C.Vec3(cx, cy, 0));
  if (h + ch > 2) v.corps.shapes[1].collisionFilterMask = ~DALLES; // les hautes : leur cabine ne reste pas coincée sous le début d'une passerelle
  v.corps.aabbNeedsUpdate = true;
  v.caisses = [[0, (h - 0.75) / 2, 0, l / 2, (h + 0.35) / 2, e / 2 + 0.1], [cx, cy, 0, cl / 2, ch / 2, ce / 2]]; // centre puis demi-tailles : avant, haut, droite
  v.vehicule.wheelInfos.forEach((r, i) => r.chassisConnectionPointLocal.set((i < 2 ? 1 : -1) * (l / 2 - 0.68), 0.07, (i % 2 ? 1 : -1) * (e / 2 - 0.02)));
  vetir(v);
}
const solide = b => b.mass === 0 && !(b.shapes[0] instanceof C.Heightfield); // un mur, un rocher, un pilier : tout sauf le sol
function creerVoiture(ligne, type) {
  const corps = new C.Body({ allowSleep: false, mass: 1000, angularDamping: 0.25, linearDamping: 0.01 });
  const vehicule = new C.RaycastVehicle({ chassisBody: corps });
  for (const [x, z] of [[1.32, -0.88], [1.32, 0.88], [-1.32, -0.88], [-1.32, 0.88]]) vehicule.addWheel({
    radius: RAYON, suspensionRestLength: REPOS, maxSuspensionTravel: 0.4,
    chassisConnectionPointLocal: new C.Vec3(x, 0.07, z),
    directionLocal: new C.Vec3(0, -1, 0), axleLocal: new C.Vec3(0, 0, 1),
    useCustomSlidingRotationalSpeed: true, customSlidingRotationalSpeed: -35, // les roues tournent dans le vide
  });
  vehicule.addToWorld(monde);
  const v = { // lieu et tourne : là où on la voit, entre deux pas de physique
    corps, vehicule, lieu: corps.interpolatedPosition, tourne: corps.interpolatedQuaternion, avant: new C.Vec3(), haut: new C.Vec3(), droite: new C.Vec3(), avantDV: new C.Vec3(),
    cmd: { volant: 0, gaz: 0, frein: 0, main: 0, saut: 0, haut: 0 }, volant: 0, auSol: 0, tempsAir: 0, tempsSol: 0, figure: null, figures: [], saute: false, touche: -1, tenu: 0, demande: 0, tempsDos: 0, cogne: -9, glisse: 0, allure: 0, vie: 1, morte: 0,
    type, coup: { force: 0, t: -9 }, perdu: 0, arriere: null, heurte: -9, charge: 0, palier: 0, turbo: 0, sortie: 0, sens: 0, cap: 0, lance: 0, perte: 0, travers: 0, etape: 0, voie: 0, loin: 0, bloquee: 0, recule: 0, colle: 0, sensRoute: 1, attaque: false, piste: null, rang: 0, sensPiste: 1, guet: 0, calee: 0, feu: 0, actif: 0, repit: 0, humeur: 0, rancune: 0, gros: 0, fauchee: 0, mur: 0, ecrasee: -9, remise: { t: -99, x: 0, z: 0 },
  };
  corps.addEventListener('collide', e => { // premier contact, avant que la physique ne réponde
    const k = e.contact, force = Math.abs(k.getImpactVelocityAlongNormal());
    if (v.tempsAir > 0.3 && v.touche < 0 && e.body.mass === 0) v.touche = monde.time; // la caisse a touché avant les roues ; frotter le bord du tremplin en partant ne compte pas
    if (type && solide(e.body) && Math.abs(k.ni.y) < 0.5) v.mur = force;
    if (force > 4) bosses.push([v, k.bi.position.vadd(k.ri), force]);
    if (type && e.body === moi.corps) heurt = { v, point: k.bi.position.vadd(k.ri), moi: moi.corps.velocity.clone(), elle: corps.velocity.clone() };
  });
  habiller(v, ligne);
  return v;
}
const bosses = []; // tôles à enfoncer à la fin du pas
let heurt = null;
// Le chef du circuit : sa voiture est à gagner
const typeDuChef = k => { const v = VEHICULES.find(v => v.trophee === k); return { ...v, ...v.chef, caractere: 'chef', niveaux: { parechocs: 3, moteur: 3, blindage: 3 } }; };
const grand = v => v.type.caractere === 'chef';
const moi = creerVoiture(VEHICULES[0]), chef = creerVoiture(typeDuChef(0), typeDuChef(0)), rivaux = [chef, ...RIVAUX.map(t => creerVoiture(t, t))], voitures = [moi, ...rivaux], troupe = [...voitures]; // troupe : toutes, même celles qui ne courent pas à ce palier
for (const v of troupe) v.origine = v.role = v.type;
const roles = {}; // un type par rôle : les mêmes objets d'une partie à l'autre, pour ne rhabiller que ce qui change
function jouer(v, cle, type) { const t = cle ? roles[cle] ??= type() : v.origine; if (v.role !== t) { v.role = v.type = t; habiller(v, t); } }
function recruter() { // au départ : qui court, et combien c'est dur ; une seule voiture de chaque, la mienne comprise (au volant de celle du chef, j'affronte celui du circuit suivant)
  const c = Math.min(progres.circuit, CHEFS - 1), m = partie.mission, mien = moi.profil, r = !m && !partie.essai && progres.rival, finale = carte.arene ? [chef, ...troupe.slice(-CHEFS + 1)] : [];
  partie.renforts = [];
  for (const k in DURETE) D[k] = DURETE[k][palier()];
  for (const v of troupe.slice(1)) {
    const k = finale.indexOf(v); v.rival = 0;
    if (k >= 0) jouer(v, `finale${k}${mien.trophee === k}`, () => { const t = mien.trophee === k ? { ...VEHICULES.find(v => v.nom === 'Mastodonte'), ...typeDuChef(k).chef, special: null, caractere: 'chef', niveaux: { parechocs: 3, moteur: 3, blindage: 3 } } : typeDuChef(k); return { ...t, solidite: t.solidite * 0.6 }; }); // ils sont quatre : chacun tient moins longtemps
    else if (v === chef) { const q = mien.trophee === c ? (c + 1) % CHEFS : c; jouer(v, 'chef' + q, () => typeDuChef(q)); }
    else if (r && r.nom === v.origine.nom && r.nom !== mien.nom) { v.rival = r.force; jouer(v, r.nom + r.force, () => affuter(v.origine, r)); }
    else jouer(v);
    const absente = carte.arene ? k < 0 : !v.rival && palier() < (v === chef ? m?.type === 'chef' ? 0 : CHEF_DES : v.type.des) || v.type.nom === mien.nom;
    presenter(v, !absente);
  }
  if (carte.arene) partie.renforts = finale.slice(carte.mission.ensemble);
  else if (!m && !partie.survie) partie.renforts = troupe.slice(1).filter(v => v.absente && v !== chef && v.type.nom !== mien.nom).slice(0, carte.renforts ?? 0); // ceux d'un palier plus haut, en retard
  for (const v of partie.renforts) presenter(v, false);
  rivaux.splice(0, Infinity, ...troupe.filter(v => v !== moi && !v.absente)); voitures.splice(1, Infinity, ...rivaux);
}
function presenter(v, oui) { if (oui === !!v.absente) v.vehicule[oui ? 'addToWorld' : 'removeFromWorld'](monde); v.absente = !oui; }
function renforcer() { // un rival de plus entre en course, devant
  const v = partie.renforts.shift(); presenter(v, true); rivaux.push(v); voitures.push(v); renaitre(v); partie.restants++; partie.arrivee = partie.duree;
  annoncer(`${v.type.nom} entre en course !`, 1.5, true); note(196, 0.3, 0.3, 'sawtooth'); note(262, 0.4, 0.3, 'sawtooth', 0.15);
}
const RIVALE = 4; for (const v of troupe) if (v !== moi) v.corps.collisionFilterGroup = RIVALE; // pour pouvoir leur passer dessus
const { corps, cmd, avant } = moi;

function placer(v, x, z, cap, y = -Infinity) {
  v.corps.position.set(x, Math.max(y, hauteur(x, z)) + 1.3, z);
  v.corps.quaternion.setFromEuler(0, cap, 0);
  v.corps.velocity.setZero(); v.corps.angularVelocity.setZero();
  v.avantDV.setZero(); v.tempsAir = v.tempsDos = v.charge = v.palier = v.turbo = v.sortie = v.sens = v.travers = v.tempsSol = v.demande = 0;
  v.figure = null; v.figures.length = 0; v.saute = false; v.touche = -1;
}
// Y a-t-il la place de poser cette voiture ici ? Rien de dur autour, pas de passerelle basse au-dessus, pas trop de pente.
const zone = new C.AABB();
function libre(v, x, z, y, cap) {
  const [l, , e] = v.profil.caisse, c = Math.abs(Math.cos(cap)), s = Math.abs(Math.sin(cap)), dx = c * l / 2 + s * e / 2 + 0.4, dz = s * l / 2 + c * e / 2 + 0.4;
  for (let i = -1; i <= 1; i += 0.5) for (let j = -1; j <= 1; j += 0.5) {
    const a = x + i * dx, b = z + j * dz;
    if (Math.abs(hauteur(a, b) - y) > 1.1 && hauteur(a, b) > y - 1.1 || Math.abs(sol(a, b, y + 1) - y) > 1.1) return false;
    for (const d of grille.get(case8(a, b)) ?? []) { // chaque dalle est soit celle où l'on se pose, soit loin au-dessus, soit en dessous
      const c = Math.cos(d.cap), s = Math.sin(d.cap), u = (a - d.x) * c - (b - d.z) * s, w = Math.abs((a - d.x) * s + (b - d.z) * c), ecart = d.y + u * d.pente + Math.max(0, w - LARGEUR / 2) * Math.tan(PENCHE) - y;
      if (u > -1 && u < d.long + 1 && w < DEMIE + 0.5 && ecart > 0.4 && ecart < 3.6) return false;
    }
  }
  zone.lowerBound.set(x - dx, y + 0.5, z - dz); zone.upperBound.set(x + dx, y + 2.6, z + dz);
  return !monde.bodies.some(b => {
    if (b === v.corps || b.mass && b.mass < 300 || b.shapes[0] instanceof C.Heightfield || b.shapes[0]?.collisionFilterGroup === DALLES) return false;
    if (b.aabbNeedsUpdate) b.updateAABB();
    return b.aabb.overlaps(zone);
  });
}
function surRouteLibre(v, i) { // jamais dans un tremplin ni dans une autre voiture : elle serait éjectée vers le ciel
  let k = 0; while (k < 80 && !libre(v, surRoute(i - k).x, surRoute(i - k).z, sol(surRoute(i - k).x, surRoute(i - k).z), capRoute(i - k))) k++;
  surLaRoute(v, k < 80 ? i - k : i); noter(v);
}
const noter = v => Object.assign(v.remise, { t: monde.time, x: v.corps.position.x, z: v.corps.position.z });
function remettre(v = moi) { // au sol, sur la place libre la plus proche ; sur la route si l'on n'a pas bougé depuis la dernière fois
  const p = v.corps.position, { x, y: alt, z } = p, depuis = monde.time - v.remise.t, encore = depuis >= 0 && depuis < 10 && Math.hypot(x - v.remise.x, z - v.remise.z) < 5;
  if (encore && depuis < 0.8) return; // appuis répétés
  v.corps.vectorToWorldFrame(AVANT, v.avant);
  const cap = Math.atan2(-v.avant.z, v.avant.x), essayer = (x, z, cap, alt) => { const y = sol(x, z, alt); return libre(v, x, z, y, cap) && (placer(v, x, z, cap, y), true); };
  let fait = false;
  if (!encore) for (let r = 0; r <= 12 && !fait; r += 3) for (let k = 0; k < (r ? 12 : 1) && !fait; k++) fait = essayer(x + r * Math.cos(k * Math.PI / 6), z + r * Math.sin(k * Math.PI / 6), cap, alt);
  if (!fait) surRouteLibre(v, pointRoute(x, z)[0]);
  noter(v);
}

function piloter(v, dt) { // avant chaque pas de physique
  const { corps, avant, haut, droite, cmd, profil } = v;
  corps.vectorToWorldFrame(AVANT, avant);
  corps.vectorToWorldFrame(HAUT, haut);
  corps.vectorToWorldFrame(DROITE, droite);
  const allure = v.allure = corps.velocity.dot(avant), masse = corps.mass;
  v.glisse = Math.hypot(corps.velocity.x - avant.x * allure, corps.velocity.z - avant.z * allure);
  const vmax = R.vitesseMax * profil.vitesse / 3.6, reprise = R.acceleration * profil.acceleration, part = borne(Math.abs(allure) / vmax, 0, 1);
  v.volant += (cmd.volant - v.volant) * vers(R.vivacite, dt);
  const angle = -v.volant * profil.direction * MathUtils.degToRad(R.braquage + (R.braquageVite - R.braquage) * Math.sqrt(part));

  const partSol = borne(part / (1 - v.perte), 0, 1.5); // hors de la route, le sol colle : moins de reprise et de pointe
  let pousse = 0, frein = 1.5; // sans gaz, le moteur retient un peu
  if (v.morte) frein = 0;
  else if (cmd.frein) { if (allure > 1) frein = R.freinage * profil.frein; else { frein = 0; pousse = -reprise * 0.6 * (1 - borne(-allure / 12, 0, 1)); } }
  else if (cmd.gaz) { frein = 0; pousse = reprise * (1 - v.perte) * Math.max(0, 1 - partSol * partSol); if (allure < -1) frein = R.freinage * profil.frein; }

  v.vehicule.wheelInfos.forEach((r, i) => {
    const arriere = i > 1;
    r.steering = arriere ? 0 : v.sens ? v.sens * Math.min(0.6, Math.atan2(v.glisse, Math.max(1, allure)) * 0.8) : angle; // en dérapage, les roues contre-braquent
    r.engineForce = pousse * masse / 4;
    r.brake = frein * masse * dt / 4;
    r.frictionSlip = R.adherence * profil.adherence * (arriere ? R.arriere * (cmd.main ? R.derapage : 1) : 1) * (v.travers > 0 ? 0.12 : 1);
    r.rollInfluence = R.roulis * profil.roulis;
    r.suspensionStiffness = v.morte ? 0 : R.raideur; // une épave n'a plus de roues
    r.dampingCompression = v.morte ? 0 : R.amorti * Math.sqrt(R.raideur);
    r.dampingRelaxation = r.dampingCompression * 1.2;
  });
  if (cmd.main && !cmd.gaz) for (const i of [2, 3]) v.vehicule.wheelInfos[i].brake = R.freinage * profil.frein * masse * dt / 4;

  if (v.auSol > 2 && allure > 5 && !v.sens) { // le dérapage s'ouvre jusqu'à l'angle voulu, sans tête-à-queue
    const a = Math.atan2(corps.velocity.dot(droite), allure), trop = Math.abs(a) - MathUtils.degToRad(R.angleDerapage);
    if (trop > 0) corps.angularVelocity.y -= (Math.sign(a) * trop * 40 + corps.angularVelocity.y * 6) * dt;
  }
  if (v.auSol && cmd.main && cmd.gaz && v.glisse > 2) { // déraper ne doit pas tuer la vitesse
    const u = corps.velocity, k = R.elan * dt * (1 - part) / (Math.hypot(u.x, u.z) + 1);
    u.x += u.x * k; u.z += u.z * k;
  }
  if (v.perte && v.auSol > 1 && partSol > 1) { const k = 1 - Math.min(0.7, 3 * (partSol - 1)) * dt; corps.velocity.x *= k; corps.velocity.z *= k; }
  if (v === moi) { // ce que le dérapage change à la vitesse n'est pas un choc
    v.avantDV.vsub(corps.velocity, v.avantDV); deraper(dt); v.avantDV.vadd(corps.velocity, v.avantDV);
  }
  if (v === moi) { voltiger(dt); if (!v.figure) retomber(dt); }
  if (v === moi && !v.auSol && !v.figure && haut.y > 0.2) { // en l'air ; les autres culbutent librement
    const w = corps.angularVelocity, k = R.stabiliteAir * dt;
    w.x += -haut.z * k - w.x * k * 0.5; // axe = haut × verticale
    w.z += haut.x * k - w.z * k * 0.5;
    w.y -= v.volant * R.controleAir * dt;
  }
}

// Un seul bouton : au sol il saute, en l'air il lance une figure, un tour complet choisi par le pouce gauche.
// Tenu, il enchaîne. Rien n'est gagné avant d'être retombé sur ses roues ; toucher le sol en pleine figure la rate.
function voltiger(dt) {
  const v = moi, { velocity: u, angularVelocity: w, position: p } = v.corps;
  if (cmd.saut && !v.tenu) v.demande = 0.3; // un appui un peu trop tôt compte quand même
  v.tenu = cmd.saut; v.demande -= dt;
  if (v.demande > 0 && v.auSol > 2 && v.tempsSol > 0.3 && v.haut.y > 0.6) {
    v.demande = 0; v.saute = true; v.tempsSol = 0;
    const elan = Math.max(0, R.saut - Math.max(0, u.y) * 0.3);
    u.y += elan; v.avantDV.y += elan;
    bouffee(0.5, 300, 0.25);
    for (let i = 0; i < 12; i++) jeter(p.vsub(v.haut.scale(0.4)), [u.x * 0.6 + hasard(5), hasard(1), u.z * 0.6 + hasard(5)], '#e6cb8f', 0.3, 0.4, 0.1, 2);
  }
  if (!v.figure && v.tempsAir > 0.1 && p.y - sol(p.x, p.z, p.y) > 1.5 && (v.demande > 0 || (v.figures.length && cmd.saut))) {
    const x = cmd.volant, y = cmd.haut, penche = Math.abs(y) > Math.abs(x);
    v.demande = 0;
    v.figure = { reste: 2 * Math.PI, ...Math.max(Math.abs(x), Math.abs(y)) < 0.35 ? { nom: 'Toupie', axe: 'haut', sens: 1 }
      : penche ? { nom: y > 0 ? 'Salto avant' : 'Salto arrière', axe: 'droite', sens: -Math.sign(y) } : { nom: 'Tonneau', axe: 'avant', sens: Math.sign(x) } };
    bouffee(0.35, 900, 0.3);
    if (R.boostAir && v.figures.length && !v.figures.includes(v.figure.nom)) varier(new Set(v.figures).size + 1);
  }
  const f = v.figure;
  if (f) {
    if (v.auSol || v.touche > 0 || p.y - sol(p.x, p.z, p.y) < 0.7) return manquer();
    const vite = Math.min(2 * Math.PI / R.dureeFigure, f.reste / dt), a = v[f.axe];
    w.set(a.x * f.sens * vite, a.y * f.sens * vite, a.z * f.sens * vite);
    if ((f.reste -= vite * dt) < 1e-4) { v.figures.push(f.nom); v.figure = null; w.setZero(); note(520 * 1.25 ** v.figures.length, 0.12, 0.2, 'square'); }
  } else if (v.figures.length && !v.auSol && v.haut.y < 0.4 && p.y - sol(p.x, p.z, p.y) < 1) manquer();
}
function varier(n) { // la n-ième figure différente d'un même vol est lancée : une poussée de plus en plus forte, et de quoi la finir
  const { velocity: u, position: p } = moi.corps, l = Math.hypot(u.x, u.z) || 1, { couleur } = PALIERS[Math.min(3, n - 1)];
  const k = R.boostAir * (0.5 + n / 4) * borne(1.8 - l / (R.vitesseMax * moi.profil.vitesse / 3.6), 0, 1), x = u.x / l, z = u.z / l;
  u.x += x * k; u.z += z * k; u.y = Math.max(u.y + 3, 3.5); moi.avantDV.copy(u);
  annoncer(`${n} figures différentes : boost !`, 0.9);
  note(660 * 1.2 ** n, 0.25, 0.25, 'square', 0.08); bouffee(0.5 + n * 0.12, 700, 0.35);
  for (let i = 0; i < 30; i++) { const a = i / 30 * 2 * Math.PI, c = Math.cos(a) * 5, h = Math.sin(a) * 5; jeter({ x: p.x - x * 1.8, y: p.y, z: p.z - z * 1.8 }, [u.x * 0.6 - z * c, u.y * 0.6 + h, u.z * 0.6 + x * c], couleur, 0.2, 0.5); } // un anneau derrière la voiture
}
function manquer() {
  moi.corps.angularVelocity.scale(0.5, moi.corps.angularVelocity);
  moi.figure = null; moi.figures.length = 0;
  annoncer('Raté'); note(160, 0.25, 0.2, 'square');
}
const prixDuVol = t => Math.round(t * t * 5) * 10, virgule = t => t.toFixed(1).replace('.', ',');
function recevoir(vol, haut) { // sur ses roues : plus il y a de figures, plus le turbo est fort
  const l = moi.figures.splice(0), n = Math.min(3, l.length); partie.varie = Math.max(partie.varie, new Set(l).size);
  const points = 40 * l.length * new Set(l).size;
  moi.turbo = PALIERS[n].duree * R.boostFigure;
  // sauter sur place ne recharge pas le chrono : il faut un tremplin ou une bosse
  const nom = l.length > 1 ? `${l.length} figures` : l[0];
  if (vol) partie.figure++;
  gagner(vol ? 'vol' : 'figure', (haut ? l.length * R.gainFigure : 0) + vol * R.gainVol, points + prixDuVol(vol), vol ? `${nom}, vol ${virgule(vol)} s` : nom);
  bouffee(0.5 + n * 0.15, 700, 0.3 + n * 0.15);
}

// Retombée en travers, ou coup reçu : les pneus glissent le temps que le capot se remette dans le sens de la marche.
// Retombée sur le flanc : la voiture bascule sur ses roues au lieu de s'arrêter couchée.
function retomber(dt) {
  const v = moi, { velocity: u, angularVelocity: w, position: p } = v.corps, vite = Math.hypot(u.x, u.z);
  if (!v.auSol && v.haut.y < 0.6 && v.haut.y > -0.8 && vite > 4 && p.y - sol(p.x, p.z, p.y) < 1.7) {
    const l = Math.hypot(v.haut.x, v.haut.z) || 1, k = vers(12, dt);
    w.x += (-v.haut.z / l * R.redresse - w.x) * k; w.z += (v.haut.x / l * R.redresse - w.z) * k;
  }
  if (v.travers <= 0 || !v.auSol) return;
  const derive = Math.atan2(u.x * v.droite.x + u.z * v.droite.z, v.allure);
  v.travers -= dt;
  if (Math.abs(derive) < 0.12 || vite < 4 || v.sens) { v.travers = 0; return; }
  w.y += (borne(-derive * 4, -R.rattrape, R.rattrape) - v.volant * 0.8 - w.y) * vers(10, dt);
  if (Math.random() < dt * 60) jeter(p.vadd(v.avant.scale(hasard(1.6))).vsub(v.haut.scale(0.45)), [u.x * 0.5 + hasard(1), 1 + Math.random(), u.z * 0.5 + hasard(1)], '#cfc8bc', 0.25, 0.5, 0.1, 2);
}

// Le dérapage charge un turbo : un palier de plus toutes les « charge » secondes, lâché en même temps que le bouton.
const PALIERS = [null, { couleur: '#4ab8ff', duree: 0.6, prime: [0.5, 20] }, { couleur: '#ff9a1f', duree: 1.1, prime: [1, 50] }, { couleur: '#ff4fd8', duree: 1.7, prime: [2, 120] }];
function deraper(dt) {
  const v = moi, u = v.corps.velocity, vite = Math.hypot(u.x, u.z), { avant, droite, profil } = v, [long, , large] = profil.caisse;
  const arriere = cote => v.corps.position.vsub(avant.scale(long / 2 - 0.5)).vadd(droite.scale(cote * large / 2)).vsub(v.haut.scale(0.45));
  if (cmd.main && vite > 7) {
    const angle = Math.atan2(v.glisse, v.allure);
    if (!v.sens && v.auSol > 1 && v.volant * cmd.volant > 0 && Math.abs(v.volant) > 0.2) { v.sens = Math.sign(v.volant); v.cap = Math.atan2(-u.z, u.x); } // le côté est choisi, jusqu'à la relâche
    if (v.sens) guider(vite, dt);
    if (v.auSol > 1 && angle > 0.14) v.charge += dt;
    const palier = Math.min(3, Math.floor(v.charge / (R.charge * profil.charge)));
    if (palier > v.palier) { v.palier = palier; note(330 * 1.5 ** palier, 0.18, 0.2, 'square'); }
    if (v.auSol && Math.random() < dt * (v.palier ? 70 : 25)) // étincelles à la couleur du palier
      jeter(arriere(Math.sign(Math.random() - 0.5)), [u.x * 0.6 + hasard(3), 2 + Math.random() * 3, u.z * 0.6 + hasard(3)], PALIERS[v.palier]?.couleur ?? '#cfc8bc', v.palier ? 0.17 : 0.12, 0.35);
  } else if (v.charge || v.sens) {
    if (vite > 7 && v.allure > 3) { v.sortie = 0.7; v.lance = vite; }
    const p = PALIERS[v.palier];
    if (p) {
      v.turbo = p.duree * R.dureeTurbo;
      gagner('derapage', p.prime[0] * R.gainDerapage, p.prime[1], ['', 'Turbo', 'Super turbo', 'Méga turbo'][v.palier]);
      bouffee(0.5 + v.palier * 0.15, 700, 0.3 + v.palier * 0.15);
    }
    v.charge = v.palier = v.sens = 0;
  }
  if (!v.auSol) return;
  if (v.sortie > 0) { // la voiture repart là où pointe le capot, sans que les pneus mangent la vitesse
    v.sortie -= dt;
    const cote = (u.x * droite.x + u.z * droite.z) * vers(9, dt);
    u.x -= droite.x * cote; u.z -= droite.z * cote;
    const w = v.corps.angularVelocity, permis = 1.2 * Math.abs(v.volant); // elle finit de pivoter, sinon elle repart en travers
    w.y += (borne(w.y, -permis, permis) - w.y) * vers(12, dt);
    const l = Math.hypot(u.x, u.z), vise = v.lance * R.sortie;
    if (cmd.frein || v.allure < 2) v.sortie = 0;
    else if (l < vise) { u.x *= vise / l; u.z *= vise / l; }
  }
  if (v.turbo > 0) {
    v.turbo -= dt;
    const k = R.turbo * profil.turbo * dt * borne(1.5 - v.allure / (R.vitesseMax * profil.vitesse / 3.6), 0, 1);
    u.x += avant.x * k; u.y += avant.y * k; u.z += avant.z * k;
    if (Math.random() < dt * 90) jeter(arriere(hasard(0.5)), [u.x * 0.5 + hasard(1), 0.5 + hasard(1), u.z * 0.5 + hasard(1)], Math.random() < 0.5 ? '#ff7a1f' : '#ffe08a', 0.35, 0.25, 0, 2);
  }
}

// En dérapage, le volant règle la courbe et l'angle : vers l'intérieur on serre, vers l'extérieur on élargit.
function guider(vite, dt) {
  const v = moi, u = v.corps.velocity, w = v.corps.angularVelocity, tour = a => Math.atan2(Math.sin(a), Math.cos(a));
  const cap = Math.atan2(-u.z, u.x), tourne = tour(cap - v.cap) / dt; // ce que les pneus viennent de faire
  v.cap = cap;
  if (v.auSol < 2) return;
  const dose = 1 + borne(R.controle * v.profil.controle, 0, 0.9) * v.volant * v.sens;
  const courbe = -v.sens * Math.min(1.2, R.courbe * v.profil.courbe / vite) * dose, corrige = borne(courbe - tourne, -2, 2) * dt;
  v.cap = cap + corrige;
  u.x = Math.cos(v.cap) * vite; u.z = -Math.sin(v.cap) * vite;
  const angle = -v.sens * Math.atan2(u.x * v.droite.x + u.z * v.droite.z, v.allure), vise = MathUtils.degToRad(R.angleDerapage * v.profil.angle) * dose;
  w.y += (courbe - v.sens * borne((vise - angle) * R.amorce, -3, 3) - w.y) * vers(14, dt);
}

function constater(v) { // après chaque pas : chocs et réceptions
  const u = v.corps.velocity, p = v.corps.position, contacts = v.vehicule.wheelInfos.filter(r => r.raycastResult.body);
  const loin = v === moi ? 0 : p.distanceTo(corps.position);
  // un choc de carrosserie change la vitesse d'un seul coup ; les suspensions, non
  const dv = Math.hypot(u.x - v.avantDV.x, u.y - v.avantDV.y + pesanteur() * PAS, u.z - v.avantDV.z);
  if (v === moi && dv > 4 && monde.time - dernierHeurt > 0.15 && !heurt && monde.time - v.cogne > 0.2) { v.cogne = monde.time; abimer((dv - 3) * 0.011 * R.fragilite / Math.sqrt(v.profil.masse)); } // un mur coûte plus cher qu'un adversaire
  if (v === moi && (dv > 1.3 || heurt)) v.sortie = 0; // un vrai choc doit arrêter la voiture
  if (dv > 1.3 && monde.time - dernierHeurt > 0.15 && !heurt) { choc(dv * 1.6, loin); if (v !== moi) blesser(v, parMoi(v) ? dv : dv * 0.25); }
  if (v.mur) { if (v.mur > 5 && parMoi(v) && !v.morte && monde.time - v.ecrasee > 1) ecraser(v, v.mur); v.mur = 0; }
  if (contacts.length && v.tempsAir > 0.25 && !v.morte) choc(Math.abs(v.avantDV.dot(contacts[0].raycastResult.hitNormalWorld)) * 0.8, loin);
  const roule = v.touche > 0 && monde.time - v.touche > 0.15; // arrivée sur le toit ou le flanc : ni vol, ni figure
  if (v === moi && contacts.length && v.tempsAir > 0.2) {
    const t = v.tempsAir, net = t - (v.saute ? 2 * R.saut / pesanteur() : 0), vol = net > 0.7 && v.haut.y > 0.5 && !roule ? t : 0; // le saut lui-même ne compte pas
    v.travers = R.glissade;
    partie.volMax = Math.max(partie.volMax, vol);
    if (v.figures.length && !v.figure) roule || v.haut.y < 0.6 ? manquer() : recevoir(vol, net > 0.3);
    else if (vol) gagner('vol', t * R.gainVol, prixDuVol(t), `${t > 1.8 ? 'Vol énorme' : t > 1.2 ? 'Grand vol' : 'Vol'} ${virgule(t)} s`);
  }
  v.auSol = contacts.length;
  if (v.auSol) { v.touche = -1; if (v.tempsAir > 0.2) v.saute = false; }
  v.tempsAir = v.auSol ? 0 : v.tempsAir + PAS;
  v.tempsSol = v.auSol ? v.tempsSol + PAS : 0;
  if (v !== moi && v.haut.y < 0.3 && !v.surToit) { v.surToit = true; if (parMoi(v) && !v.morte) gagner('toit'); }
  if (v.haut.y > 0.6) v.surToit = false;
  v.tempsDos = v.haut.y < 0.3 && u.length() < 2 ? v.tempsDos + PAS : 0;
  if (v.tempsDos > (v === moi ? 1.5 : R.tempsToit) && !v.morte) remettre(v);
  for (const axe of ['x', 'z']) if (Math.abs(p[axe]) > DEMI - 12 && p[axe] * u[axe] > 0) u[axe] *= -0.3; // mur invisible
  if (p.y < -10 || Math.max(Math.abs(p.x), Math.abs(p.z)) > DEMI - 3) surRouteLibre(v, pointRoute(p.x, p.z)[0]);
  if (u.y > 2 && monde.time - v.remise.t < 0.5) u.y = 2; // vient d'être reposée : rien ne la lance en l'air
  v.avantDV.copy(u);
}
monde.addEventListener('preStep', () => { rivaux.forEach(v => conduire(v, PAS)); voitures.forEach(v => piloter(v, PAS)); });
monde.addEventListener('postStep', () => {
  voitures.forEach(constater);
  if (heurt) heurter(heurt);
  heurt = null;
  for (const [v, point, force] of bosses.splice(0)) bosseler(v, point, force);
});

// ---------- Les adversaires : ils suivent la route, encaissent, puis explosent ----------
let dernierHeurt = -1;
function surLaRoute(v, i, voie = 0) { // voie : décalage vers la droite, en mètres
  const p = surRoute(i), c = capRoute(i);
  v.piste = null; v.etape = ((i % route.length) + route.length) % route.length; placer(v, p.x + Math.sin(c) * voie, p.z + Math.cos(c) * voie, c);
}
const devant = v => ((v.etape - moi.etape + route.length * 1.5) % route.length) - route.length / 2; // son avance sur moi, en points de route
// Ce que son caractère lui fait faire : une place sur la largeur de la route, une vitesse, et parfois droit sur moi.
const plan = { voie: 0, vite: 0, droit: false };
function decider(v, dt) {
  const meutier = partie.mission?.type === 'meute', nom = (v.rancune > 0 || v.rival || meutier && ['pilote', 'froussard'].includes(v.type.caractere)) && !grand(v) && (meutier || v.type.caractere !== 'froussard') ? 'belier' : v.type.caractere, k = CARACTERES[nom]; // une voiture que j'ai cognée m'en veut ; dans la meute, toutes
  const p = v.corps.position, q = corps.position, dx = p.x - q.x, dz = p.z - q.z, dist = Math.hypot(dx, dz), c = moi.piste ? capPiste(moi.piste, moi.rang) + (moi.sensPiste < 0 ? Math.PI : 0) : capRoute(moi.etape);
  const avance = dx * Math.cos(c) - dz * Math.sin(c), cote = Math.sign(dx * Math.sin(c) + dz * Math.cos(c)) || 1; // devant ou derrière moi, à ma droite ou à ma gauche
  const portee = k.portee * R.agressivite * (meutier ? Math.max(1.3, D.agressivite * 1.4) : D.agressivite * (partie.restants < 4 || v.rival ? 2 : 1)), mienne = Math.max(0, moi.allure), face = nom === 'kamikaze';
  const meute = borne(1 - devant(v) / 250 * R.meute, 0.7, 1.45); // celles de derrière forcent, celles de devant lèvent le pied
  plan.voie = nom === 'zinzin' ? 6.5 * Math.sin(monde.time * 1.2 + v.corps.id) : v.voie;
  plan.vite = R.allureCible * carte.allure / 3.6 * v.type.allure * D.allure * meute * (0.6 + 0.4 * v.vie);
  plan.droit = false;
  v.rancune -= dt; v.humeur -= dt * (meutier ? 1.7 : 1);
  if (v === partie.proie && partie.mission.type === 'fuite' && !v.piste) { // le fuyard : il force quand je le colle, il souffle quand il m'a semé
    v.attaque = false; plan.voie = 5 * Math.sin(monde.time * 0.9); plan.vite = R.allureCible * carte.allure / 3.6 * borne(1.42 - dist / 170, 0.8, 1.3) * (0.75 + 0.25 * v.vie); return;
  }
  if (v.attaque) {
    if (v.humeur < 0 || dist > portee * 1.5 + 20 || (face && avance < -6)) {
      v.attaque = false; v.humeur = k.calme * (0.6 + Math.random() * 0.8);
      if (v.sensRoute < 0) { v.sensRoute = 1; v.etape = pointRoute(p.x, p.z)[0]; }
    }
  } else if (v.humeur < 0 && dist < portee && partie.duree > 4 && v.haut.y > 0.5 && (!face || (avance > 45 && moi.loin < 10))
    && (nom === 'froussard' || rivaux.filter(a => a.attaque && a.type.caractere !== 'froussard').length < (meutier ? 2 : 1) + 2 * R.agressivite * D.agressivite)) { // jamais toutes à la fois
    v.attaque = true; v.humeur = k.hargne;
    if (face && !v.piste) { v.sensRoute = -1; v.etape = pointRoute(p.x, p.z)[0]; }
  }
  if (v.piste) { // sur ma trace : elle revient vite à ma hauteur, puis fonce
    plan.voie = borne(v.voie, -3, 3); plan.droit = v.attaque && dist < 24 && nom !== 'froussard';
    plan.vite = v.piste !== moi.piste ? plan.vite : face ? 24 : dist < 24 && !plan.droit ? mienne : borne(mienne + 10, 18, 42);
    return;
  }
  if (!v.attaque) return;
  if (nom === 'froussard') { plan.voie = moi.voie > 0 ? -6 : 6; plan.vite *= 1.4; }
  else if (face) { plan.voie = moi.voie; plan.vite = 25; plan.droit = dist < 40; }
  else if (nom === 'zinzin' || moi.loin > 10) { plan.vite = mienne + 9; plan.droit = nom !== 'bouchon'; }
  else if (nom === 'belier' || nom === 'chef') { // il se laisse rattraper, puis il charge par-derrière
    if (avance > 3) { plan.voie = moi.voie + cote * 4.5; plan.vite = Math.max(5, mienne - 9); }
    else { plan.voie = moi.voie; plan.vite = mienne + 13; plan.droit = dist < 22; }
  } else if (nom === 'crampon') { // il se met à ma hauteur et me pousse de côté
    plan.voie = moi.voie + cote * 3.4; plan.vite = mienne - borne(avance * 0.9, -13, 10); plan.droit = Math.abs(avance) < 3;
  } else if (nom === 'bouchon') { // il passe devant et me bloque
    if (avance < 7) { plan.voie = moi.voie + cote * 4.5; plan.vite = mienne + 12; }
    else { plan.voie = moi.voie; plan.vite = Math.max(6, mienne - (avance > 16 ? 10 : 4)); }
  }
}
const SUIVEURS = ['belier', 'crampon', 'bouchon', 'zinzin', 'kamikaze', 'chef']; // pilote et froussard restent sur la route
function pister(v, dt) { // je suis sur une piste : les plus hargneuses la prennent derrière moi, le kamikaze arrive par l'autre bout
  const p = v.corps.position;
  if (v.piste) {
    const [d, , k] = pointPiste(p.x, p.z, [v.piste]), bout = v.sensPiste > 0 ? v.piste.points.length - 1 - k : k;
    v.rang = k;
    if (carte.ville) { // au carrefour, ils prennent ma rue, ou reviennent sur la course avec moi
      if (!moi.piste && pointRoute(p.x, p.z)[1] < 7) { v.piste = null; v.sensRoute = 1; v.etape = pointRoute(p.x, p.z)[0]; return; }
      const [e, l, n] = moi.piste && moi.piste !== v.piste ? pointPiste(p.x, p.z, [moi.piste]) : [99];
      if (l && e < 7) { v.piste = l; v.rang = n; v.sensPiste = Math.sign(moi.rang - n) || 1; return; }
    }
    if (d > 40 || bout < 4) { v.piste = null; v.sensRoute = 1; v.etape = pointRoute(p.x, p.z)[0]; }
    return;
  }
  if (!moi.piste || (v.guet -= dt) > 0) return;
  v.guet = 0.2;
  const nom = v.rancune > 0 ? 'belier' : v.type.caractere;
  if (!SUIVEURS.includes(nom) || !v.auSol || tablier(p.x, p.z, p.y) || rivaux.filter(a => a.piste && !a.morte).length >= R.suiveurs) return;
  const [d, l, k] = pointPiste(p.x, p.z, [moi.piste]), derriere = (moi.rang - k) * moi.sensPiste > 0, pres = p.distanceTo(corps.position) < 60;
  if (!l || d > (pres ? 30 : 14) || (!derriere && nom !== 'kamikaze')) return;
  v.piste = l; v.rang = k; v.sensPiste = derriere ? moi.sensPiste : -moi.sensPiste; v.attaque = false; v.humeur = Math.min(v.humeur, 1);
}
function conduire(v, dt) {
  const c = v.cmd, p = v.corps.position, vite = Math.max(0, v.allure);
  c.gaz = c.frein = c.volant = 0;
  if (v.calee > 0) { v.travers = (v.calee -= dt) > 0 ? 1 : 0; return; } // court-circuitée : plus de moteur, plus de pneus
  if (!partie.lancee || partie.garage || v.morte || !R.allureCible || pouvoirs.panne) return;
  pister(v, dt); decider(v, dt);
  const l = v.piste, s = l ? v.sensPiste : v.sensRoute, loin = i => (surRoute(i).x - p.x) ** 2 + (surRoute(i).z - p.z) ** 2;
  if (!l) {
    let mieux = 0; // projetée en avant par un choc, elle ne doit pas faire demi-tour
    for (let k = 3; k < 25; k += 3) if (loin(v.etape + k * s) < loin(v.etape + mieux * s)) mieux = k;
    v.etape += mieux * s;
    for (let k = 0; k < 8 && loin(v.etape) < 169; k++) v.etape += s;
    v.etape = (v.etape + route.length) % route.length;
  }
  const ici = l ? v.rang + 4 * s : v.etape;
  const voie = borne(plan.voie, -7, 7), angle = (x, z) => Math.atan2((x - p.x) * v.droite.x + (z - p.z) * v.droite.z, (x - p.x) * v.avant.x + (z - p.z) * v.avant.z);
  const angleVers = i => { const k = l && borne(i, 0, l.points.length - 1), q = l ? l.points[k] : surRoute(i), cap = l ? capPiste(l, k) : capRoute(i); return angle(q.x + Math.sin(cap) * voie, q.z + Math.cos(cap) * voie); };
  const d = !l && s > 0 && !plan.droit && tablier(p.x, p.z, p.y); // montée par la rampe, elle suit la passerelle jusqu'au bout
  if (d) {
    const l = d.passerelle, q = l.lieu(Math.min(1, d.rang + 3 / l.points.length), borne(voie, -4, 4));
    v.etape = Math.round(l.de + (l.a - l.de) * d.rang);
    c.volant = borne(angle(q.x, q.z) * 1.8, -1, 1); c.gaz = +(vite < Math.max(16, plan.vite)); return;
  }
  let a = angleVers(ici + s * Math.round(vite * 0.12)), virage = Math.abs(angleVers(ici + s * (5 + Math.round(vite * 0.45))));
  if (plan.droit) { // là où je serai
    const q = corps.position, u = corps.velocity, t = Math.min(0.7, Math.hypot(q.x - p.x, q.z - p.z) / 30);
    a = angle(q.x + u.x * t, q.z + u.z * t); virage = Math.abs(a) - 0.4;
  }
  if ((v.recule -= dt) > 0) { c.frein = 1; c.volant = -Math.sign(a); return; }
  c.volant = borne(a * 1.8, -1, 1);
  c.frein = +((virage > 0.6 && vite > 17 * v.type.allure) || vite > plan.vite + 4);
  c.gaz = +(!c.frein && vite < plan.vite);
  v.bloquee = c.gaz && vite < 1 && v.haut.y > 0.3 ? v.bloquee + dt : 0;
  if (v.bloquee > 1.5) { v.recule = 1.2; v.bloquee = 0; }
}
function encaisser(h, force, x, z) { // c'est elle qui m'a foncé dessus : je pars en glissade
  const { v } = h, u = corps.velocity, w = corps.angularVelocity, r = h.point.vsub(corps.position);
  const lance = Math.min(9, force * 0.45 * Math.sqrt(v.type.masse / moi.profil.masse)) * R.brutalite * D.brutalite;
  u.x -= x * lance; u.z -= z * lance; u.y += lance * 0.12;
  w.y += borne((r.x * z - r.z * x) * lance * 0.12, -1.6, 1.6);
  moi.travers = Math.max(moi.travers, 0.7); moi.avantDV.copy(u);
  choc(force * 0.7, 0, true);
  for (let i = 0; i < force; i++) jeter(h.point, [u.x * 0.5 + hasard(6), hasard(3) + 4, u.z * 0.5 + hasard(6)], '#ffb02e', 0.1, 0.6);
  v.affront += 0.15;
  v.humeur = Math.min(v.humeur, 0.6); // le coup est porté, elle se dégage avant de revenir
  blesser(v, force * 0.4); abimer(force * 0.007 * R.fragilite / Math.sqrt(moi.profil.masse));
}
function ecraser(v, force) { // je l'ai envoyée dans un mur
  const p = v.corps.position; v.ecrasee = monde.time; Object.assign(v.coup, { force: force * 1.3, t: monde.time });
  gagner('ecrase', undefined, undefined, 'Écrasée');
  for (let i = 0; i < force * 1.5; i++) jeter(p, [hasard(9), hasard(4) + 5, hasard(9)], i % 3 ? '#ffb02e' : v.type.couleur, i % 3 ? 0.1 : 0.25, 0.8);
  if (force > 9) etat.lenteur = Math.max(etat.lenteur, force * 0.01 * R.ralenti);
  blesser(v, force * R.ecrasement);
}
function frotter(dt) { // pousser une voiture gaz ouverts l'use petit à petit, et bien plus vite si elle est coincée contre un mur
  if (!cmd.gaz || corps.velocity.length() < 4) return;
  for (const v of rivaux) if (!v.morte && monde.contacts.some(k => (k.bi === corps && k.bj === v.corps) || (k.bj === corps && k.bi === v.corps))) {
    v.colle += dt;
    if (v.colle > 1.2) v.humeur = Math.min(v.humeur, 0); // collée depuis trop longtemps : elle lâche prise
    v.heurte = Math.max(v.heurte, monde.time - 0.3); // à mon crédit
    if (Math.random() < dt * 40) jeter(corps.position.vadd(v.corps.position).scale(0.5), [hasard(4), 2 + hasard(2), hasard(4)], '#ffb02e', 0.1, 0.4);
    blesser(v, R.usure * dt * (monde.contacts.some(k => Math.abs(k.ni.y) < 0.5 && (k.bi === v.corps && solide(k.bj) || k.bj === v.corps && solide(k.bi))) ? 1 + 2 * R.ecrasement : 1));
  } else v.colle = Math.max(0, v.colle - dt);
}

function heurter(h) { // le joueur percute un adversaire : la physique a répondu, on en rajoute
  const { v } = h, a = corps.position, b = v.corps.position, dist = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  if (moi.bond || ['machoires', 'moisson', 'couperet', 'tourbillon', 'pietinement'].some(k => pouvoirs[k])) { dernierHeurt = v.heurte = monde.time; return; } // elle est prise, pas projetée
  const vers = [(b.x - a.x) / dist, (b.z - a.z) / dist], rel = [h.moi.x - h.elle.x, h.moi.z - h.elle.z];
  const force = Math.min(45, rel[0] * vers[0] + rel[1] * vers[1]);
  if (force < 3 || monde.time - v.heurte < 0.25) return;
  const mien = h.moi.x * vers[0] + h.moi.z * vers[1];
  dernierHeurt = v.heurte = monde.time; Object.assign(v.coup, { force, t: monde.time }); filmer(v, force);
  if (force - mien > mien * 1.3) return encaisser(h, force, ...vers);
  if (force > 5) { v.rancune = 12; v.humeur = Math.min(v.humeur, 1); }
  const n = Math.hypot(...rel), d = [vers[0] + rel[0] / n, vers[1] + rel[1] / n], l = Math.hypot(...d), x = d[0] / l, z = d[1] / l;
  const u = v.corps.velocity, w = v.corps.angularVelocity, { masse } = moi.profil, coup = moi.profil.coup * (pouvoirs.rage ? 2 : 1), lance = force * coup / Math.max(1, Math.sqrt(v.type.masse)); // les lourdes volent moins
  u.x += x * lance * R.projection; u.z += z * lance * R.projection; u.y += lance * R.soulevement;
  w.x += z * lance * R.culbute; w.z -= x * lance * R.culbute; // le toit part dans le sens du coup
  corps.velocity.lerp(h.moi, Math.min(0.95, R.percee * Math.sqrt(masse)), corps.velocity);
  moi.avantDV.copy(corps.velocity); v.avantDV.copy(u);
  choc(force * 0.7, 0, true);
  if (force > 7 && !v.morte) gagner('coup');
  if (force > 10) etat.lenteur = Math.max(etat.lenteur, force * 0.008 * R.ralenti);
  for (let i = 0; i < force; i++) jeter(h.point, [u.x * 0.5 + hasard(7), hasard(4) + 5, u.z * 0.5 + hasard(7)], i % 3 ? '#ffb02e' : v.type.couleur, i % 3 ? 0.1 : 0.22, 0.7);
  blesser(v, force * coup);
}
const parMoi = v => monde.time - v.heurte < 4; // ce qui lui arrive après mon coup est à mon crédit
const PIECES = [ // ce qu'une voiture perd : devant, derrière, à droite, à gauche. Par pièce : longueur, hauteur, épaisseur, place (en demi-caisses), sombre ou de sa couleur
  [[0.22, 0.3, 0.9, 1, 0, 0, 1], [0.9, 0.06, 0.8, 0.7, 0.5, 0], [0.14, 0.14, 0.14, 1, 0.1, 0.35, 1]],
  [[0.2, 0.28, 0.9, -1, 0, 0, 1], [0.7, 0.06, 0.8, -0.8, 0.5, 0]],
  [[1.1, 0.6, 0.07, 0, 0.2, 0.5], [0.3, 0.16, 0.12, 0.35, 0.5, 0.55, 1]],
  [[1.1, 0.6, 0.07, 0, 0.2, -0.5], [0.3, 0.16, 0.12, 0.35, 0.5, -0.55, 1]],
];
function perdre(v, de) { // une pièce s'arrache du côté du choc, ou à défaut là où il en reste
  const [l, , e] = v.profil.caisse, d = de ? [(de.x - v.lieu.x) * v.avant.x + (de.z - v.lieu.z) * v.avant.z, (de.x - v.lieu.x) * v.droite.x + (de.z - v.lieu.z) * v.droite.z] : [hasard(1), hasard(1)];
  const visee = Math.abs(d[0]) / l > Math.abs(d[1]) / e ? d[0] > 0 ? 0 : 1 : d[1] > 0 ? 2 : 3, face = [visee, 0, 1, 2, 3].find(f => !(v.perdu & 1 << f));
  if (face === undefined) return;
  v.perdu |= 1 << face; arracher(v, face);
  eparpiller(PIECES[face].map(([a, h, b, x, y, z, sombre]) => [a, h, face < 2 && b > 0.2 ? b * e : b, x * l / 2, y, z * e, sombre ? '#3a3634' : v.profil.couleur]), v.corps.position, v.corps.quaternion, v.corps.velocity, 0.5);
}
const SEUILS = [0.75, 0.5, 0.25]; // à chaque palier de vie franchi, une pièce
const casser = (v, avant, de) => { for (const s of SEUILS) if (avant > s && v.vie <= s && v.vie > 0) perdre(v, de); };
function blesser(v, degats) {
  if (v.morte) return;
  const avant = v.vie;
  v.vie -= degats / (R.solidite * D.solidite * v.type.solidite * (v === partie.proie && !grand(v) ? 1.6 : 1)) * (v.haut.y < 0.3 ? R.acharnement : 1);
  if (parMoi(v)) v.affront += avant - v.vie;
  if (v.vie <= 0) exploser(v); else casser(v, avant, monde.time - v.heurte < 0.5 ? corps.position : null);
}
function exploser(v) {
  const p = v.corps.position;
  v.vie = 0; v.morte = PAS;
  v.corps.velocity.y += 9;
  v.corps.angularVelocity.set(hasard(7), hasard(3), hasard(7));
  v.avantDV.copy(v.corps.velocity);
  calciner(v);
  const enDeux = v.tranchee || parMoi(v) && monde.time - v.coup.t < 0.3 && v.coup.force >= R.coupure; v.tranchee = false;
  if (enDeux) { // l'arrière part de son côté
    const [l] = v.profil.caisse, u = v.corps.velocity, recul = new Vector3().copy(v.avant).multiplyScalar(-l / 4); couper(v);
    v.arriere = { de: v, p: new Vector3().copy(p).add(recul), v: new Vector3(u.x * 0.4 - v.avant.x * 6 + hasard(3), 7 + Math.random() * 4, u.z * 0.4 - v.avant.z * 6 + hasard(3)), q: new Quaternion().copy(v.corps.quaternion),
      axe: new Vector3(hasard(1), hasard(0.6), hasard(1)).normalize(), tour: 9, r: 0.9, plat: 0.62, age: 0, couche: new Quaternion().setFromEuler(new Euler(Math.random() < 0.4 ? Math.PI : 0, Math.random() * 7, 0)) };
  }
  for (const r of v.vehicule.wheelInfos) if (morceaux.length < MORCEAUX) { // ses roues aussi
    const c = r.chassisConnectionPointLocal, u = v.corps.velocity, q = new Vector3(c.x, c.y - 0.3, c.z).applyQuaternion(v.corps.quaternion);
    morceaux.push({ roue: true, p: q.clone().add(p), v: new Vector3(u.x * 0.7 + q.x * 3 + hasard(3), 5 + Math.random() * 6, u.z * 0.7 + q.z * 3 + hasard(3)), q: new Quaternion().copy(v.corps.quaternion), axe: new Vector3(hasard(1), hasard(1), 2).normalize(), tour: 14,
      dim: new Vector3(1, 1, 1), r: 0.4, plat: 0.17, couche: new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0)), age: 0 });
  }
  for (let i = 0; i < 6; i++) bosseler(v, p.vadd(new C.Vec3(hasard(2), hasard(1), hasard(2))), 20);
  for (let i = 0; i < 24; i++) jeter(p, [hasard(13), 9 + hasard(7), hasard(13)], i % 2 ? '#1d1b1a' : v.type.couleur, i < 4 ? 0.7 : 0.3, 3);
  if (parMoi(v)) { const k = CARACTERES[v.type.caractere].prime ?? 1; partie.epaves.push(partie.duree); partie.coupee += +!!enDeux; partie.parBaril += +barile; gagner('explosion', R.gainExplosion * Math.min(k, 2), 200 * k + (enDeux ? 200 : 0), grand(v) ? v.type.nom : enDeux ? 'Coupée en deux' : k > 1 ? CARACTERES[v.type.caractere].nom : ''); etat.lenteur = Math.max(etat.lenteur, 0.6 * R.ralenti); }
  const mien = parMoi(v); if (mien) filmer(v, 30 + (monde.time - v.coup.t < 0.3 ? v.coup.force : 0) + (enDeux ? 20 : 0) + (grand(v) || v.rival ? 15 : 0));
  souffler(p, mien, grand(v) ? 1.8 : 1);
  if (!partie.garage && partie.mission?.type !== 'meute' && (mien || !grand(v) && !v.rival)) { v.vaincu = true; if (v.rival) toucherPrime(v); compterRivaux(v); } // une épave l'est pour de bon ; un chef et mon rival ne partent que de ma main
  if (v !== chef || !mien) return;
  if (partie.garage || progres.voitures.includes(v.type.nom) || v.type.trophee !== progres.circuit) return;
  progres.voitures.push(v.type.nom); garderProgres();
  annoncer(`${v.type.nom} est à toi !`, 1.6, true); [392, 523, 659, 784, 1047].forEach((hz, i) => note(hz, 0.35, 0.25, 'square', i * 0.1));
}
function toucherPrime(v) {
  const n = Math.round(prime(progres.rival, NIVEAUX[progres.niveau].gain) * R.primeRival);
  progres.credits += n; progres.rival = null; partie.rivalBattu = true; garderProgres();
  annoncer(`${v.type.surnom} est fini ! Prime : ${n} crédits`, 1.6, true); [392, 523, 659, 1047].forEach((hz, i) => note(hz, 0.3, 0.25, 'square', i * 0.09));
}
let barile = false; // ce qui explose en ce moment, c'est un baril qui l'a soufflé
const flamber = (p, taille) => { for (let i = 0; i < 40 * taille; i++) jeter(p, [hasard(9), 3 + hasard(5), hasard(9)], ['#ff5a1f', '#ffb02e', '#fff0b0'][i % 3], 0.8 * taille, 0.7, 0, 2); };
function souffler(p, mien, taille) { // voiture ou baril : le feu, le bruit, et tout ce qui est autour
  const loin = p.distanceTo(corps.position), large = Math.max(1, taille); // un gros souffle porte plus loin
  flamber(p, taille);
  etat.secousse = Math.max(etat.secousse, 1 / (1 + (loin / 40) ** 2));
  bruitDeChoc(taille / (1 + loin / 60), 1.7 * taille);
  for (const z of zombies) { // plus ils sont près, plus ça souffle
    const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz) || 1, k = (32 - 2.6 * d / large) / d;
    if (!z.vol && !z.prise && d < 10 * large) faucher(z, { x: dx * k, z: dz * k }, mien);
  }
  for (const c of colosses) if (Math.hypot(c.x - p.x, c.z - p.z) < 9 * large && Math.abs(c.y - p.y) < 6) frapper(c, 30 * taille, mien);
  for (const o of objets) if (o.type.casse && !o.casse && !o.meche && o.corps.position.distanceTo(p) < 7 * large) { o.meche = 0.08 + Math.random() * 0.15; o.mien = mien; }
  for (const v of voitures) {
    const d = v.corps.position.vsub(p), l = d.length();
    if (l < 0.1 || l > 9 * large || v.morte || (v === moi && pouvoirs.explosif)) continue;
    const k = (9 * large - l) / Math.max(1, v.corps.mass / 1000);
    v.corps.velocity.x += d.x / l * k; v.corps.velocity.z += d.z / l * k; v.corps.velocity.y += k * 0.7;
    if (v === moi) v.corps.velocity.y = Math.min(v.corps.velocity.y, 11); // plusieurs barils à la fois ne m'envoient pas dans la lune
    v.avantDV.copy(v.corps.velocity);
    if (v !== moi) { if (mien) v.heurte = monde.time; blesser(v, k * 6 * taille); }
  }
}
function renaitre(v, i, voie = hasard(4), vie = 1) { // sur la route, devant le joueur ; neuve, sauf si l'on dit ce qu'il lui reste de vie
  for (let k = 0; i === undefined && k < 12; k++) { // là où il n'y a personne
    const e = moi.etape + 70 + Math.round(Math.random() * 40), q = surRoute(e);
    if (k === 11 || rivaux.every(a => a === v || Math.hypot(a.corps.position.x - q.x, a.corps.position.z - q.z) > 14) && libre(v, q.x, q.z, sol(q.x, q.z), capRoute(e))) i = e;
  }
  surLaRoute(v, i, voie);
  v.vie = vie; v.morte = 0; v.vaincu = v.plate = false; v.heurte = -9; v.attaque = false; v.sensRoute = 1; v.rancune = v.calee = v.feu = v.actif = 0; v.repit = R.pouvoirChef / 2; v.humeur = Math.random() * 4;
  if (vie === 1) { v.perdu = 0; v.arriere = null; refaire(v); if (v.rival && progres.rival) { v.perdu = progres.rival.perdu; for (let f = 0; f < 4; f++) if (v.perdu & 1 << f) arracher(v, f); } } // mon rival porte encore ses marques
}

// ---------- Zombies : des hordes de corps solides, faits de six membres ; quelques isolés sont enragés ----------
const MEMBRES = ZOMBIES.errant.blocs;
const TAILLE = 1.15, MILIEU = 1.05, TROUPE = 150, zombies = [], horde = { x: 0, z: 0, reste: 0 };
const corpsDe = {}, attente = {}; // par genre : ses morceaux, et quand il peut revenir
for (const [g, k] of Object.entries(ZOMBIES)) if (g !== 'colosse') {
  const teinter = new Color(...k.teinte);
  corpsDe[g] = [...MEMBRES.map(b => [...b.slice(0, 6), '#' + new Color(b[6]).multiply(teinter).getHexString()]), ...k.plus ?? []];
}
const hausse = z => ZOMBIES[z.genre].taille ?? 1;
const PRISES = [[2.1, -0.35, -0.5, Math.PI], [2.1, -0.35, 0.5, Math.PI], [0, -0.35, 1.3, Math.PI / 2], [0, -0.35, -1.3, -Math.PI / 2]]; // où les enragés s'accrochent : capot et portières

// Une boule de rayon r à la place p touche-t-elle la voiture v ? Rend la sortie la plus courte, ou null.
function toucher(v, p, r, debout) {
  const c = v.lieu, x = p.x - c.x, y = p.y - c.y, z = p.z - c.z;
  if (Math.abs(x) + Math.abs(z) > 5 || Math.abs(y) > 3.5) return null;
  const axes = [v.avant, v.haut, v.droite], ici = axes.map(a => x * a.x + y * a.y + z * a.z);
  for (const b of v.caisses) {
    let fond = Infinity, axe = 0, sens = 1;
    for (let k = 0; k < 3; k++) {
      const e = ici[k] - b[k], f = b[k + 3] + r - Math.abs(e);
      if (f <= 0) { fond = 0; break; }
      if (debout && k === 1) continue; // un corps debout est repoussé sur les côtés, pas vers le haut
      if (f < fond) { fond = f; axe = k; sens = Math.sign(e) || 1; }
    }
    if (fond > 0) return { fond, x: axes[axe].x * sens, y: axes[axe].y * sens, z: axes[axe].z * sens };
  }
  return null;
}

const meute = { x: 0, z: 0, reste: 0 }; // les grimpeurs chassent à quatre ou cinq
function lever(z) { // rejoint une horde, à bonne distance du joueur
  z.genre = 'errant'; z.prise = z.spectre = null; z.furie = 0; z.vu = false; z.bond = z.cible = null; z.repos = z.course = 0;
  for (const [g, k] of Object.entries(ZOMBIES)) { // d'abord ceux qui sortent du lot
    const la = zombies.filter(a => a !== z && a.genre === g).length, force = k.meute ? palier() < k.des ? 0 : Math.min(R[k.nombre], palier() > k.des ? 99 : 4) : combien(k.nombre, k.des);
    if (!k.nombre || monde.time < (attente[g] ?? 0) || la >= force) continue;
    if (k.meute) { if (!la) meute.reste = force; if (meute.reste-- <= 0) continue; } // elle vient d'un bloc, et seulement quand la précédente est finie
    let x = horde.x + hasard(horde.large * 0.6), y = horde.z + hasard(horde.large * 0.6);
    if (!k.enHorde) { // un isolé, au bord de la route
      const e = moi.etape + 40 + Math.floor(Math.random() * 90), q = surRoute(e), c = capRoute(e), cote = Math.sign(hasard(1)) * (9 + Math.random() * 14);
      x = q.x + Math.sin(c) * cote; y = q.z + Math.cos(c) * cote;
    }
    if (k.meute) { if (!la) { meute.x = x; meute.z = y; } x = meute.x + hasard(4); y = meute.z + hasard(4); z.repos = Math.random(); }
    Object.assign(z, { genre: g, x, z: y, y: k.enHorde ? horde.y : 0, chezX: x, chezZ: y, large: 12, cap: Math.random() * 7, phase: Math.random() * 7, vol: 0, pousse: 0, corps: null });
    return;
  }
  if (horde.reste-- <= 0) {
    const p = corps.position, coins = objets.filter(o => o.nom === 'horde' && Math.abs(Math.hypot(o.x - p.x, o.z - p.z) - 130) < 80);
    horde.y = 0; horde.large = 6;
    if (coins.length && Math.random() < 0.5) { const o = coins[Math.floor(Math.random() * coins.length)]; horde.x = o.x; horde.z = o.z; if (o.passerelle) { horde.y = o.y; horde.large = 3.5; } }
    else { // sinon au bord de la route, un peu plus loin
      const e = moi.etape + 28 + Math.floor(Math.random() * 50), q = surRoute(e), c = capRoute(e), cote = Math.sign(hasard(1)) * (13 + Math.random() * 9); // à l'écart, sinon la meute les fauche avant moi
      horde.x = q.x + Math.sin(c) * cote; horde.z = q.z + Math.cos(c) * cote;
    }
    horde.reste = 9;
  }
  Object.assign(z, { x: horde.x + hasard(horde.large), z: horde.z + hasard(horde.large), y: horde.y, chezX: horde.x, chezZ: horde.z, large: horde.large * 2, cap: Math.random() * 7, phase: Math.random() * 7, vol: 0, pousse: 0, corps: null });
}
// Trois effets selon la vitesse du coup : renversé d'un bloc, disloqué, ou pulvérisé.
function faucher(z, u, mien) {
  const loin = Math.hypot(z.x - corps.position.x, z.z - corps.position.z), vite = Math.hypot(u.x, u.z), kmh = vite * 3.6;
  if (z.spectre) { z.spectre = null; mien = false; } // déjà compté de son vivant
  const special = !!ZOMBIES[z.genre].plus, entier = kmh < R.vitesseEclat && !z.corps && !special;
  const f = entier ? 0.25 : borne(0.35 + (kmh - R.vitesseEclat) / 70, 0.35, 1.3); // violence : 1 vers 95 km/h
  if (!z.corps) attente[z.genre] = monde.time + (ZOMBIES[z.genre].attente ?? 0);
  const [fois, points, titre] = ZOMBIES[z.genre].prime ?? [1, 10, ''];
  if (mien && !z.corps && z.genre !== 'porteur') gagner('zombie', R.gainZombie * fois, points, titre);
  if (mien && pouvoirs.explosif) petards.push({ p: new C.Vec3(z.x, z.y + 1, z.z), t: 0.08 + Math.random() * 0.15 });
  bruitMou(f / (1 + loin / 15));
  z.vol = 0.001; z.prise = z.bond = z.cible = null;
  if (entier) {
    z.corps = {
      p: new Vector3(z.x, z.y + MILIEU, z.z), v: new Vector3(u.x * 1.1 + hasard(0.6), 1 + vite * 0.12, u.z * 1.1 + hasard(0.6)),
      q: new Quaternion().setFromAxisAngle(HAUT, z.cap), axe: new Vector3(-u.z, 0, u.x).normalize(), tour: 3 + vite * 0.25, // bascule vers le capot
      r: 0.42, plat: 0.24, couche: null, age: 0,
    };
    return;
  }
  const dresse = z.corps ? 0.3 : 1; // déjà à terre : les morceaux partent du sol
  z.corps = null;
  if (special) finir(z, mien);
  eparpiller(corpsDe[z.furie > monde.time ? 'enrage' : z.genre], z, new Quaternion().setFromAxisAngle(HAUT, z.cap), u, f, TAILLE * hausse(z), dresse, z.genre === 'gonfle' ? 99 : 6);
  for (let i = 0; i < 8 * f; i++) jeter({ x: z.x, y: z.y + 1.2 * dresse, z: z.z }, [u.x * 0.6 + hasard(5 * f), 3 * f + hasard(2), u.z * 0.6 + hasard(5 * f)], '#4c7a20', 0.16, 0.9);
}
function finir(z, mien) { // la dernière action de ceux qui portent quelque chose
  const ici = new C.Vec3(z.x, z.y + 1.2, z.z), d = ici.distanceTo(corps.position);
  if (z.genre === 'porteur') { if (mien) ouvrir({ rang: Math.random() < 0.4 ? 6 : Math.floor(Math.random() * 6) }); }
  else if (z.genre === 'kamikaze') petards.push({ p: ici, t: 0, taille: 1.1, mien: true, blesse: true });
  else if (z.genre === 'gonfle') {
    for (let i = 0; i < 34; i++) jeter(ici, [hasard(6), 1 + hasard(3), hasard(6)], ['#b5d83a', '#8fbf2a', '#d8ee6a'][i % 3], 0.9, 2.2, 0.05, 1.6);
    bruitMou(1.3 / (1 + d / 20));
    if (d < 9) etat.brume = Math.max(etat.brume, R.brouillard);
    for (const a of zombies) { const dx = a.x - z.x, dz = a.z - z.z, l = Math.hypot(dx, dz) || 1; if (a !== z && !a.vol && !a.prise && l < 6.5) faucher(a, { x: dx / l * 17, z: dz / l * 17 }, mien); }
  }
}
function eparpiller(blocs, base, q, u, f, taille = 1, dresse = 1, mous = 0) { // les « mous » premiers sont de la chair, dessinée ronde ; chaque bloc devient un vrai morceau
  const haut = Math.max(...blocs.map(b => b[4]));
  for (const [i, [l, h, e, x, y, z, couleur]] of blocs.entries()) {
    if (h > 20) continue; // le rayon du sablier n'est que de la lumière
    if (morceaux.length >= MORCEAUX) morceaux.shift();
    const elan = 1 + (R.ejection - 1) * f + hasard(0.3) * f, ecart = 1 + 3 * f;
    morceaux.push({
      p: new Vector3(x, y * dresse, z).multiplyScalar(taille).applyQuaternion(q).add(base),
      v: new Vector3(u.x * elan + hasard(ecart), (1 + y / haut * 4 + Math.random() * 3) * f, u.z * elan + hasard(ecart)), // le haut part plus haut
      q: new Quaternion().copy(q), axe: new Vector3(hasard(1), hasard(1), hasard(1)).normalize(), tour: (5 + Math.random() * 12) * f,
      dim: new Vector3(l, h, e).multiplyScalar(taille), r: (l + h + e) / 6 * taille, plat: Math.min(l, h, e) / 2 * taille,
      couche: new Quaternion().setFromEuler(new Euler(0, Math.random() * 7, h > l ? Math.PI / 2 : 0)), couleur, mou: i < mous, age: 0,
    });
  }
}
let tic = 0;
function animerZombies(dt) {
  while (zombies.length < R.nombre) { const z = {}; lever(z); zombies.push(z); }
  zombies.length = Math.min(zombies.length, R.nombre); tic++;
  const p = corps.position, n = zombies.length;
  for (let i = 0; i < n; i++) { // ils se bousculent au lieu de se superposer
    const a = zombies[i];
    if (!a.vol && !a.prise) for (let j = i + 1; j < n; j++) {
      const b = zombies[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (b.vol || b.prise || d2 > 0.8 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), k = (0.9 - d) / d / 2;
      a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
    }
  }
  zombies.forEach((z, i) => {
    if (z.corps) { // renversé : un seul bloc, qu'on peut encore éclater en repassant dessus
      const m = z.corps, u = corps.velocity;
      z.vol += dt;
      if (m.age > 0.6 && u.length() * 3.6 > R.vitesseEclat && toucher(moi, m.p, m.r)) { z.x = m.p.x; z.z = m.p.z; z.y = sol(z.x, z.z, m.p.y); faucher(z, u, true); }
      else { bouger(m, dt); if (m.age > R.dureeMorceaux) lever(z); }
    } else if (z.vol) { if ((z.vol += dt) > 3) lever(z); }
    else if (z.prise) mordre(z, dt);
    else if (z.bond) bondir(z, dt);
    else if (z.spectre) hanter(z, dt);
    else {
      const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz);
      if (d > 210) lever(z);
      // sans toi ils flânent autour de leur coin ; selon « reaction », ils te fuient ou t'attaquent
      let vise = Math.sin(monde.time * 0.25 + z.phase * 0.1 + i * 2.4) * 3 + i, allure = 1, vif = 1;
      if (Math.hypot(z.chezX - z.x, z.chezZ - z.z) > z.large) vise = Math.atan2(z.z - z.chezZ, z.chezX - z.x);
      const g = z.genre, enrage = g === 'enrage' || z.furie > monde.time, vite = Math.max(0.1, R.vitesseZombies), actif = !moi.morte && !partie.finie && Math.abs(p.y - z.y) < 4;
      if (g === 'traqueur') [vise, allure, vif] = traquer(z, d, dt, vise, actif);
      else if ((enrage || g === 'kamikaze') && d < (enrage ? 45 : 55) && actif) { // il coupe la trajectoire
        vise = Math.atan2(-(dz + corps.velocity.z * 0.5), dx + corps.velocity.x * 0.5); allure = (enrage ? R.vitesseEnrage : R.vitesseKamikaze) / vite; vif = 5;
        if (g === 'kamikaze' && (z.bip = (z.bip ?? 0) - dt) < 0) { z.bip = 0.08 + d / 90; note(1200, 0.05, 0.16 * (1.1 - d / 55), 'square'); }
        if (g === 'enrage' && d > 3 && d < 11 && (z.repos -= dt) <= 0 && corps.velocity.length() < R.lachePas / 3.6) { // ramassé, puis il saute
          const ou = PRISES.find(k => !zombies.some(a => a.prise === k || a.bond?.ou === k));
          if (ou) { z.phase = 1.5 * Math.PI; z.bond = { ou, t: 0, x: z.x, y: z.y, z: z.z }; z.cap = Math.atan2(-dz, dx); hurler(d); return; }
        }
      } else if (g === 'porteur' && d < 65) { // il détale en zigzag
        vise = Math.atan2(dz, -dx) + Math.sin(monde.time * 1.7 + i) * 0.7; allure = R.vitessePorteur / vite; vif = 4;
        if (!z.vu && d < 55) { z.vu = true; annoncer('Porteur de caisson !', 1); note(1568, 0.15, 0.15); note(2093, 0.2, 0.15, 'triangle', 0.12); }
      } else if (g === 'hurleur' && d < 60) { vise = Math.atan2(-dz, dx); allure = 0; vif = 4; crier(z, d, dt); }
      else if (g === 'gonfle') allure = 0.5;
      else if (R.reaction < 0 && d < -R.reaction * 35) { vise = Math.atan2(dz, -dx); allure = 2.6; vif = 8; }
      if (R.reaction > 0 && d < R.reaction * 70) { vise = Math.atan2(-dz, dx); vif = 2; }
      z.cap += Math.atan2(Math.sin(vise - z.cap), Math.cos(vise - z.cap)) * vers(vif, dt);
      const pas = R.vitesseZombies * allure * dt;
      z.x = borne(z.x + Math.cos(z.cap) * pas, -BORD, BORD); z.z = borne(z.z - Math.sin(z.cap) * pas, -BORD, BORD);
      if (d < 90 && (i + tic) % 4 === 0) for (const o of objets) if (o.corps && !o.casse) repousser(o, z, 0.4, true); // chacun son tour
      z.y = Math.max(sol(z.x, z.z, z.y), z.y - 9 * dt); // au bord d'une passerelle, il tombe
      z.pousse = Math.min(1, z.pousse + dt); z.phase += dt * Math.min(22, 2 + R.vitesseZombies * allure * 2.5);
      for (const v of voitures) {
        const h = toucher(v, { x: z.x, y: borne(v.lieu.y, z.y, z.y + 1.9 * hausse(z)), z: z.z }, ZOMBIES[g].large ?? 0.32, true);
        if (!h) continue;
        const u = v.corps.velocity, vite = u.length();
        if (g === 'kamikaze' || (g === 'porteur' && v === moi)) { faucher(z, u, v === moi || parMoi(v)); break; } // le moindre contact suffit
        const contre = Math.max(0, u.x * h.x + u.z * h.z); // à quelle vitesse la voiture lui rentre dedans
        if (g === 'traqueur' && contre < R.resisteTraqueur / 3.6) { // trop lent pour l'abattre : il tient bon, et il frappe
          z.x += h.x * h.fond; z.z += h.z * h.fond; u.x -= h.x * contre * 0.5; u.z -= h.z * contre * 0.5; v.avantDV.copy(u);
          if (z.repos <= 0 && !v.morte) cogner(z, v, h);
          continue;
        }
        const ou = g === 'enrage' && v === moi && !moi.morte && !partie.finie && vite < R.lachePas / 3.6 && PRISES.find(k => !zombies.some(a => a.prise === k || a.bond?.ou === k));
        if (ou) { agripper(z, ou); break; }
        if (enrage && v === moi && vite < 4) abimer(R.morsure / 200 * dt); // la horde en furie tape sur la tôle
        if (vite > R.vitesseRenverse / 3.6) {
          faucher(z, u, v === moi || parMoi(v));
          // la voiture encaisse le poids du corps, là où il a tapé
          const k = Math.min(0.5, R.masseZombie * (g === 'traqueur' ? 6 : 1) / v.corps.mass), recul = new C.Vec3(-u.x * k * v.corps.mass, 0, -u.z * k * v.corps.mass);
          v.corps.applyImpulse(recul, new C.Vec3((z.x - v.corps.position.x) * 0.5, 0.3, (z.z - v.corps.position.z) * 0.5));
          v.avantDV.copy(u);
          if (v === moi) { etat.secousse = Math.min(1, Math.max(etat.secousse, 0.15 + vite / 55)); }
          break;
        }
        // trop lent pour l'éclater : il fait obstacle, on le pousse
        z.x += h.x * h.fond; z.z += h.z * h.fond;
        if (contre > 0) { const k = contre * Math.min(1, R.masseZombie / v.corps.mass * dt * 60); u.x -= h.x * k; u.z -= h.z * k; }
      }
    }
  });
  etat.brume = Math.max(0, etat.brume - dt);
  moi.mordue = zombies.reduce((k, z) => k + !!z.prise, 0);
}
const hurler = d => { const v = 0.3 / (1 + d / 20); note(1180, 0.5, v, 'sawtooth'); note(1420, 0.35, v * 0.8, 'sawtooth', 0.07); note(760, 0.5, v * 0.7, 'square', 0.16); }; // le cri du grimpeur
function bondir(z, dt) { // un saut d'une demi-seconde vers sa prise ; elle bouge, il la suit
  const b = z.bond, k = b.t += dt / 0.55, q = lieuPrise(b.ou, 0);
  pied.set(q[0], q[1], q[2]).applyMatrix4(pose.compose(grandeur.copy(moi.lieu), giration.copy(moi.tourne), UN));
  z.x = b.x + (pied.x - b.x) * k; z.z = b.z + (pied.z - b.z) * k; z.y = b.y + (pied.y - b.y) * k + 7 * k * (1 - k);
  if (k < 1) return;
  z.bond = null; z.repos = 2.5;
  if (Math.hypot(pied.x - b.x, pied.z - b.z) < 20 && !moi.morte && !partie.finie && corps.velocity.length() < R.lachePas / 3.6) agripper(z, b.ou);
}
function agripper(z, ou) {
  z.prise = ou; z.tient = 1; z.pousse = 1; z.monte = 0; z.phase = 0;
  if (!moi.mordue) annoncer('Grimpeur ! Dérape ou saute', 1);
  hurler(0); bruitDeChoc(0.4, 0, true); etat.secousse = Math.max(etat.secousse, 0.45);
}
// Accroché, il rampe : du pare-chocs vers le pare-brise, ou du bas de la portière vers le toit
const lieuPrise = ([x, y, z, cap], monte) => { const k = Math.min(1, monte); return x ? [x + 0.25 - 0.95 * k, y - 0.25 + 0.6 * k, z, cap] : [x, y - 0.3 + 0.6 * k, z * (1.12 - 0.17 * k), cap]; };
function traquer(z, d, dt, flaner, actif) { // il repère une voiture, gronde, puis ne la lâche plus tant qu'elle reste dans les parages
  const rayon = R.rayonTraque, loin = v => Math.hypot(v.lieu.x - z.x, v.lieu.z - z.z), vite = Math.max(0.1, R.vitesseZombies), { cible } = z;
  z.repos -= dt;
  if (cible && (cible.morte || cible.absente || loin(cible) > rayon * 1.5 || (cible === moi && !actif))) { z.cible = null; z.course = 0; z.chezX = z.x; z.chezZ = z.z; }
  if (!z.cible && z.repos <= 0 && !partie.finie) {
    const proie = actif && d < rayon ? moi : rivaux.find(v => !v.morte && loin(v) < rayon * 0.4);
    if (proie) {
      z.cible = proie; z.repos = 0.7; z.course = 0;
      if (proie === moi || d < 80) { onde(z, '#ff5a2b'); const v = 0.5 / (1 + d / 40); note(70, 0.8, v, 'sawtooth'); note(93, 0.7, v, 'sawtooth', 0.05); note(52, 0.9, v, 'square', 0.1); }
      if (proie === moi) annoncer('Un traqueur te chasse !', 1.1);
    }
  }
  const c = z.cible; if (!c) return [flaner, 0.8, 1];
  const l = loin(c), t = Math.min(0.9, l / 30), u = c.corps.velocity, vise = Math.atan2(-(c.lieu.z + u.z * t - z.z), c.lieu.x + u.x * t - z.x);
  if (c === moi && (z.bip = (z.bip ?? 0) - dt) < 0) { z.bip = 0.25 + l / 90; const v = 0.5 * (1.1 - Math.min(1, l / rayon)); note(58, 0.16, v, 'sine'); note(46, 0.2, v, 'sine', 0.12); } // ses pas, de plus en plus près
  if (z.repos > 0) return [vise, 0, 6];
  z.course = Math.min(1, z.course + dt / 1.4);
  return [vise, R.vitesseTraqueur * (0.35 + 0.65 * z.course) / vite, 3.2]; // il tourne moins bien que toi
}
function cogner(z, v, h) { // le coup du traqueur : la voiture part de côté
  const u = v.corps.velocity, k = 8 / Math.sqrt(v.corps.mass / 1000); z.repos = 1.5; z.course = 0;
  u.x -= h.x * k; u.z -= h.z * k; u.y += 2.5; v.corps.angularVelocity.y += (Math.random() < 0.5 ? -1 : 1) * 2.2; v.avantDV.copy(u);
  bosseler(v, new C.Vec3(z.x, z.y + 1.5, z.z), 20);
  for (let i = 0; i < 14; i++) jeter({ x: z.x, y: z.y + 1.8, z: z.z }, [u.x + hasard(6), 3 + hasard(3), u.z + hasard(6)], i % 2 ? '#ffb02e' : v.profil.couleur, 0.18, 0.6);
  if (v !== moi) { blesser(v, 30); return; }
  v.travers = Math.max(v.travers, 0.5); choc(12, 0, true); etat.secousse = 1; note(65, 0.4, 0.4, 'square'); abimer(R.coupTraqueur / 100);
}
function crier(z, d, dt) { // la horde alentour devient enragée tant qu'il tient debout
  for (const a of zombies) if (a.genre === 'errant' && !a.vol && Math.hypot(a.x - z.x, a.z - z.z) < 22) a.furie = monde.time + 0.6;
  if ((z.cri = (z.cri ?? 0) - dt) > 0) return;
  z.cri = 0.9;
  onde(z);
  const v = 0.22 / (1 + d / 25); note(620, 0.5, v, 'sawtooth'); note(655, 0.5, v, 'sawtooth'); note(930, 0.35, v * 0.6, 'sawtooth', 0.1);
}
function renaitreAilleurs() { // en Survie, au calme, loin des adversaires mais toujours avant la porte à passer ; contre la montre, juste un peu en arrière
  let ou = moi.etape - 20;
  if (partie.survie) for (let k = 0, mieux = -1; k < 24; k++) {
    const e = indicePorte(partie.prochaine) - 12 - Math.floor(Math.random() * route.length / 2), q = surRoute(e);
    const calme = Math.min(150, Math.hypot(q.x - corps.position.x, q.z - corps.position.z), ...rivaux.filter(v => !v.morte).map(v => Math.hypot(v.corps.position.x - q.x, v.corps.position.z - q.z)));
    if (calme > mieux) { mieux = calme; ou = e; }
  }
  reparer(); surRouteLibre(moi, ou);
  regarder(capRoute(moi.etape)); relire(); note(440, 0.15, 0.2); note(660, 0.3, 0.2, 'triangle', 0.12);
}
let chocVu = 0;
function mordre(z, dt) { // accroché à ma voiture : il l'alourdit et l'abîme ; une glissade, un vol, une figure ou un gros choc le décroche
  const u = corps.velocity;
  z.monte += dt / 1.1;
  const q = lieuPrise(z.prise, z.monte); pied.set(q[0], q[1], q[2]).applyMatrix4(pose.compose(grandeur.copy(moi.lieu), giration.copy(moi.tourne), UN)); z.x = pied.x; z.y = pied.y; z.z = pied.z;
  const coups = Math.floor(z.phase / Math.PI - 0.5); z.phase += dt * 7; z.cap = Math.atan2(-avant.z, avant.x) + z.prise[3];
  z.tient -= dt * ((moi.glisse > 3.5 ? moi.glisse / 5 : 0) + (moi.figure ? 5 : moi.tempsAir > 0.25 ? 1.6 : 0)) + (etat.chocs !== chocVu && etat.secousse > 0.6 ? 0.5 : 0);
  if (zombies.findLast(a => a.prise) === z) chocVu = etat.chocs;
  if (moi.morte || partie.finie || z.tient <= 0) {
    const s = z.prise[2] > 1 ? 1 : z.prise[2] < -1 ? -1 : Math.sign(hasard(1)), d = moi.droite;
    faucher(z, { x: u.x + d.x * s * 14, z: u.z + d.z * s * 14 }, z.tient <= 0); return;
  }
  if (z.monte < 1 || Math.floor(z.phase / Math.PI - 0.5) === coups) return;
  abimer(R.morsure / 100 * Math.PI / 7); // arrivé en haut, il martèle, un bras après l'autre : chaque bras qui s'abat blesse
  bruitDeChoc(0.25, 0, true); etat.secousse = Math.max(etat.secousse, 0.3); if (Math.random() < 0.15) hurler(3);
  for (let i = 0; i < 9; i++) jeter({ x: z.x, y: z.y + 1, z: z.z }, [u.x + hasard(4), 3 + hasard(2), u.z + hasard(4)], i % 2 ? '#ffb02e' : '#dfe8ee', 0.12, 0.5);
}

// ---------- Ma voiture : chocs, coups et zombies dangereux l'abîment ; à zéro, elle explose et renaît plus loin ----------
function abimer(k) {
  if (moi.morte || partie.finie || partie.edition || partie.garage || monde.time < moi.abri) return;
  const avant = moi.vie;
  moi.vie -= k * moi.profil.degats * D.degats * (partie.mission?.type === 'meute' ? 0.6 : 1) * (partie.survie ? 1 + partie.duree / 300 * R.durcissement : 1); // en Survie, ça se corse
  casser(moi, avant, null);
  if (moi.vie > 0) return;
  const p = corps.position;
  moi.vie = 0; moi.morte = PAS; moi.figure = null; moi.figures.length = 0;
  souffler(p, true, 1);
  corps.velocity.y += 8; corps.angularVelocity.set(hasard(6), hasard(3), hasard(6)); moi.avantDV.copy(corps.velocity);
  calciner(moi);
  partie.detruite++; partie.combo = 0; etat.lenteur = 0.7;
  if (partie.mission?.type === 'meute') terminer(partie.mission.perdu);
  else if (!partie.survie) { partie.chrono = Math.max(0.1, partie.chrono - (R.depart ? R.prixEpave : 0)); annoncer('Détruite', 1.5); }
  else if (--partie.vies > 0) annoncer(`Détruite, encore ${partie.vies} vie${partie.vies > 1 ? 's' : ''}`, 1.5);
  else terminer('Plus de vies');
}
function reparer() { // comme neuve, sans bouger
  moi.vie = 1; moi.morte = moi.feu = moi.perdu = 0;
  refaire(moi);
}

// ---------- Colosses : ils marchent vers moi, lèvent les bras, et écrasent ce qui est devant eux ----------
const GEANT = ZOMBIES.colosse, colosses = [];
const PORTEE = 2.6, ECRASE = 4.2; // le coup tombe à cette distance devant lui, sur ce rayon
for (let i = 0; i < 4; i++) {
  const c = { x: 0, y: -100, z: 0, cap: 0, vie: 1, bras: 0, etat: 'absent', t: 0, coup: -9, corps: new C.Body({ mass: 0, type: C.Body.KINEMATIC, shape: new C.Box(new C.Vec3(0.85, 1.7, 1.25)) }) };
  c.corps.position.set(0, -100, 0); monde.addBody(c.corps);
  c.corps.addEventListener('collide', e => {
    const force = Math.abs(e.contact.getImpactVelocityAlongNormal()), v = voitures.find(v => v.corps === e.body);
    if (!v || force < 5 || monde.time - c.coup < 0.4) return;
    c.coup = monde.time; c.recu = { v, force: force * Math.sqrt(v === moi ? moi.profil.masse * moi.profil.coup : v.type.masse), u: v.corps.velocity.clone() };
  });
  colosses.push(c);
}
function frapper(c, degats, mien) { // un coup de pare-chocs ou une explosion
  if (c.etat === 'absent') return;
  c.vie -= degats / R.vieColosse;
  for (let i = 0; i < 14; i++) jeter({ x: c.x, y: c.y + 1.8, z: c.z }, [hasard(7), 3 + hasard(3), hasard(7)], i % 2 ? '#4c7a20' : '#7db942', 0.25, 1);
  if (c.vie > 0) return;
  eparpiller([...GEANT.blocs, ...GEANT.bras.map(b => [...b.slice(0, 4), b[4] + 2.8, ...b.slice(5)])], new Vector3(c.x, c.y, c.z), giration.setFromAxisAngle(HAUT, c.cap), { x: Math.cos(c.cap) * -6, z: Math.sin(c.cap) * 6 }, 1, 1, 1, 99);
  bruitMou(1.3); bruitDeChoc(0.6, 0.6); renvoyer(c, 20);
  if (mien) { gagner('colosse', undefined, undefined, 'Colosse'); etat.lenteur = Math.max(etat.lenteur, 0.6 * R.ralenti); }
}
function renvoyer(c, attend) { c.etat = 'absent'; c.t = attend; c.y = -100; c.corps.position.set(0, -100, 0); c.corps.aabbNeedsUpdate = true; c.recu = null; }
function animerColosses(dt) {
  const p = corps.position, actif = !partie.edition && !partie.garage;
  colosses.forEach((c, i) => {
    if (c.recu) { // il encaisse ; s'il cède, la voiture passe au travers
      const { v, force, u } = c.recu; c.recu = null; frapper(c, force, v === moi || parMoi(v));
      if (c.etat === 'absent') { v.corps.velocity.set(u.x * 0.6, v.corps.velocity.y, u.z * 0.6); v.avantDV.copy(v.corps.velocity); }
      else if (v === moi) { choc(force * 0.6); if (c.etat === 'marche') c.repos = 0.8; } // sonné un instant : le temps de reculer
    }
    if (!actif || i >= combien('colosses', GEANT.des)) { if (c.etat !== 'absent') renvoyer(c, 5); }
    else if (c.etat === 'absent') {
      if (partie.lancee && (c.t -= dt) <= 0) { // au bord de la route, assez loin devant
        const e = moi.etape + 55 + Math.floor(Math.random() * 60), q = surRoute(e), cap = capRoute(e), cote = Math.sign(hasard(1)) * (4 + Math.random() * 6);
        Object.assign(c, { x: q.x + Math.sin(cap) * cote, z: q.z + Math.cos(cap) * cote, cap: cap + Math.PI, vie: 1, etat: 'marche', repos: 1, bras: 0 });
      }
    } else {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), ecart = Math.atan2(-dz, dx) - c.cap, tour = Math.atan2(Math.sin(ecart), Math.cos(ecart)), haut = Math.abs(p.y - c.y) < 4;
      if (d > 230) { renvoyer(c, 3); return; }
      c.repos -= dt;
      const tourne = (vite) => { c.cap += borne(tour, -vite * dt, vite * dt); };
      if (c.etat === 'marche') {
        if (d < 80 && !moi.morte) { tourne(1.6); if (d > 3.5) { c.x += Math.cos(c.cap) * 1.3 * dt; c.z -= Math.sin(c.cap) * 1.3 * dt; c.pas = (c.pas ?? 0) + dt * 3.5; } }
        c.bras += (Math.sin((c.pas ?? 0)) * 0.12 + 0.25 - c.bras) * vers(6, dt);
        if (d < 9 && haut && Math.abs(tour) < 0.6 && c.repos < 0 && !moi.morte && !partie.finie) { c.etat = 'arme'; c.t = 0; note(70, R.armeColosse, 0.35, 'sawtooth'); note(74, R.armeColosse, 0.3, 'sawtooth'); }
      } else if (c.etat === 'arme') { // on a le temps de reculer
        c.t += dt; if (c.t < R.armeColosse * 0.6) tourne(0.7);
        c.bras += (2.8 - c.bras) * vers(5, dt);
        if (c.t > R.armeColosse) { c.etat = 'frappe'; c.t = 0; }
      } else {
        const avantCoup = c.t < 0.12; c.t += dt;
        c.bras += (0.75 - c.bras) * vers(30, dt);
        if (avantCoup && c.t >= 0.12) {
          const ici = new C.Vec3(c.x + Math.cos(c.cap) * PORTEE, 0, c.z - Math.sin(c.cap) * PORTEE); ici.y = sol(ici.x, ici.z);
          for (let k = 0; k < 40; k++) { const a = k / 40 * 2 * Math.PI; jeter(ici, [Math.cos(a) * 9, 2 + Math.random() * 4, Math.sin(a) * 9], k % 2 ? '#a89e90' : '#e6cb8f', 0.5, 0.7, 0.4, 1.5); }
          const loin = d < 4 ? 0 : d; etat.secousse = Math.max(etat.secousse, 1 / (1 + (loin / 15) ** 2)); bruitDeChoc(1 / (1 + loin / 30), 1);
          for (const v of voitures) {
            const l = v.corps.position.vsub(ici);
            if (v.morte || Math.abs(l.y) > 3.5 || Math.hypot(l.x, l.z) > ECRASE) continue;
            v.corps.velocity.y += 5; v.avantDV.copy(v.corps.velocity);
            if (v === moi) abimer(R.coupColosse / 100); else blesser(v, 999);
          }
        }
        if (c.t > 0.9) { c.etat = 'marche'; c.repos = 2.2; }
      }
      c.y = sol(c.x, c.z);
      c.corps.position.set(c.x, c.y + 1.7, c.z); c.corps.quaternion.setFromAxisAngle(HAUT, c.cap); c.corps.aabbNeedsUpdate = true;
    }
  });
}

// ---------- Morceaux : ils cognent le sol et les voitures, puis restent par terre ----------
const MORCEAUX = 480, morceaux = [], pose = new Matrix4(), giration = new Quaternion(), grandeur = new Vector3(), UN = new Vector3(1, 1, 1), pied = new Vector3();
function bouger(m, dt) {
  const { p, v } = m;
  m.age += dt;
  v.y -= pesanteur() * dt; p.addScaledVector(v, dt);
  if (v.x * v.x + v.z * v.z > 0.05) for (const o of murs) repousser(o, p, m.r, false, v);
  for (const a of voitures) {
    const h = a !== m.de && toucher(a, p, m.r);
    if (!h) continue;
    p.x += h.x * h.fond; p.y += h.y * h.fond; p.z += h.z * h.fond;
    const u = a.corps.velocity, choque = (v.x - u.x) * h.x + (v.y - u.y) * h.y + (v.z - u.z) * h.z;
    if (choque < 0) {
      v.x -= 1.35 * choque * h.x; v.y -= 1.35 * choque * h.y; v.z -= 1.35 * choque * h.z;
      if (choque < -3) { v.y += -choque * 0.2 * Math.random(); m.tour = Math.min(18, -choque * 0.7); if (a === moi) bruitSec(borne(-choque / 25, 0.1, 1)); }
    }
  }
  const pose = m.tour < 1.5, bas = sol(p.x, p.z, p.y) + (pose ? m.plat : Math.max(m.plat, m.r * 0.8));
  if (p.y < bas) {
    p.y = bas; v.y = v.y < -2 ? v.y * -0.4 : 0;
    const k = Math.exp(-5 * dt); v.x *= k; v.z *= k; m.tour *= Math.exp(-4 * dt);
    if (pose && !m.couche) { // s'allonge dans la direction où il est tombé
      pied.set(0, 1, 0).applyQuaternion(m.q);
      m.couche = new Quaternion().setFromEuler(new Euler(0, Math.atan2(pied.z, -pied.x), Math.PI / 2));
    }
    if (pose) m.q.slerp(m.couche, vers(14, dt));
  }
  if (!pose) m.q.premultiply(giration.setFromAxisAngle(m.axe, m.tour * dt));
}
function animerMorceaux(dt) {
  for (let i = morceaux.length - 1; i >= 0; i--) {
    if (morceaux[i].age > R.dureeMorceaux) morceaux.splice(i, 1); else bouger(morceaux[i], dt);
  }
  for (const v of rivaux) if (v.arriere) bouger(v.arriere, dt);
}

// ---------- Objets : une ligne de monde.js, un corps qui dort, un modèle partagé ----------
const objets = [], murs = [], rampes = [];
for (const t of Object.values(TYPES)) {
  t.eclats ??= t.blocs;
  t.milieu = t.masse ? t.blocs[0][1] / 2 + (t.blocs[0][4] - t.blocs[0][1] / 2) : 0; // un corps mobile tourne autour de son centre
}

const cle = l => JSON.stringify(l.slice(0, 5));
let ajouts = [], retraits = []; // ce que le joueur a changé dans l'éditeur, gardé sur son téléphone
const cleMonde = () => 'carnage-monde' + (CIRCUITS.indexOf(carte) || '');
let remplissage = [], surPasserelles = [];
function semer() { // arbres, caisses et barils semés par la graine, jamais sur la route ni sur un objet posé
  remplissage = surPasserelles = []; if (carte.arene) return; // tout y est posé à la main
  const a = hasardFixe(carte.graine * 31), l = [], arrondi = x => Math.round(x * 10) / 10;
  const degage = (x, z, d = 9) => passerelles.every(l => l.points.every(p => Math.hypot(p.x - x, p.z - z) > d) && Math.hypot(l.rampe.x + Math.cos(l.rampe.cap) * 9 - x, l.rampe.z - Math.sin(l.rampe.cap) * 9 - z) > 14);
  const libre = (x, z, d) => degage(x, z) && durs.every(([u, w]) => Math.hypot(u - x, w - z) > 6.5) && distPiste(x, z) > PISTE + 2.5 && pointRoute(x, z)[1] > d && Math.abs(x) < BORD - 5 && Math.abs(z) < BORD - 5 && carte.objets.every(o => Math.hypot(o[1] - x, o[2] - z) > (TYPES[o[0]].masse === 0 ? 20 : 7));
  const poser = (type, x, z, d, cap = 0, haut) => libre(x, z, d) && l.push([type, arrondi(x), arrondi(z), arrondi(cap), ...haut ? [haut] : []]);
  const b = hasardFixe(carte.graine * 17), durs = []; // de quoi écraser un adversaire au bord de la route, d'un côté puis de l'autre
  if (carte.ville) l.push(...loger(a, degage));
  else for (let i = 24, cote = 1; i < route.length - 10; i += 11 + Math.floor(b() * 7), cote = -cote) {
    const nom = carte.obstacles[Math.floor(b() * carte.obstacles.length)], p = route[i], c = capRoute(i), e = cote * (LARGE + { muret: 2, conteneur: 3.2, rocher: 3.6 }[nom]), x = p.x + Math.sin(c) * e, z = p.z + Math.cos(c) * e;
    if (poser(nom, x, z, LARGE + 1.2, nom === 'rocher' ? b() * 3 : c + hasardEntre(b, 0.15))) durs.push([x, z]);
  }
  for (let i = 0; i < route.length; i += 9) for (const cote of [-1, 1]) {
    const p = route[i], c = capRoute(i), e = cote * (12 + a() * 14), x = p.x + Math.sin(c) * e, z = p.z + Math.cos(c) * e, t = a();
    if (t < 0.5) carte.ville || poser('arbre', x, z, 11);
    else if (t < 0.6) { // une pile de caisses au bord de la route, parfois piégée
      const u = p.x + Math.sin(c) * cote * 9.5, w = p.z + Math.cos(c) * cote * 9.5, dx = Math.cos(c) * 1.5, dz = -Math.sin(c) * 1.5;
      poser('caisse', u, w, 9, c); poser('caisse', u + dx, w + dz, 9, c); poser('caisse', u + dx / 2, w + dz / 2, 9, c, 1.41);
      if (a() < 0.15) poser('baril', u - dx, w - dz, 9);
    }
  }
  if (!carte.ville) for (let i = 0; i < 45; i++) poser('arbre', (a() * 2 - 1) * BORD, (a() * 2 - 1) * BORD, 25);
  for (const { points, chemin } of pistes) if (chemin) for (const [nom, e, voie = 0] of chemin.butin ?? BUTIN) { // de quoi donner envie d'y aller
    const i = Math.round(e * (points.length - 2)), p = points[i], q = points[i + 1], c = Math.atan2(p.z - q.z, q.x - p.x);
    if (carte.ville && pointRoute(p.x, p.z)[1] < 30) continue;
    l.push([nom, arrondi(p.x + Math.sin(c) * voie), arrondi(p.z + Math.cos(c) * voie), Math.round(c * 100) / 100]);
  }
  remplissage = l;

  surPasserelles = passerelles.flatMap(l => [l.depart, ...l.bonus.map(([nom, e, voie, haut = 0]) => {
  const p = l.lieu(e, voie);
  return [nom, p.x, p.z, p.cap, p.y + haut - hauteur(p.x, p.z), l];
})]);
}
function charger(k) { // tout le monde change : route, relief, passerelles, objets
  for (const corps of decor) monde.removeBody(corps);
  carte = CIRCUITS[k]; const p = prets[k]; decor.length = 0;
  if (p) { for (const nom in LISTES) LISTES[nom].splice(0, Infinity, ...p[nom]); ({ PISTE, grille, remplissage, surPasserelles } = p); for (const corps of decor) monde.addBody(corps); }
  else { tracer(); baliser(); relever(); dresser(); planter(); terrasser(); daller(); semer(); prets[k] = { PISTE, grille, remplissage, surPasserelles }; for (const nom in LISTES) prets[k][nom] = [...LISTES[nom]]; }
  ajouts = []; retraits = [];
  try { ({ ajouts, retraits } = JSON.parse(memoire.lire(cleMonde())) ?? { ajouts, retraits }); } catch {}
  paysage();
}
// La ville : chaque pâté de maisons du plan (carte.ville) est un carré bordé de trottoirs, bâti face à la rue, avec des passages vers sa cour ; tout autour, une dernière rangée ferme la ville.
const TROTTOIR = 3.6;
const pate = (x, z) => { const m = carte.mailles, i = m.findIndex((g, k) => x >= g && x < m[k + 1]), j = m.findIndex((g, k) => z >= g && z < m[k + 1]); return carte.ville[j]?.[i]; }; // la lettre du pâté de maisons où l'on est
const dalle = (x, z) => 'TBC'.includes(pate(x, z) ?? 'M'); // béton plutôt que pelouse
function loger(a, degage) {
  const l = [], m = carte.mailles, pas = m[1] - m[0], lot = pas / 2 - LARGE - TROTTOIR, rond = (x, k = 10) => Math.round(x * k) / k;
  const poser = (nom, x, z, c = 0, marge = 2.4) => { // seulement si rien ne dépasse sur une rue, une passerelle ou un objet du circuit
    const [long, , creux] = TYPES[nom].blocs[0].map(t => t / 2), d = Math.hypot(long, creux), fixe = TYPES[nom].masse === 0;
    const coins = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1]].map(([u, w]) => [x + Math.cos(c) * u * long + Math.sin(c) * w * creux, z - Math.sin(c) * u * long + Math.cos(c) * w * creux]);
    if (coins.some(([u, w]) => Math.max(Math.abs(u), Math.abs(w)) > BORD - 6 || (marge > 0 && Math.min(pointRoute(u, w)[1], distPiste(u, w)) < LARGE + marge) || !degage(u, w, fixe ? 13 : 9))) return false;
    if (carte.objets.some(o => Math.hypot(o[1] - x, o[2] - z) < d + (TYPES[o[0]].masse === 0 ? 11 : 2))) return false;
    l.push([nom, rond(x), rond(z), rond(c, 100)]); return true;
  };
  const SENS = [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]; // vers la rue : x, z, et le cap de la façade
  const face = ([ex, ez, c], cx, cz, u, creux, nom) => poser(nom, cx + ex * (lot - creux) + ez * u, cz + ez * (lot - creux) - ex * u, c);
  const jardin = (s, cx, cz, u) => { if (face(s, cx, cz, u, 9.5, 'pavillon')) { const [ex, ez, c] = s; for (const [de, recul, nom] of [[9.6, 6, a() < 0.15 ? 'garee' : ''], [-8.6, 2.5, a() < 0.5 ? 'feuillu' : ''], [3, 19, a() < 0.5 ? 'feuillu' : '']]) if (nom) poser(nom, cx + ex * (lot - recul) + ez * (u + de), cz + ez * (lot - recul) - ex * (u + de), c + Math.PI / 2); } };
  carte.ville.forEach((rang, j) => [...rang].forEach((quoi, i) => {
    const cx = m[i] + pas / 2, cz = m[j] + pas / 2;
    SENS.forEach((s, k) => {
      const ici = k < 2 ? [-1.5, -0.5, 0.5, 1.5] : [-0.5, 0.5]; // les coins vont aux façades nord et sud
      if (quoi === 'T') ici.forEach(u => a() < 0.94 && face(s, cx, cz, u * 26, 8, a() < 0.45 ? 'tour' : 'immeuble'));
      if (quoi === 'M') ici.forEach(u => jardin(s, cx, cz, u * 24.5));
      if (quoi === 'B' && k !== 0) (k === 1 ? [-1, 0, 1] : [-0.1]).forEach(u => face(s, cx, cz, u * 33, 6, 'boutique'));
      if (quoi === 'P') for (let u = -4; u <= 4; u += 2) { face(s, cx, cz, u * 10, 3, 'feuillu'); if (Math.abs(u) === 2) face(s, cx, cz, u * 10 + 8, 1, 'muret'); }
    });
    if (quoi === 'B') for (const z of [2, 14, 30]) for (let x = -3; x <= 3; x++) if (x && a() < 0.4) poser('garee', cx + x * 6.5, cz + z, Math.PI / 2 + (a() < 0.5 ? Math.PI : 0));
    if (quoi === 'C') for (const u of [-1, 0, 1]) for (const w of [-1.1, -0.4, 0.4, 1.1]) poser(a() < 0.75 ? 'conteneur' : 'muret', cx + u * 30 + a() * 8 - 4, cz + w * 32, a() < 0.5 ? 0 : Math.PI / 2);
  }));
  for (const s of SENS) for (let u = -286; u <= 286; u += 26) { // l'autre côté des rues du bord
    const t = Math.round((u + 300) / pas - 0.5), [ex, ez, c] = s, rue = ex ? carte.ville[ex > 0 ? 4 - t : t]?.[ex > 0 ? 4 : 0] : carte.ville[ez > 0 ? 4 : 0][ez > 0 ? t : 4 - t], maison = rue === 'M', d = m.at(-1) + LARGE + TROTTOIR + (maison ? 9.5 : 7);
    poser(maison ? 'pavillon' : 'immeuble', ex * d + ez * u, ez * d - ex * u, c + Math.PI);
  }
  // le bord des trottoirs : lampadaires tournés vers la rue, voitures garées ; et dans les rues que la course ne prend pas, des travaux
  for (const { points, chemin } of pistes) if (chemin) for (let i = 7; i < points.length; i += 7) {
    const p = points[i], c = capPiste({ points }, i), cote = i % 28 < 14 ? 1 : -1, sur = e => [p.x + Math.sin(c) * e, p.z + Math.cos(c) * e];
    const loinDuCoin = m.every(g => Math.abs(p.x - g) < 1 || Math.abs(p.x - g) > 15) && m.every(g => Math.abs(p.z - g) < 1 || Math.abs(p.z - g) > 15);
    if (!loinDuCoin) continue;
    if (i % 14) poser('arbre', ...sur(cote * (LARGE + 1.6)), c + cote * Math.PI / 2, 1.2);
    if (a() < 0.22) poser('garee', ...sur(-cote * (LARGE - 1.1)), c + (a() < 0.5 ? Math.PI : 0), 0);
    if (a() < 0.13) { const [x, z] = sur(cote * (LARGE + 1.6)), u = Math.cos(c), w = -Math.sin(c); if (poser('caisse', x + u * 5, z + w * 5, c, 0.4)) { poser('caisse', x + u * 6.5, z + w * 6.5, c, 0.4); poser(a() < 0.3 ? 'baril' : 'caisse', x + u * 8.2, z + w * 8.2, c, 0.4); } }
    if (a() < 0.3 && pointRoute(p.x, p.z)[1] > 30) poser(a() < 0.6 ? 'muret' : 'conteneur', ...sur((a() < 0.5 ? 1 : -1) * (3.4 + a() * 2.4)), c + (a() < 0.5 ? 0 : 0.5), 0);
  }
  return l;
}
const liste = () => [...remplissage, ...carte.objets, ...surPasserelles, ...ajouts.filter(o => !carte.objets.some(b => cle(b) === cle(o)))].filter(o => !retraits.includes(cle(o)));

function asseoir(nom, x, z, cap, haut = 0) { // où et comment l'objet repose sur le relief
  const t = TYPES[nom], y = hauteur(x, z) + haut;
  const pente = t.rampe ? (hauteur(x + Math.cos(cap) * 13, z - Math.sin(cap) * 13) - y) / 13 : 0;
  const q = new C.Quaternion().setFromAxisAngle(HAUT, cap).mult(new C.Quaternion().setFromAxisAngle(DROITE, Math.atan(pente)));
  return { x, y, z, cap, pente, q };
}
function batir() { // remet tout en place, comme neuf
  for (const o of objets) if (o.corps && !o.casse) monde.removeBody(o.corps);
  objets.length = murs.length = rampes.length = 0;
  const compte = {};
  for (const l of liste()) {
    const [nom, x, z, cap = 0, haut = 0, passerelle] = l, type = TYPES[nom], o = { nom, type, ligne: l, passerelle, ...asseoir(nom, x, z, cap, haut), rang: compte[nom] = (compte[nom] ?? -1) + 1, casse: false };
    if (o.rang >= 200) continue;
    if (type.blocs.length) {
      o.corps = new C.Body({ mass: type.masse, sleepSpeedLimit: 0.6, sleepTimeLimit: 0.6, angularDamping: 0.2 });
      for (const [l, h, e, bx, by, bz, , a = 0] of type.blocs) o.corps.addShape(new C.Box(new C.Vec3(l / 2, h / 2, e / 2)), new C.Vec3(bx, by - type.milieu, bz), new C.Quaternion().setFromAxisAngle(DROITE, a));
      o.corps.position.set(x, o.y + type.milieu + (type.masse ? 0.02 : 0), z); o.corps.quaternion.copy(o.q);
      o.corps.aabbNeedsUpdate = true; // sinon les roues ne le voient pas
      if (type.casse) o.corps.addEventListener('collide', e => {
        const u = e.body.velocity, w = o.corps.velocity;
        if (Math.hypot(u.x - w.x, u.y - w.y, u.z - w.z) < type.casse || o.meche) return;
        const v = voitures.find(v => v.corps === e.body);
        o.meche = PAS; o.mien = v === moi || !!v && v !== moi && parMoi(v); o.elan = v ? u.clone() : w.clone();
      });
      monde.addBody(o.corps);
      if (type.masse) o.corps.sleep(); else { o.corps.dalle = true; (type.rampe ? rampes : murs).push(o); } // dalle : ignoré tant qu'aucune voiture n'est près
      [o.bl, o.bh, o.be] = type.blocs[0].map(k => k / 2); o.cy = type.blocs[0][4];
    }
    objets.push(o); montrer(o);
  }
  garnir(compte);
}
function garderMonde() { memoire.ecrire(cleMonde(), JSON.stringify({ ajouts, retraits })); batir(); }
function poserObjet(ligne) { ajouts.push(ligne); garderMonde(); }
function oterObjet(o) { if (ajouts.includes(o.ligne)) ajouts = ajouts.filter(l => l !== o.ligne); else retraits.push(cle(o.ligne)); garderMonde(); }
function repousser(o, p, r, debout, v) { // sort un zombie ou un morceau d'un bloc droit
  const c = o.corps.position, dx = p.x - c.x, dz = p.z - c.z, portee = o.bl + o.be + r;
  if (Math.abs(dx) > portee || Math.abs(dz) > portee || o.type.rampe) return;
  const k = Math.cos(o.cap), s = Math.sin(o.cap), a = dx * k - dz * s, b = dx * s + dz * k;
  const fa = o.bl + r - Math.abs(a), fb = o.be + r - Math.abs(b), fh = debout ? 9 : o.y + o.cy + o.bh + r - p.y;
  if (fa <= 0 || fb <= 0 || fh <= 0) return;
  if (fh < fa && fh < fb) { p.y += fh; if (v) { v.y = Math.abs(v.y) * 0.3; v.x *= 0.9; v.z *= 0.9; } return; } // posé sur le toit
  const ga = fa < fb ? fa * Math.sign(a) : 0, gb = fa < fb ? 0 : fb * Math.sign(b), x = ga * k + gb * s, z = -ga * s + gb * k;
  p.x += x; p.z += z;
  if (v) { const n = Math.hypot(x, z) || 1, vn = (v.x * x + v.z * z) / n; if (vn < 0) { v.x -= 1.4 * vn * x / n; v.z -= 1.4 * vn * z / n; } }
}
function briser(o) {
  o.casse = true; monde.removeBody(o.corps); montrer(o);
  const p = o.corps.position, u = o.elan ?? new C.Vec3(hasard(6), 0, hasard(6)), loin = p.distanceTo(corps.position);
  pied.set(0, -o.type.milieu, 0).applyQuaternion(o.corps.quaternion).add(p);
  eparpiller(o.nom === 'arbre' && carte.debris || o.type.eclats, pied.clone(), o.corps.quaternion, u, borne(u.length() / 28, 0.4, 1.2));
  if (o.mien) gagner('casse', o.type.prime[0] * R.gainCasse, o.type.prime[1]);
  if (o.type.explose) { barile = true; souffler(p, o.mien, o.type.explose); barile = false; }
  else bouffee(0.8 / (1 + loin / 20), 420, 0.16);
  for (const a of objets) if (a.corps && !a.casse && a.type.masse && a.corps.position.distanceTo(p) < 4) a.corps.wakeUp(); // rien ne flotte
}
function animerObjets(dt) {
  for (const o of objets) {
    if (o.casse) continue;
    if (!o.corps && o.type.prime) {
      const p = corps.position;
      if (Math.hypot(p.x - o.x, p.y - o.y - 1.5, p.z - o.z) < 3.6 && !partie.edition) {
        o.casse = true; eparpiller(o.type.eclats, o, new Quaternion(), corps.velocity, 0.8);
        if (o.nom === 'caisson') { montrer(o); ouvrir(o); return; }
        gagner('sablier'); note(1319, 0.4, 0.2); note(1760, 0.6, 0.2, 'triangle', 0.1);
      }
      montrer(o);
    } else if (o.meche) { if ((o.meche -= dt) <= 0) briser(o); }
    else if (o.type.masse && o.corps.sleepState !== C.Body.SLEEPING) montrer(o);
  }
}

// ---------- Caissons cachés : chacun donne un pouvoir ----------
const petards = []; // zombies explosifs : chaque corps saute un instant après l'autre
let tinte = 0;
function ouvrir(o) {
  const noms = Object.keys(POUVOIRS), k = noms[o.rang % noms.length], p = POUVOIRS[k], ici = corps.position;
  const fige = partie.survie || partie.mission; // rien ne rallonge une mission
  gagner('caisson', k === 'temps' && !fige ? R.tempsCaisson : 0, 100, fige && p.survie || p.nom);
  if (k === 'temps' && fige) reparer();
  [523, 659, 784, 1047].forEach((hz, i) => note(hz, 0.25, 0.2, 'square', i * 0.08));
  if (p.duree) {
    if (k === 'lourd' && !pouvoirs.lourd) { moi.leger = moi.profil; moi.profil = { ...moi.profil, masse: moi.profil.masse * 4, coup: moi.profil.coup * 2.5, terrain: 0 }; peser(); }
    pouvoirs[k] = p.duree * R.dureePouvoir;
  }
  if (k === 'seisme') {
    secouer(ici, 45, 11, p.couleur, 8);
  }
}
function secouer(ici, rayon, fort, couleur, degats, retourner) { // tout s'envole autour ; retourner : les voitures retombent sur le toit
  etat.secousse = 1; bruitDeChoc(1, 2);
  for (let i = 0; i < 90; i++) { const a = i / 90 * 2 * Math.PI, k = rayon * 0.71; jeter(ici, [Math.cos(a) * k, 2 + Math.random() * 3, Math.sin(a) * k], i % 2 ? '#e6cb8f' : couleur, 0.7, 0.9, 0.2, 1); }
  const pousser = (b, fort) => { const d = b.position.vsub(ici), l = d.length() || 1; if (l > rayon) return false; b.wakeUp(); b.velocity.x += d.x / l * fort; b.velocity.z += d.z / l * fort; b.velocity.y += fort; b.angularVelocity.set(hasard(4), hasard(2), hasard(4)); return true; };
  for (const v of rivaux) if (!v.morte && pousser(v.corps, fort)) {
    if (retourner) v.avant.scale(Math.sign(hasard(1)) * Math.PI * pesanteur() / (2 * fort) * 1.15, v.corps.angularVelocity);
    v.heurte = monde.time; v.avantDV.copy(v.corps.velocity); blesser(v, degats);
  }
  for (const b of objets) if (b.corps && !b.casse && b.type.masse) pousser(b.corps, fort * 0.8);
  for (const z of zombies) { const dx = z.x - ici.x, dz = z.z - ici.z, l = Math.hypot(dx, dz) || 1; if (!z.vol && l < rayon) faucher(z, { x: dx / l * 20, z: dz / l * 20 }, true); }
  for (const c of colosses) if (Math.hypot(c.x - ici.x, c.z - ici.z) < rayon) frapper(c, R.vieColosse * 0.6, true);
}
function peser() { corps.mass = 1000 * moi.profil.masse; corps.updateMassProperties(); }
function eteindre(k) {
  delete pouvoirs[k];
  if (k === 'lourd') { moi.profil = moi.leger; peser(); }
  if (k === 'cortege') dissoudre(moi);
  if (k === 'bond') moi.bond = null;
  if (k === 'pietinement') corps.collisionFilterMask = -1;
}
function animerPouvoirs(dt) {
  for (const k in pouvoirs) if ((pouvoirs[k] -= dt) <= 0) { eteindre(k); note(330, 0.2, 0.15); }
  if (pouvoirs.nitro) moi.turbo = Math.max(moi.turbo, 0.1);
  for (const p of petards) p.t -= dt;
  for (let n = 0; n < 2; n++) { const i = petards.findIndex(p => p.t <= 0);
    if (i < 0) break;
    const { p, taille = 0.3, mien = true, blesse } = petards.splice(i, 1)[0];
    souffler(p, mien, taille);
    if (blesse && !pouvoirs.explosif && p.distanceTo(corps.position) < 6.5) abimer(R.degatsKamikaze / 100);
  }
  // on ne le voit pas, mais on l'entend : le tintement s'accélère en approchant
  if ((tinte -= dt) > 0 || partie.edition || partie.garage) return;
  const d = Math.min(...objets.filter(o => o.nom === 'caisson' && !o.casse).map(o => Math.hypot(o.x - corps.position.x, o.z - corps.position.z)), Infinity);
  if (d < R.entendre) { note(1568, 0.12, 0.1 * (1.2 - d / R.entendre)); tinte = 0.2 + d / R.entendre; } else tinte = 0.3;
}

// ---------- Le pouvoir propre à chaque voiture : le mien se charge au score, celui du chef au temps. v : qui s'en sert, moi ou lui ----------
const flammes = []; // { x, y, z, reste, v }
const chargee = () => partie.jauge >= R.scoreSpecial;
function remplir(points) { // la jauge du pouvoir, par les points et par le temps ; rend vrai s'il devient prêt
  const k = moi.profil.special; if (!k || chargee()) return false;
  partie.jauge += points; if (!chargee()) return false;
  annoncer(`${SPECIAUX[k].nom} : prêt !`, 1.7); [523, 659, 784].forEach((hz, i) => note(hz, 0.3, 0.25, 'triangle', i * 0.1));
  return true;
}
function utiliser() { // le bouton ; rend vrai si c'est parti
  const k = moi.profil.special, p = corps.position;
  if (!k || !chargee() || pouvoirs[k] || moi.morte || partie.finie || partie.edition || partie.garage || partie.pause) return false;
  if ((k === 'bond' || k === 'onde') && (moi.haut.y < 0.3 || tablier(p.x, p.z, p.y, true))) { annoncer('Pas la place de sauter'); return false; } // rien n'est dépensé
  partie.jauge = 0; pouvoirs[k] = (SPECIAUX[k].duree ?? 4) * R.dureePouvoir;
  annoncer(SPECIAUX[k].nom + ' !', 1.6); lancer(moi, k);
  return true;
}
function lancer(v, k) {
  const p = v.corps.position, u = v.corps.velocity, couleur = SPECIAUX[k].couleur;
  onde(p, couleur); [196, 294, 392, 587].forEach((hz, i) => note(hz, 0.3, v === moi ? 0.25 : 0.15, 'sawtooth', i * 0.06));
  for (let i = 0; i < 24; i++) jeter(p, [u.x + hasard(8), 2 + hasard(4), u.z + hasard(8)], couleur, 0.35, 0.6, 0.2, 1);
  v.seme = v.pique = v.ronde = 0; v.proie = null;
  if (k === 'pietinement') corps.collisionFilterMask = ~RIVALE;
  if (k === 'bond') {
    const devant = a => { const d = a.corps.position.vsub(p), l = d.length(); return !a.morte && l > 5 && l < 75 && d.dot(v.avant) > l * 0.35 && !tablier(a.corps.position.x, a.corps.position.z, a.corps.position.y, true) ? l : Infinity; };
    const cible = rivaux.reduce((a, b) => devant(b) < devant(a) ? b : a), l = devant(cible);
    v.bond = { cible: l < 99 ? cible : null, but: p.vadd(v.avant.scale(38)), elan: Math.max(12, v.allure), reste: borne((l < 99 ? l : 38) / 26, 1.4, 2.1) };
    v.bond.but.y = sol(v.bond.but.x, v.bond.but.z, p.y); v.saute = true; v.abri = monde.time + v.bond.reste + 1.5; pouvoirs.bond = v.bond.reste + 0.5;
  }
  if (k === 'onde') { u.y = Math.max(u.y, 0) + 12; v.avantDV.copy(u); v.saute = true; v.chute = 0; v.abri = monde.time + 3; }
}
function aplatir(c) { // elle ne me renvoie pas en l'air
  c.heurte = monde.time; for (let i = 0; i < 8; i++) bosseler(c, c.corps.position.vadd(new C.Vec3(hasard(2), 1, hasard(1))), 20);
  if (grand(c)) return entamer(c, 0.35);
  exploser(c); c.plate = true; c.corps.velocity.y = -6; c.corps.angularVelocity.setZero(); c.avantDV.copy(c.corps.velocity);
}
const entamer = (c, part) => blesser(c, R.solidite * D.solidite * c.type.solidite * part); // un chef ne part pas d'un seul coup
const vueDe = (v, q) => { const d = q.vsub(v.corps.position); return [d.dot(v.avant), d.dot(v.haut), d.dot(v.droite)]; }; // vu de la voiture : devant, dessus, à droite
function intacte(v, geste) { // un coup spécial ne me coûte ni vitesse, ni tôle
  const u = v.corps.velocity.clone(), w = v.corps.angularVelocity.clone(); geste();
  v.corps.velocity.copy(u); v.corps.angularVelocity.copy(w); v.avantDV.copy(u);
}
function gueule(v, portee, cone) { // ce qui est devant le pare-chocs, jusqu'à « portee » mètres ; rend la distance à la bouche, ou l'infini
  const p = v.corps.position, f = v.avant, bouche = p.vadd(f.scale(v.profil.caisse[0] / 2 + 1));
  return [bouche, (x, y, z) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), d = Math.hypot(x - bouche.x, z - bouche.z); return l < portee && d < portee && Math.abs(y - p.y) < 5 && dx * f.x + dz * f.z > l * cone ? d : Infinity; }];
}
function filer(v, bouche, large, couleur) { // tout file vers la bouche
  const u = v.corps.velocity, a = Math.atan2(v.avant.z, v.avant.x) + hasard(large), l = 6 + Math.random() * 10, x = Math.cos(a) * l, z = Math.sin(a) * l;
  jeter({ x: bouche.x + x, y: bouche.y + 0.5 + hasard(1), z: bouche.z + z }, [u.x - x * 2.6, 0, u.z - z * 2.6], Math.random() < 0.5 ? couleur : '#e6cb8f', 0.3, 0.35, 0);
}
function tirer(v, a, bouche, d, force, dt) { // une voiture, vers la bouche
  const u = v.corps.velocity, w = a.corps.velocity, q = a.corps.position, k = vers(v === moi ? 6 : 1.5, dt), tire = Math.min(force, d * 3);
  w.x += (u.x + (bouche.x - q.x) / (d || 1) * tire - w.x) * k; w.z += (u.z + (bouche.z - q.z) / (d || 1) * tire - w.z) * k; a.avantDV.copy(w);
}
function happer(v, z, bouche, d, dt) { // un zombie, vers la bouche
  const u = v.corps.velocity;
  z.x += (bouche.x - z.x) / (d || 1) * Math.min(d, 16 * dt) + u.x * dt * 0.6; z.z += (bouche.z - z.z) / (d || 1) * Math.min(d, 16 * dt) + u.z * dt * 0.6;
}
const projeter = (a, x, y, z) => { a.corps.velocity.set(x, y, z); a.corps.angularVelocity.set(hasard(7), hasard(4), hasard(7)); a.avantDV.copy(a.corps.velocity); a.heurte = monde.time; };
// Ce que chaque pouvoir fait tant qu'il dure
const OEUVRES = {
  rage(v, dt) {
    const u = v.corps.velocity;
    if (Math.random() < dt * 90) jeter(v.corps.position.vadd(v.avant.scale(hasard(2))).vadd(v.droite.scale(hasard(1))), [u.x * 0.8, 3 + hasard(1), u.z * 0.8], Math.random() < 0.6 ? '#ff3b1f' : '#ffb02e', 0.35, 0.35, 0, 1);
  },
  bond(v, dt) { // en vol, elle suit sa proie
    const b = v.bond, p = v.corps.position, u = v.corps.velocity, c = b.cible, r = Math.max(0.08, b.reste -= dt);
    if (c && !c.morte) { b.but.copy(c.corps.position); b.vx = c.corps.velocity.x; b.vz = c.corps.velocity.z; } else b.vx = b.vz = 0;
    const dx = b.but.x + b.vx * r - p.x, dz = b.but.z + b.vz * r - p.z, l = Math.hypot(dx, dz) || 1, vite = Math.min(70, l / r);
    if (b.reste > 0.08 && !(b.reste < 0.3 && p.distanceTo(b.but) < 2.6)) { u.set(dx / l * vite, (b.but.y + 1 - p.y) / r + pesanteur() * r / 2, dz / l * vite); v.avantDV.copy(u); return; }
    const pris = c && !c.morte && p.distanceTo(c.corps.position) < 5.5;
    eteindre('bond'); u.set(v.avant.x * b.elan, 5, v.avant.z * b.elan); v.avantDV.copy(u);
    if (pris) { aplatir(c); v.corps.angularVelocity.setZero(); }
    secouer(p.clone(), 9, 5, SPECIAUX.bond.couleur, 6);
  },
  onde(v, dt) { // elle monte, puis s'abat
    const p = v.corps.position, u = v.corps.velocity; v.chute += dt;
    if (v.chute < 0.6) return;
    const bas = p.y - sol(p.x, p.z, p.y);
    if (!v.auSol && bas > 1.3 && v.chute < 2.5) { u.y = -26; v.avantDV.copy(u); return; }
    u.y = Math.max(u.y, 0); v.avantDV.copy(u);
    onde(p, SPECIAUX.onde.couleur); secouer(p.clone(), 25, 9, SPECIAUX.onde.couleur, 25, true); eteindre('onde');
    const la = p.vadd(v.avant.scale(-3)); la.y = sol(la.x, la.z, p.y) + 0.2; // le marteau touche le sol : gerbe d'étincelles et coup d'enclume
    for (let i = 0; i < 30; i++) jeter(la, [u.x * 0.4 + hasard(9), 3 + Math.random() * 7, u.z * 0.4 + hasard(9)], i % 3 ? '#ffb02e' : '#fff1c4', 0.2, 0.7, 0.9, 1);
    [1046, 1568, 2637].forEach((hz, i) => note(hz, 0.7 - i * 0.15, 0.12, 'triangle'));
  },
  arc(v, dt) {
    const p = v.corps.position, u = v.corps.velocity;
    const foudre = (x, y, z) => { for (let i = 0; i < 14; i++) { const k = i / 13; jeter({ x: p.x + (x - p.x) * k + hasard(0.4), y: p.y + (y - p.y) * k + 0.4 + hasard(0.4), z: p.z + (z - p.z) * k + hasard(0.4) }, [u.x * 0.7, 0, u.z * 0.7], i % 3 ? '#5fe3ff' : '#ffffff', 0.22, 0.22, 0); } };
    if (Math.random() < dt * 14) { const a = Math.random() * 7; foudre(p.x + Math.cos(a) * 4, p.y - 0.3, p.z + Math.sin(a) * 4); }
    for (const a of rivaux) {
      const q = a.corps.position;
      if (a.morte || a.calee > 0 || q.distanceTo(p) > 7.5) continue;
      foudre(q.x, q.y, q.z); a.calee = 3; a.travers = 1; a.heurte = monde.time; a.corps.angularVelocity.y = (Math.random() < 0.5 ? -1 : 1) * 9;
      note(90, 0.25, 0.3, 'sawtooth'); note(1400, 0.08, 0.2, 'square'); gagner('coup', undefined, undefined, 'Grillée'); blesser(a, 18);
    }
    for (const z of zombies) { const dx = z.x - p.x, dz = z.z - p.z, l = Math.hypot(dx, dz) || 1; if (!z.vol && l < 5.5 && Math.abs(z.y - p.y) < 4) { foudre(z.x, z.y + 1, z.z); faucher(z, { x: dx / l * 16, z: dz / l * 16 }, true); } }
    for (const c of colosses) if (Math.hypot(c.x - p.x, c.z - p.z) < 6.5) { if (Math.random() < dt * 8) foudre(c.x, c.y + 2, c.z); frapper(c, 25 * dt, true); }
  },
  machoires(v, dt) { // la bouche est devant le pare-chocs ; ce qui est pris est ramené vers elle
    const u = v.corps.velocity, f = v.avant, [bouche, prise] = gueule(v, 28, 0.5), mien = v === moi;
    if (Math.random() < dt * 110) filer(v, bouche, 0.8, '#c8d84a');
    for (const a of mien ? rivaux : [moi]) {
      const q = a.corps.position, d = a.morte ? Infinity : prise(q.x, q.y, q.z);
      if (d > 28) continue;
      tirer(v, a, bouche, d, mien ? 18 : 9, dt);
      if (d > 4.2) continue;
      if (Math.random() < dt * 60) jeter(bouche, [u.x + hasard(7), 4 + hasard(3), u.z + hasard(7)], Math.random() < 0.6 ? '#ffb02e' : a.profil.couleur, 0.2, 0.6);
      if (Math.random() < dt * 7) { bosseler(a, bouche, 14); bruitDeChoc(0.5, 0, true); }
      if (mien) { a.heurte = monde.time; blesser(a, 70 * dt); if (a.morte) moi.vie = Math.min(1, moi.vie + 0.1); } else abimer(0.1 * dt);
    }
    if (mien) for (const z of zombies) {
      const d = z.vol || z.prise ? Infinity : prise(z.x, z.y, z.z);
      if (d > 28) continue;
      happer(v, z, bouche, d, dt);
      if (d < 2.4) { faucher(z, { x: u.x + f.x * 9 + hasard(6), z: u.z + f.z * 9 + hasard(6) }, true); moi.vie = Math.min(1, moi.vie + 0.02); }
    }
  },
  moisson(v, dt) { // plus large que les mâchoires ; les voitures passent par-dessus, les os sortent derrière
    const u = v.corps.velocity, f = v.avant, [bouche, prise] = gueule(v, 36, 0.3), sortie = v.corps.position.vsub(f.scale(3)).vadd(v.haut.scale(1.3));
    if (Math.random() < dt * 130) filer(v, bouche, 1.2, '#ffc861');
    for (const a of rivaux) {
      const q = a.corps.position, d = a.morte || monde.time < a.fauchee ? Infinity : prise(q.x, q.y, q.z);
      if (d > 36) continue;
      tirer(v, a, bouche, d, 20, dt);
      if (d > 4) continue;
      intacte(v, () => { bosseler(a, bouche, 18); projeter(a, u.x * 0.45 - f.x * 5, 15, u.z * 0.45 - f.z * 5); if (grand(a)) entamer(a, 0.15); else blesser(a, 75); });
      a.fauchee = monde.time + 1.6; bruitDeChoc(0.8, 0, true); gagner('coup', undefined, undefined, 'Fauchée');
      for (let i = 0; i < 16; i++) jeter(bouche, [u.x + hasard(8), 5 + hasard(4), u.z + hasard(8)], i % 2 ? '#ffb02e' : a.profil.couleur, 0.22, 0.7);
    }
    for (const z of zombies) {
      const d = z.vol || z.prise ? Infinity : prise(z.x, z.y, z.z);
      if (d > 36) continue;
      happer(v, z, bouche, d, dt);
      if (d > 2.8) continue;
      faucher(z, { x: u.x + f.x * 6 + hasard(6), z: u.z + f.z * 6 + hasard(6) }, true); v.vie = Math.min(1, v.vie + 0.03);
      for (let i = 0; i < 7; i++) jeter(sortie, [u.x * 0.3 - f.x * 9 + hasard(3), 3 + hasard(3), u.z * 0.3 - f.z * 9 + hasard(3)], '#e9ddbf', 0.2, 1.1, 0.5, 1);
    }
    for (const c of colosses) if (prise(c.x, c.y, c.z) < 5) frapper(c, 70 * dt, true);
    v.abri = monde.time + 0.2;
  },
  dard(v, dt) { // la queue choisit une proie, se détend, et la catapulte
    const p = v.corps.position, u = v.corps.velocity;
    if (v.pique > 0) {
      v.pique -= dt; const c = v.proie;
      if (v.pique > 0.14 || !c) return;
      v.proie = null; if (c.morte || c.corps.position.distanceTo(p) > 22) return;
      const q = c.corps.position, d = q.vsub(p), l = Math.hypot(d.x, d.z) || 1;
      for (let i = 0; i < 26; i++) jeter(q, [hasard(8), 4 + hasard(4), hasard(8)], i % 3 ? '#8dff3a' : '#d8ffb0', 0.3, 0.8, 0.6, 1);
      bosseler(c, q.vadd(new C.Vec3(0, 1, 0)), 20); bruitDeChoc(0.8, 0, true); [1318, 880].forEach((hz, i) => note(hz, 0.12, 0.2, 'square', i * 0.05));
      intacte(v, () => { projeter(c, u.x * 0.6 + d.x / l * 11, 14, u.z * 0.6 + d.z / l * 11); c.calee = 2.5; if (grand(c)) entamer(c, 0.12); else blesser(c, 60); });
      gagner('coup', undefined, undefined, 'Piquée');
      return;
    }
    if ((v.seme -= dt) > 0) return;
    const loin = a => a.morte || monde.time - a.heurte < 1 || Math.abs(a.corps.position.y - p.y) > 5 ? Infinity : a.corps.position.distanceTo(p), c = rivaux.reduce((a, b) => loin(b) < loin(a) ? b : a);
    if (loin(c) < 18) { v.proie = c; v.pique = 0.34; v.seme = 0.45; }
    for (const g of colosses) if (Math.hypot(g.x - p.x, g.z - p.z) < 9 && Math.abs(g.y - p.y) < 6) { frapper(g, R.vieColosse * 0.4, true); v.seme = 0.6; }
  },
  couperet(v, dt) { // pointe de vitesse ; ce qui se trouve devant la lame est tranché
    const p = v.corps.position, u = v.corps.velocity; v.turbo = Math.max(v.turbo, 0.1); v.abri = monde.time + 0.3; v.tranche = Math.max(0, (v.tranche ?? 0) - dt);
    if (Math.random() < dt * 70) { const c = Math.random() < 0.5 ? -1 : 1; jeter(p.vadd(v.avant.scale(2.6)).vadd(v.droite.scale(c)).vsub(v.haut.scale(0.4)), [u.x * 0.4 + hasard(3), 1 + Math.random() * 3, u.z * 0.4 + hasard(3)], Math.random() < 0.5 ? '#ffffff' : '#ff4a4a', 0.14, 0.4, 0.6, 1); }
    for (const a of rivaux) {
      const [x, y, z] = vueDe(v, a.corps.position);
      if (a.morte || monde.time < a.fauchee || x < -1.5 || x > 5.4 || Math.abs(z) > 2.9 || Math.abs(y) > 3) continue;
      a.fauchee = monde.time + 1; a.heurte = monde.time; v.tranche = 0.35; const c = Math.sign(z) || 1;
      intacte(v, () => { for (let i = 0; i < 5; i++) bosseler(a, a.corps.position, 22); if (grand(a)) entamer(a, 0.25); else { a.tranchee = true; exploser(a); } projeter(a, u.x * 0.4 + v.droite.x * c * 12, 9, u.z * 0.4 + v.droite.z * c * 12); });
      for (let i = 0; i < 22; i++) jeter(a.corps.position, [u.x * 0.6 + hasard(9), 3 + hasard(5), u.z * 0.6 + hasard(9)], i % 3 ? a.profil.couleur : '#ffffff', 0.4, 1, 1, 1);
      bruitDeChoc(1, 0, true); [2637, 1976].forEach((hz, i) => note(hz, 0.35, 0.14, 'triangle', i * 0.04));
    }
    for (const c of colosses) if (Math.hypot(c.x - p.x, c.z - p.z) < 5 && Math.abs(c.y - p.y) < 6) intacte(v, () => frapper(c, R.vieColosse, true));
  },
  pietinement(v, dt) { // plus haute que les autres, elle leur roule dessus : les chocs avec elles sont coupés le temps du pouvoir
    const p = v.corps.position, [l, , e] = v.profil.caisse; v.abri = monde.time + 0.3;
    if (v.auSol > 1 && v.allure > 6 && Math.random() < dt * 60) jeter(p.vadd(v.avant.scale(hasard(2))).vadd(v.droite.scale((Math.random() < 0.5 ? -1 : 1) * 1.3)).vsub(v.haut.scale(0.9)), [hasard(3), 2 + Math.random() * 2, hasard(3)], '#cbb48a', 0.4, 0.6, 0.2, 2);
    for (const a of rivaux) {
      const [x, y, z] = vueDe(v, a.corps.position);
      if (a.morte || monde.time < a.fauchee || Math.abs(x) > l / 2 + 1.6 || Math.abs(z) > e / 2 + 1.1 || Math.abs(y) > 3) continue;
      a.fauchee = monde.time + 1.2; intacte(v, () => aplatir(a)); etat.secousse = Math.max(etat.secousse, 0.6); bruitDeChoc(1, 0.6, true);
      v.corps.velocity.y = Math.max(v.corps.velocity.y, 3.5); v.avantDV.copy(v.corps.velocity);
    }
    for (const c of colosses) if (Math.hypot(c.x - p.x, c.z - p.z) < 4.5 && Math.abs(c.y - p.y) < 6) intacte(v, () => frapper(c, R.vieColosse, true));
  },
  tourbillon(v, dt) { // le dessin la fait tourner, moi je continue de la conduire
    const p = v.corps.position, u = v.corps.velocity; v.abri = monde.time + 0.3;
    if (Math.random() < dt * 120) { const a = Math.random() * 7, k = 2 + Math.random() * 2.5; jeter({ x: p.x + Math.cos(a) * k, y: p.y - 0.3 + Math.random(), z: p.z + Math.sin(a) * k }, [u.x - Math.sin(a) * 11, 1 + Math.random() * 3, u.z + Math.cos(a) * 11], Math.random() < 0.5 ? '#3fd6ae' : '#e6cb8f', 0.28, 0.5, 0, 1); }
    for (const a of rivaux) {
      const q = a.corps.position, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1;
      if (a.morte || l > 24 || Math.abs(q.y - p.y) > 4 || monde.time < a.fauchee) continue;
      if (l > 5.6) { a.corps.velocity.x -= dx / l * 16 * dt; a.corps.velocity.z -= dz / l * 16 * dt; a.avantDV.copy(a.corps.velocity); continue; } // l'appel d'air
      a.fauchee = monde.time + 0.7;
      intacte(v, () => { bosseler(a, p.vadd(q).scale(0.5), 18); projeter(a, u.x * 0.5 + dx / l * 11 - dz / l * 8, 8, u.z * 0.5 + dz / l * 11 + dx / l * 8); if (grand(a)) entamer(a, 0.12); else blesser(a, 50); });
      for (let i = 0; i < 18; i++) jeter(q, [u.x + hasard(9), 4 + hasard(4), u.z + hasard(9)], i % 2 ? '#ffb02e' : a.profil.couleur, 0.2, 0.6);
      bruitDeChoc(0.8, 0, true); note(1760, 0.1, 0.15, 'square'); gagner('coup', undefined, undefined, 'Découpée');
    }
    for (const z of zombies) { const dx = z.x - p.x, dz = z.z - p.z, l = Math.hypot(dx, dz) || 1; if (!z.vol && l < 4.6 && Math.abs(z.y - p.y) < 4) faucher(z, { x: dx / l * 15 - dz / l * 9, z: dz / l * 15 + dx / l * 9 }, true); }
    for (const c of colosses) if (Math.hypot(c.x - p.x, c.z - p.z) < 5.5) frapper(c, 60 * dt, true);
  },
  souffle(v, dt) { // un cône de vent derrière l'hélice, et la poussée qui va avec
    const p = v.corps.position, f = v.avant, derriere = (x, y, z) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); return l < 40 && Math.abs(y - p.y) < 6 && -(dx * f.x + dz * f.z) > l * 0.55 ? l : Infinity; };
    v.turbo = Math.max(v.turbo, 0.1); v.abri = monde.time + 0.3;
    for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) { const c = hasard(1), k = 6 + Math.random() * 14; jeter(p.vsub(f.scale(2.6)).vadd(v.haut.scale(0.5 + hasard(0.7))).vadd(v.droite.scale(c)), [-f.x * k + v.droite.x * c * 8, 1 + hasard(2), -f.z * k + v.droite.z * c * 8], Math.random() < 0.5 ? '#dff4f8' : '#e6cb8f', 0.55 + Math.random() * 0.5, 0.9, 0.1, 2); }
    for (const a of rivaux) {
      const q = a.corps.position, l = a.morte ? Infinity : derriere(q.x, q.y, q.z), w = a.corps.velocity; if (l > 40) continue;
      const k = (1.4 - l / 40) * dt; a.heurte = monde.time; w.x -= f.x * 75 * k; w.z -= f.z * 75 * k; w.y += 34 * k; a.corps.angularVelocity.x += f.z * 14 * k; a.corps.angularVelocity.z -= f.x * 14 * k; a.avantDV.copy(w); // elle roule en arrière
      if (grand(a)) entamer(a, 0.05 * dt); else blesser(a, 50 * k);
    }
    for (const z of zombies) if (!z.vol && derriere(z.x, z.y, z.z) < 26) faucher(z, { x: -f.x * 22 + hasard(5), z: -f.z * 22 + hasard(5) }, true);
    for (const b of objets) if (b.corps && !b.casse && b.type.masse && b.type.masse < 300 && derriere(b.corps.position.x, b.corps.position.y, b.corps.position.z) < 22) { b.corps.wakeUp(); b.corps.velocity.x -= f.x * 45 * dt; b.corps.velocity.z -= f.z * 45 * dt; b.corps.velocity.y += 12 * dt; }
    for (const c of colosses) if (derriere(c.x, c.y, c.z) < 15) frapper(c, 40 * dt, true);
  },
  feu(v, dt) { // une flamme tous les mètres et demi, une fois à gauche, une fois à droite
    if (Math.random() < dt * 80) jeter(v.corps.position.vadd(v.avant.scale(-v.profil.caisse[0] / 2)).vadd(v.droite.scale((Math.random() < 0.5 ? -1 : 1) * 1.1)), [v.corps.velocity.x * 0.7 + hasard(1), 3 + hasard(1), v.corps.velocity.z * 0.7 + hasard(1)], Math.random() < 0.6 ? '#ff7a1f' : '#ffd23f', 0.5, 0.45, 0, 1);
    const p = v.corps.position, x = p.x - v.avant.x * 3.4, z = p.z - v.avant.z * 3.4, d = flammes.findLast(f => f.v === v);
    if (!v.auSol || (d && Math.hypot(d.cx - x, d.cz - z) < 1.5)) return;
    v.seme = v.seme > 0 ? -1 : 1;
    flammes.push({ x: x + v.droite.x * v.seme * 0.8, z: z + v.droite.z * v.seme * 0.8, y: sol(x, z, p.y), cx: x, cz: z, reste: 6, v });
    if (flammes.length > 160) flammes.shift();
  },
  boulet(v, dt) { // la boule tourne autour de la grue, à 6 m ; collé contre elle, on passe dessous
    const p = v.corps.position, u = v.corps.velocity, f = v.avant, d = v.droite, mien = v === moi, a = v.ronde += 6.5 * dt, c = Math.cos(a), s = Math.sin(a), r = 6.2 * Math.min(1, a / 3);
    const q = { x: p.x - f.x * (0.75 + r * c) + d.x * r * s, y: p.y + 0.7, z: p.z - f.z * (0.75 + r * c) + d.z * r * s }, x = f.x * s + d.x * c, z = f.z * s + d.z * c; // où elle est, où elle va
    if (mien) v.abri = monde.time + 0.3;
    if (Math.random() < dt * 60) jeter({ x: q.x, y: q.y - 0.8, z: q.z }, [u.x * 0.5 + x * 6 + hasard(2), 1 + Math.random() * 2, u.z * 0.5 + z * 6 + hasard(2)], Math.random() < 0.5 ? '#ffb02e' : '#a89e90', 0.22, 0.5, 0.5, 1);
    for (const b of mien ? rivaux : [moi]) {
      const k = b.corps.position; if (b.morte || monde.time < b.fauchee || Math.hypot(k.x - q.x, k.z - q.z) > 2.9 || Math.abs(k.y - p.y) > 3.5) continue;
      b.fauchee = monde.time + 0.9; bosseler(b, k.vadd(new C.Vec3(-x, 0.4, -z)), 24); bruitDeChoc(1, 0.4, true); etat.secousse = Math.max(etat.secousse, mien ? 0.5 : 1);
      for (let i = 0; i < 20; i++) jeter(k, [u.x * 0.4 + x * 10 + hasard(8), 4 + hasard(4), u.z * 0.4 + z * 10 + hasard(8)], i % 2 ? '#ffb02e' : b.profil.couleur, 0.22, 0.7);
      if (mien) { intacte(v, () => { projeter(b, u.x * 0.5 + x * 21, 9, u.z * 0.5 + z * 21); if (grand(b)) entamer(b, 0.14); else blesser(b, 75); }); gagner('coup', undefined, undefined, 'Pulvérisée'); }
      else { const w = b.corps.velocity; w.x += x * 11; w.z += z * 11; w.y += 4; b.corps.angularVelocity.y += hasard(3); b.avantDV.copy(w); abimer(0.12); }
    }
    for (const k of zombies) if (!k.vol && Math.hypot(k.x - q.x, k.z - q.z) < 2.6 && Math.abs(k.y - p.y) < 4 && (mien || !k.prise)) faucher(k, { x: x * 20 + hasard(4), z: z * 20 + hasard(4) }, mien);
    if (mien) for (const k of colosses) if (monde.time > (k.boule ?? 0) && Math.hypot(k.x - q.x, k.z - q.z) < 3.4) { k.boule = monde.time + 0.6; frapper(k, R.vieColosse * 0.5, true); }
  },
  cortege(v, dt) { // les morts d'à côté se relèvent ; s'il en manque, d'autres sortent de terre près de la voiture
    if ((v.seme -= dt) > 0) return;
    v.seme = v === moi ? 0.12 : 0.3;
    if (zombies.filter(z => z.spectre === v).length >= (v === moi ? 10 : 5)) return;
    const p = v.corps.position, loin = z => Math.hypot(z.x - p.x, z.z - p.z), libre = z => !z.spectre && !z.prise;
    const z = zombies.find(z => libre(z) && z.vol > 0.5 && loin(z) < 45) ?? zombies.find(z => libre(z) && (z.vol > 0.5 || loin(z) > 80));
    if (!z) return;
    const ici = z.vol && loin(z) < 45, a = Math.random() * 7, x = ici ? z.x : p.x + Math.cos(a) * 5, y = ici ? z.z : p.z + Math.sin(a) * 5;
    Object.assign(z, { genre: 'errant', x, z: y, y: sol(x, y, p.y), vol: 0, corps: null, pousse: 0, furie: 0, cap: a, spectre: v });
    for (let i = 0; i < 8; i++) jeter(z, [hasard(2), 3 + hasard(2), hasard(2)], '#b9a4ff', 0.3, 0.7, 0, 1);
  },
};
function hanter(z, dt) { // un revenant : il glisse vers la proie la plus proche et éclate contre elle
  const v = z.spectre, mien = v === moi, q = v.corps.position;
  let c = null, m = 75;
  for (const a of mien ? rivaux : [moi]) { const d = a.morte ? 99 : Math.hypot(a.corps.position.x - z.x, a.corps.position.z - z.z); if (d < m && Math.abs(a.corps.position.y - z.y) < 6) { m = d; c = a; } }
  const but = c ? c.corps.position : q, u = c ? c.corps.velocity : v.corps.velocity, t = Math.min(0.5, m / 40), dx = but.x + u.x * t - z.x, dz = but.z + u.z * t - z.z, l = Math.hypot(dx, dz) || 1;
  const pas = Math.min(l, (!c && l < 6 ? 0 : mien ? 38 : 23) * z.pousse * dt);
  z.cap = Math.atan2(-dz, dx); z.x += dx / l * pas; z.z += dz / l * pas;
  z.y = Math.max(sol(z.x, z.z, z.y), z.y - 9 * dt); z.pousse = Math.min(1, z.pousse + dt * 2); z.phase += dt * 14;
  if (Math.random() < dt * 8) jeter({ x: z.x, y: z.y + 1, z: z.z }, [hasard(1), 1.5, hasard(1)], '#b9a4ff', 0.25, 0.5, 0, 1);
  if (!c || !toucher(c, { x: z.x, y: borne(c.lieu.y, z.y, z.y + 2), z: z.z }, 0.5, true)) return;
  const w = c.corps.velocity; w.x *= 0.88; w.z *= 0.88; c.corps.angularVelocity.y += hasard(mien ? 3 : 1); c.avantDV.copy(w);
  faucher(z, { x: w.x + dx / l * 10, z: w.z + dz / l * 10 }, false);
  if (mien) { c.heurte = monde.time; blesser(c, 17); } else { etat.secousse = Math.max(etat.secousse, 0.5); abimer(0.04); }
}
function dissoudre(v) { for (const z of zombies) if (z.spectre === v) faucher(z, { x: hasard(2), z: hasard(2) }, false); }
function grossir(dt) { // les roues du Mastodonte, pendant le piétinement
  const but = pouvoirs.pietinement ? 1 : 0; if (moi.gros === but) return;
  moi.gros = Math.abs(but - moi.gros) < 0.01 ? but : moi.gros + (but - moi.gros) * vers(7, dt);
  for (const r of moi.vehicule.wheelInfos) r.radius = RAYON * (1 + 1.6 * moi.gros);
}
function animerChef(v, dt, enJeu) {
  const c = v.type.special, p = v.corps.position, d = corps.position.vsub(p), l = d.length(), devant = d.dot(v.avant) / (l || 1);
  if (v.actif > 0) {
    if ((v.actif -= dt) <= 0 || v.morte || !enJeu) { v.actif = 0; dissoudre(v); } else OEUVRES[c](v, dt);
  } else if (enJeu && R.pouvoirChef && !v.morte && !moi.morte && !pouvoirs.panne && (v.repit -= dt) <= 0 && v.haut.y > 0.5
    && ({ machoires: l < 17 && devant > 0.7, feu: l < 35 && devant < -0.5, cortege: l < 45, boulet: l < 14 })[c]) { // chacun attend d'être bien placé
    v.actif = SPECIAUX[c].duree; v.repit = R.pouvoirChef; annoncer(`${v.type.nom} : ${SPECIAUX[c].nom} !`, 1.4); lancer(v, c);
  }
}
function animerSpeciaux(dt) {
  grossir(dt);
  const k = moi.profil.special, enJeu = partie.lancee && !partie.finie && !partie.edition && !partie.garage;
  if (pouvoirs[k]) { if (moi.morte || !enJeu && !partie.essai) eteindre(k); else OEUVRES[k](moi, dt); }
  for (const v of rivaux) if (grand(v)) animerChef(v, dt, enJeu);
  for (let i = flammes.length - 1; i >= 0; i--) {
    const f = flammes[i], mien = f.v === moi;
    if ((f.reste -= dt) <= 0) { flammes.splice(i, 1); continue; }
    const touche = (q, r) => (q.x - f.x) ** 2 + (q.z - f.z) ** 2 < r && Math.abs(q.y - f.y) < 2.5;
    for (const v of mien ? rivaux : [moi]) if (!v.morte && touche(v.corps.position, 5)) v.feu = monde.time + (mien ? 2.5 : 0.8);
    if (mien) for (const z of zombies) if (!z.vol && !z.prise && !z.spectre && touche(z, 2.5)) faucher(z, { x: hasard(6), z: hasard(6) }, true);
  }
  for (const v of voitures) if (v.feu > monde.time && !v.morte) { // elle brûle encore un moment après en être sortie
    if (Math.random() < dt * 40) jeter(v.corps.position.vadd(v.avant.scale(hasard(1.8))), [v.corps.velocity.x * 0.8, 3, v.corps.velocity.z * 0.8], Math.random() < 0.6 ? '#ff7a1f' : '#ffe08a', 0.5, 0.4, 0, 1);
    if (v === moi) abimer(0.1 * dt); else { v.heurte = monde.time; blesser(v, 18 * dt); }
  }
}

// ---------- La course : tout check-point passé compte, et un tour se valide au nombre. Rien ne les montre sur la route : un mot à l'écran ----------
const indicePorte = k => Math.round((k % PORTES) * route.length / PORTES);
const portes = []; // ceux de la route, puis un au milieu de chaque piste : { x, z, cap, large }
const LISTES = { route, pistes, niveaux, passerelles, portes, decor }, prets = []; // prets : les circuits déjà bâtis, à ressortir tels quels
function planter() {
  portes.length = 0;
  for (let k = 0; k < PORTES; k++) { const i = indicePorte(k), q = surRoute(i); portes.push({ x: q.x, z: q.z, cap: capRoute(i) }); }
  for (const { points, chemin } of pistes) if (chemin && pointRoute(points[points.length >> 1].x, points[points.length >> 1].z)[1] > (carte.ville ? 30 : 0)) { const i = points.length >> 1, p = points[i - 1], q = points[i + 1]; portes.push({ x: points[i].x, z: points[i].z, cap: Math.atan2(p.z - q.z, q.x - p.x), large: 20 }); }
}
function franchir(k, discret = false) {
  const p = partie;
  p.recents.unshift(k); p.recents.length = Math.min(p.recents.length, 3); // tourner autour du même ne paie pas
  moi.vie = Math.min(1, moi.vie + R.reparation / 100);
  if (++p.arceaux >= R.arceaux) { p.arceaux = 0; gagner('tour'); }
  else if (!discret) gagner('porte', undefined, undefined, `Check-point ${p.arceaux}/${R.arceaux}`);
}
function animerCourse() {
  const enJeu = !partie.finie && !partie.edition && !partie.garage;
  if (enJeu) portes.forEach(({ x, z, cap: c, large = R.largeurPorte }, k) => {
    const dx = corps.position.x - x, dz = corps.position.z - z;
    if (Math.abs(dx * Math.cos(c) - dz * Math.sin(c)) < 8 && Math.abs(dx * Math.sin(c) + dz * Math.cos(c)) < large / 2 + 2 && !partie.recents.includes(k)) franchir(k);
  });
  partie.prochaine = Math.ceil(moi.etape * PORTES / route.length) % PORTES; // la flèche vise le premier devant : un raté est oublié
  while (partie.recents.includes(partie.prochaine)) partie.prochaine = (partie.prochaine + 1) % PORTES;
  const d = moi.auSol && enJeu && tablier(corps.position.x, corps.position.z, corps.position.y);
  if (d) {
    const l = d.passerelle;
    if (d.rang < 0.3) partie.passage = l; // montée au début
    else if (d.rang > 0.8 && partie.passage === l) { // et tenue jusqu'au bout : ceux qu'elle saute comptent
      partie.passage = null;
      gagner('passerelle', undefined, undefined, 'Raccourci');
      for (let k = 0; k < PORTES; k++) if (indicePorte(k) > l.de && indicePorte(k) < l.a && !partie.recents.includes(k)) franchir(k, true);
    }
  }
  for (const v of rivaux) if (!v.morte && v.corps.position.distanceTo(corps.position) > (partie.restants < 4 || partie.mission ? 190 : 330)) renaitre(v, undefined, undefined, v.vie); // trop loin : il revient dans la course, aussi abîmé qu'il l'était ; les derniers ne se cherchent pas longtemps
}

// ---------- Partie : le chrono, que le chaos recharge ----------
const PRIMES = { zombie: ['gainZombie', 10], coup: ['gainCoup', 25], ecrase: ['gainCoup', 75], toit: ['gainToit', 50], explosion: ['gainExplosion', 200], porte: ['gainPorte', 50], tour: ['gainTour', 500], passerelle: ['gainPasserelle', 150], colosse: ['gainSablier', 300], sablier: ['gainSablier', 100] };
const partie = {};
// Ce que le joueur a gagné, gardé sur son téléphone : crédits, voitures achetées, dernier circuit ouvert
const progres = {};
let beta = false, cleProgres = '';
function lireProgres() { // en bêta, tout est ouvert, dans une sauvegarde à part : la vraie progression ne bouge pas ; « carnage-progres » garde celle d'avant la remise à zéro
  beta = !!R.beta; cleProgres = beta ? 'carnage-progres-beta' : 'carnage-progres-2';
  const dernier = CIRCUITS.length - 1, tout = { credits: 999999, voitures: VEHICULES.map(v => v.nom), ouverts: NIVEAUX.map(() => dernier) };
  Object.assign(progres, { credits: 0, atelier: {}, speciaux: [], voitures: [VEHICULES[0].nom], rival: null, defis: [], peinture: -1, couronnes: [], carriere: {}, appris: null, ouvert: 0, ouverts: null, circuit: 0, niveau: 0, survie: false, mission: false, courses: null });
  try { Object.assign(progres, JSON.parse(memoire.lire(cleProgres))); } catch {}
  Object.assign(progres, beta && tout);
  progres.ouverts ??= [progres.ouvert, progres.ouvert - 1]; // une sauvegarde d'avant les niveaux : ce qu'elle avait gagné ouvre « Normal »
  progres.ouverts = NIVEAUX.map((_, n) => borne(progres.ouverts[n] ?? -1, n ? -1 : 0, dernier));
  if (!progres.courses) for (let n = NIVEAUX.length - 2; n >= 0; n--) if (progres.ouverts[n + 1] >= 0) progres.ouverts[n] = Math.max(progres.ouverts[n], Math.min(dernier, progres.ouverts[n + 1] + 1)); // un circuit ajouté après coup s'ouvre à qui a gagné le précédent
  progres.courses = NIVEAUX.map((_, n) => beta ? dernier : Math.max(progres.courses?.[n] ?? -1, progres.ouverts[n] - 1, progres.ouverts[n + 1] ?? -1)); // par niveau, la dernière course gagnée : elle ouvre la mission
  progres.appris ??= progres.credits || progres.voitures.length > 1 || progres.courses[0] >= 0 ? ['derapage', 'saut', 'figure', 'special'] : []; // qui a déjà joué connaît les gestes
  delete progres.ouvert; // par niveau, le dernier circuit ouvert (−1 : aucun)
  progres.niveau = borne(progres.niveau | 0, 0, NIVEAUX.length - 1); if (progres.ouverts[progres.niveau] < 0) progres.niveau = 0;
  progres.circuit = borne(progres.circuit | 0, 0, progres.ouverts[progres.niveau]);
}
lireProgres();
function garderProgres() { memoire.ecrire(cleProgres, JSON.stringify(progres)); }
// Trois façons de gagner un circuit, une seule suffit : les tours, les zombies, ou ne laisser aucun rival (en Survie, une seconde vague arrive)
const BUTS = { tour: ['Tours', 2], zombie: ['Zombies', 1.5] }, VAGUES = 2; // nom affiché, et combien de fois plus en Survie
const missionOuverte = (c, n) => CIRCUITS[c].arene ? c <= progres.ouverts[n] : c <= progres.courses[n];
function vaincre(titre) {
  if (partie.finie) return;
  partie.gagnee = true; debloquer();
  [523, 659, 784, 1047, 1319].forEach((hz, i) => note(hz, 0.4, 0.25, 'square', i * 0.12)); terminer(titre);
}
function compterRivaux(v) { // une épave de plus
  const p = partie, m = p.mission; p.restants = rivaux.filter(v => !v.vaincu).length;
  if (m && m.type !== 'finale') { if (v === p.proie) vaincre('Mission réussie'); return; }
  if (p.restants || p.renforts.length) return;
  if (m) { vaincre('Roi du carnage'); return; }
  if (p.survie && p.vague < VAGUES) { p.vague++; p.releve = 3; annoncer('Seconde vague !', 1.6, true); } else vaincre('Plus un seul rival');
}
const depotProche = () => partie.depots.filter(d => !d.saute).sort((a, b) => Math.hypot(a.x - corps.position.x, a.z - corps.position.z) - Math.hypot(b.x - corps.position.x, b.z - corps.position.z))[0];
function animerMission(dt) {
  const p = partie, m = p.mission;
  if (p.releve > 0 && (p.releve -= dt) <= 0) { rivaux.forEach((v, i) => renaitre(v, moi.etape + 34 + 4 * Math.floor(i / 3), (i % 3 - 1) * 5.4)); p.restants = rivaux.length; }
  if (p.lancee && p.duree > 1.1 && p.duree - dt <= 1.1) { const r = rivaux.find(v => v.rival); if (m || r) annoncer(m?.ordre ?? `${r.type.surnom} est de retour`, 1.6, true); } // une fois « Partez ! » effacé
  if (m?.type === 'finale' && p.gagnee && Math.random() < dt * 5) { // feu d'artifice
    const a = Math.atan2(avant.z, avant.x) + hasard(0.7), c = ['#ffd23f', '#ff5a2a', '#25c4ff', '#8dff3a', '#ff7ad9'][Math.floor(Math.random() * 5)], q = { x: corps.position.x + Math.cos(a) * 45, y: corps.position.y + 16 + hasard(6), z: corps.position.z + Math.sin(a) * 45 };
    for (let i = 0; i < 34; i++) { const b = hasard(Math.PI), h = hasard(1), k = 13 * Math.sqrt(1 - h * h); jeter(q, [Math.cos(b) * k, h * 13, Math.sin(b) * k], i % 4 ? c : '#ffffff', 0.55, 1.3, 0.3, 2); } note(110 + Math.random() * 60, 0.3, 0.25, 'sawtooth');
  }
  if (p.renforts.length && p.lancee && !p.finie && (carte.arene ? p.restants < m.ensemble : p.duree - p.arrivee > (p.restants < 5 ? 8 : 40))) renforcer();
  if (p.lancee && !p.garage && !p.edition && (!p.finie || p.finie < 1)) for (const k of reussis(carte.defis, progres.circuit, p, moi, progres.defis)) { // un défi de plus
    const gain = Math.round(R.creditDefi * NIVEAUX[progres.niveau].gain);
    progres.defis.push(cleDefi(progres.circuit, k)); progres.credits += gain; p.defis.push(carte.defis[k].mot);
    const tous = tousFaits(carte.defis, progres.circuit, progres.defis); if (tous) { progres.peinture = progres.circuit; p.ouvre.push(`peinture « ${PEINTURES[progres.circuit].nom} »`); }
    garderProgres(); annoncer(`Défi réussi ! +${gain} crédits`, 1.6, true); [659, 784, 988].forEach((hz, i) => note(hz, 0.25, 0.25, 'triangle', i * 0.1));
  }
  if (m?.type !== 'depots' || p.finie) return;
  for (const d of p.depots) if (!d.saute && d.barils.some(o => o.casse)) { d.saute = true; p.sautes++; annoncer(`Dépôt ${p.sautes}/${m.combien} !`, 1.6, true); note(784, 0.2, 0.2); if (p.sautes >= m.combien) vaincre('Mission réussie'); }
}
const viser3 = (type, c = carte) => Math.ceil(c.but[type] * (progres.survie ? BUTS[type][1] : 1));
function encaisserCredits() { // le score de la partie devient des crédits, une seule fois
  const gain = Math.round((partie.score * R.creditScore / 100 + (partie.gagnee ? partie.mission ? R.creditMission : R.creditVictoire : 0)) * NIVEAUX[progres.niveau].gain) - (partie.verse ?? 0);
  if (gain > 0) { partie.verse = (partie.verse ?? 0) + gain; progres.credits += gain; garderProgres(); }
  return partie.verse ?? 0;
}
function terminer(titre) {
  if (partie.finie) return;
  partie.finie = PAS; partie.titre = titre; etat.lenteur = 0.8;
}
function commencer() {
  if (partie.duree && !partie.essai) { encaisserCredits(); consigner(); } // partie quittée en route
  const mission = progres.mission || carte.arene ? carte.mission : null;
  Object.assign(partie, { mission, proie: null, depots: [], sautes: 0, vague: 1, releve: 0, survie: progres.survie && !mission, vies: R.vies, gagnee: false, verse: 0, titre: '', chrono: mission ? Math.round(mission.temps * R.tempsMission) : R.depart, duree: 0, score: 0, jauge: 0, muet: -1, combo: 0, meilleur: 0, dernier: -99, lancee: false, compte: R.compte, dit: 0, finie: 0, edition: false, garage: false, essai: 0, prochaine: 1, arceaux: 0, recents: [0], porte: 0, zombie: 0, coup: 0, toit: 0, explosion: 0, casse: 0, ecrase: 0, tour: 0, sablier: 0, derapage: 0, vol: 0, volMax: 0, figure: 0, caisson: 0, colosse: 0, detruite: 0, passerelle: 0, passage: null, coupee: 0, parBaril: 0, varie: 0, soigne: false, epaves: [], defis: [], ouvre: [], renforts: [], arrivee: 0, rivalBattu: false, consigne: false, suite: '' });
  petards.length = flammes.length = 0; etat.brume = moi.abri = 0; Object.assign(attente, { hurleur: monde.time + 15, kamikaze: monde.time + 12, porteur: monde.time + 20 }); for (const k in pouvoirs) eteindre(k);
  batir(); recruter();
  reparer(); moi.mordue = 0; colosses.forEach((c, i) => renvoyer(c, 8 + i * 14));
  // la grille de départ : trois de front, et moi au beau milieu
  const lignes = Math.ceil((rivaux.length + 1) / 3), ici = Math.floor(lignes / 2) * 3 + 1, ranger = i => [(lignes - Math.floor(i / 3)) * 4, (i % 3 - 1) * 5.4];
  surLaRoute(moi, ...ranger(ici));
  rivaux.forEach((v, i) => { renaitre(v, ...ranger(i < ici ? i : i + 1)); v.voie = hasard(4.2); v.affront = 0; });
  partie.restants = rivaux.length;
  if (mission) { // sa proie, ou ses dépôts : trois barils empilés, sauf ceux des toits
    partie.proie = mission.type === 'chef' ? chef : mission.type === 'fuite' ? rivaux.find(v => v.type.nom === mission.proie) ?? rivaux[0] : null;
    if (mission.type === 'fuite') renaitre(partie.proie, lignes * 4 + 30, 0);
    const barils = objets.filter(o => o.nom === 'baril');
    if (mission.type === 'depots') partie.depots = barils.filter(o => Math.abs((o.ligne[4] ?? 0) - 2.23) < 0.1).map(o => ({ x: o.x, z: o.z, barils: barils.filter(b => Math.hypot(b.x - o.x, b.z - o.z) < 2) }));
  }
  zombies.length = morceaux.length = 0; Object.assign(horde, { ...surRoute(lignes * 4 + 18), y: 0, large: 6, reste: 10 }); // la première horde attend sur la route
}
function debloquer() { // la course ouvre sa mission et le même circuit au niveau au-dessus ; la mission ouvre le circuit suivant
  const c = progres.circuit, n = progres.niveau, o = progres.ouverts, fin = c === CIRCUITS.length - 1;
  partie.nouveau = null;
  if (partie.mission) {
    if (o[n] === c && !fin) { o[n]++; partie.ouvre.push(CIRCUITS[c + 1].nom); partie.nouveau = [c + 1, n, false]; }
    if (fin && !progres.couronnes.includes(n)) { progres.couronnes.push(n); progres.peinture = c; partie.ouvre.push(`peinture « ${PEINTURES[c].nom} »`); }
    if (fin && o[n + 1] >= 0) partie.nouveau = [0, n + 1, false];
  } else {
    if (progres.courses[n] < c) { progres.courses[n] = c; partie.ouvre.push(`mission « ${carte.mission.nom} »`); partie.nouveau = [c, n, true]; }
    if (o[n + 1] < c) { o[n + 1] = c; partie.ouvre.push(`${CIRCUITS[c].nom} en ${NIVEAUX[n + 1].nom}`); }
  }
  garderProgres();
}
function gagner(type, secondes = R[PRIMES[type]?.[0]] ?? 0, points = PRIMES[type]?.[1], titre = '') {
  if (partie.finie || partie.edition || partie.garage) return;
  const p = partie;
  p[type]++;
  if (BUTS[type] && !p.mission && p[type] === viser3(type)) vaincre('Circuit gagné');
  const suite = p.duree - p.dernier < R.tempsCombo;
  if (type === 'derapage' || type === 'figure') p.combo = suite ? p.combo : 1; // profite de l'enchaînement sans le nourrir : tourner en rond ne paie pas
  else { p.combo = suite ? p.combo + 1 : 1; p.dernier = p.duree; if (p.combo % 10 === 0) secondes += R.gainCombo; }
  p.meilleur = Math.max(p.meilleur, p.combo);
  p.score += points * p.combo;
  if (pouvoirs.rage && (type === 'zombie' || type === 'explosion')) pouvoirs.rage = Math.min(pouvoirs.rage + 1, SPECIAUX.rage.duree * R.dureePouvoir);
  if (pouvoirs[moi.profil.special]) p.muet = p.duree + 5; // ce qu'il rapporte ne le recharge pas, même un peu après
  const pret = p.duree > p.muet && remplir(points * p.combo);
  const s = p.mission ? 0 : secondes / (1 + p.duree / 100 * R.durcissement); // la partie se corse peu à peu ; rien ne rallonge une mission
  if (!p.survie) p.chrono += s;
  const texte = (type === 'tour' ? `Tour ${p.tour} !  ` : titre && titre + '  ') + (R.depart && s > 0.04 && !p.survie ? `+${s.toFixed(1).replace('.', ',')} s` : `+${points * p.combo}`) + (p.combo > 1 ? `  ×${p.combo}` : '');
  if (!pret) annoncer(texte, 1.2 + Math.min(p.combo, 20) * 0.04);
  note(440 * 2 ** ([0, 2, 4, 7, 9][p.combo % 5] / 12 + Math.min(2, Math.floor(p.combo / 5))), 0.12, 0.12);
}
const lacher = () => Object.assign(cmd, { volant: 0, gaz: 0, frein: 0, main: 0, saut: 0, haut: 0 });
function compter(dt) {
  const p = partie;
  if (p.garage) { lacher(); if (p.essai) animerEssai(dt); return; }
  if (moi.morte && (moi.morte += dt) > R.renaissance && !p.finie) renaitreAilleurs();
  if (moi.morte && !p.finie) lacher();
  if (p.finie) { lacher(); p.finie += dt; return; } // moteur coupé
  if (p.pause || p.edition) return; // régler ou construire met le chrono en pause
  if (!p.lancee) { // le compte à rebours : personne ne bouge
    const n = Math.ceil(p.compte); p.compte -= dt;
    if (p.compte <= 0) { p.lancee = true; relire(); decompter('Partez !'); note(880, 0.5, 0.25, 'square'); }
    else { lacher(); if (n !== p.dit) { p.dit = n; decompter(n); note(440, 0.15, 0.2, 'square'); } }
    return;
  }
  const avant = Math.ceil(p.chrono);
  p.duree += dt;
  if (R.recharge && !moi.morte && !pouvoirs[moi.profil.special]) remplir(R.scoreSpecial / R.recharge * dt);
  if (p.mission || R.depart && !p.survie) {
    p.chrono -= dt;
    if (p.chrono < 6 && Math.ceil(p.chrono) < avant) note(880, 0.08, 0.15, 'square');
    if (p.chrono <= 0 && p.mission?.type === 'meute') { p.chrono = 0; vaincre('Mission réussie'); return; }
    if (p.chrono <= 0) { p.chrono = 0; terminer(p.mission?.perdu ?? 'Temps écoulé'); note(220, 0.5, 0.25, 'square'); note(147, 1, 0.25, 'square', 0.35); }
  }
}
const prixReparation = () => Math.ceil((1 - moi.vie) * 100 * R.prixReparation * !beta);
const reparable = () => moi.vie < 0.7 && !moi.morte && progres.credits >= prixReparation(); // comme au stand, mais en roulant
function payerReparation() { // rend vrai si c'est fait
  const prix = prixReparation();
  if (moi.morte || partie.finie || progres.credits < prix) return false;
  progres.credits -= prix; partie.soigne = true; garderProgres(); reparer();
  return true;
}
function consigner() { // la partie entre dans la carrière ; qui a filé revient la prochaine fois
  const p = partie; if (p.consigne || !p.duree) return;
  p.consigne = true; progres.carriere = additionner(progres.carriere, p);
  if (p.finie && !p.mission && !p.rivalBattu) {
    progres.rival = designer(rivaux.map(v => ({ nom: v.type.nom, vie: v.vie, perdu: v.perdu, affront: v.affront, vaincu: v.vaincu, chef: grand(v) })), progres.rival, p.duree);
    const r = progres.rival; if (r && r.nom !== moi.profil.nom) p.suite = `${SURNOMS[r.nom]} t’a échappé et reviendra plus fort. Prime : ${Math.round(prime(r, NIVEAUX[progres.niveau].gain) * R.primeRival)} crédits.`;
  }
  garderProgres();
}
function cloturer() { // à la fin : les crédits versés, et le record d'avant
  consigner();
  const nom = `carnage-record-${partie.mission ? 'mission' : progres.survie ? 'survie' : 'chrono'}-${progres.circuit}${progres.niveau ? `-n${progres.niveau}` : ''}`, credits = encaisserCredits(), record = +memoire.lire(nom) || 0;
  if (partie.score > record) memoire.ecrire(nom, partie.score);
  return { credits, record };
}

// ---------- Garage : acheter, améliorer, choisir ----------
const aMoi = v => (!v.prix && v.trophee === undefined) || progres.voitures.includes(v.nom);
const niveau = (v, piece) => progres.atelier[v.nom]?.[piece] ?? 0;
const auMaximum = v => Object.entries(ATELIER).every(([piece, a]) => niveau(v, piece) >= a.prix.length);
const aSpecial = v => beta || progres.speciaux.includes(v.nom);
const specialAchetable = v => !aSpecial(v) && auMaximum(v) && progres.credits >= R.prixSpecial;
function acheterSpecial() { // celui de la voiture montrée ; rend vrai si c'est fait
  const v = VEHICULES[voiture];
  if (!specialAchetable(v)) return false;
  progres.credits -= R.prixSpecial; progres.speciaux.push(v.nom); garderProgres();
  return true;
}
const niveauSuivant = (v, piece) => (niveau(v, piece) + 1) % (ATELIER[piece].prix.length + 1); // après le dernier, zéro : seulement en bêta
const peintureGagnee = k => beta || k === CHEFS ? progres.couronnes.length > 0 : tousFaits(CIRCUITS[k].defis, k, progres.defis);
const peindre = () => { const t = peintureGagnee(Math.max(0, progres.peinture)) && PEINTURES[progres.peinture]; return t ? { couleur: t.couleur, metal: t.metal } : {}; };
function changerPeinture() { // la suivante parmi les gagnées, puis celle d'origine
  do progres.peinture = progres.peinture >= CHEFS ? -1 : progres.peinture + 1; while (progres.peinture >= 0 && !peintureGagnee(progres.peinture));
  garderProgres();
}
function amelioree(v, vue) { // la voiture telle que l'atelier l'a faite ; « vue » : avec cette pièce en plus, ou son pouvoir, pour voir
  const p = { ...NEUTRE, ...v, ...peindre(), niveaux: {}, special: aSpecial(v) || vue === 'special' ? v.special : null };
  for (const [piece, a] of Object.entries(ATELIER)) { const n = p.niveaux[piece] = piece === vue ? niveauSuivant(v, piece) : niveau(v, piece); for (const k in a.par) p[k] *= a.par[k] ** n; }
  return p;
}
let voiture = Math.max(0, VEHICULES.findIndex(v => v.nom === memoire.lire('carnage-voiture')));
if (!aMoi(VEHICULES[voiture])) voiture = 0;
function choisirVoiture(k, vue) {
  if (partie.essai) { commencer(); partie.garage = true; } // on range après la démonstration
  voiture = (k + VEHICULES.length) % VEHICULES.length;
  const v = VEHICULES[voiture];
  partie.vue = vue;
  habiller(moi, amelioree(v, vue)); surLaRoute(moi, -12); // un peu en retrait de la grille
  if (aMoi(v)) memoire.ecrire('carnage-voiture', v.nom);
}
const IMMOBILES = ['bond', 'onde', 'cortege', 'dard'];
function essayer(k = voiture) { // au garage : son pouvoir, joué pour de vrai sur trois voitures et quelques zombies ; rien n'est gagné ni perdu
  choisirVoiture(k, 'special');
  const s = moi.profil.special, cobayes = rivaux.filter(v => carte.arene || v !== chef).slice(0, 3);
  surLaRoute(moi, -30); cobayes.forEach((v, i) => renaitre(v, ...[[-26, 1.2], [-35, -1.5], [-22, -2.2]][i]));
  Object.assign(horde, { ...surRoute(-24), y: 0, large: 4, reste: 8 });
  pouvoirs[s] = Math.min(6, SPECIAUX[s].duree ?? 4); partie.essai = pouvoirs[s] + 1.5;
  lancer(moi, s);
}
function animerEssai(dt) { // elle avance doucement, pour que l'on voie le pouvoir à l'œuvre
  const q = surRoute(moi.etape + 5), p = corps.position, x = q.x - p.x, z = q.z - p.z, a = Math.atan2(x * moi.droite.x + z * moi.droite.z, x * avant.x + z * avant.z);
  if (!IMMOBILES.includes(moi.profil.special)) Object.assign(cmd, { volant: borne(a * 2, -1, 1), gaz: +(moi.allure < 9 && partie.essai > 1.5), frein: +(partie.essai < 1.5) });
  if ((partie.essai -= dt) <= 0) choisirVoiture(voiture, 'special');
}
function acheter() { // la voiture montrée ; rend vrai si c'est fait
  const v = VEHICULES[voiture];
  if (!(progres.credits >= v.prix)) return false;
  progres.credits -= v.prix; progres.voitures.push(v.nom); garderProgres();
  return true;
}
const prixPiece = piece => beta ? 0 : ATELIER[piece].prix[niveau(VEHICULES[voiture], piece)]; // rien au dernier niveau
const ameliorable = piece => beta || prixPiece(piece) <= progres.credits;
function ameliorer(piece) {
  const v = VEHICULES[voiture];
  progres.credits -= prixPiece(piece); (progres.atelier[v.nom] ??= {})[piece] = niveauSuivant(v, piece); garderProgres();
}
function changerMode() { // contre la montre, survie, mission
  if (carte.arene) return;
  const { survie, mission } = progres; progres.survie = !survie && !mission; progres.mission = survie; garderProgres();
}
function changerStade(k, n = progres.niveau) { const autre = k !== progres.circuit; progres.circuit = k; progres.niveau = n; garderProgres(); if (autre) charger(k); }
function rentrer() { // au garage
  if (!!R.beta !== beta) { // le curseur a changé : l'autre sauvegarde
    if (partie.duree) encaisserCredits(); partie.duree = 0; partie.nouveau = null;
    lireProgres(); if (!aMoi(VEHICULES[voiture])) voiture = 0; charger(progres.circuit);
  }
  if (partie.nouveau) { const [k, n, m] = partie.nouveau; encaisserCredits(); partie.duree = 0; partie.nouveau = null; progres.mission = m; if (m) progres.survie = false; changerStade(k, n); }
  commencer(); partie.garage = true;
}

// ---------- Chocs : tremblement et bruit ----------
let dernierChoc = 0;
function choc(force, loin = 0, tole = false) { // force en m/s environ : 2 = frôlement, 15 = énorme
  if (force < 1.5) return;
  if (!loin) { etat.secousse = Math.min(1, Math.max(etat.secousse, 0.2 + force / 14)); etat.chocs++; }
  if (monde.time - dernierChoc < 0.09 && !tole) return;
  dernierChoc = monde.time;
  bruitDeChoc(borne(force / 12, 0.1, 1) / (1 + loin / 20), 0, tole);
}

// ---------- Un instant de jeu ----------
function tater() { // le sol sous mes roues, une fois par image ; un toit ou un tremplin roule comme la route
  const p = corps.position, u = corps.velocity, [ici, d] = pointRoute(p.x, p.z), ou = p.y - hauteur(p.x, p.z) > 1.5 ? 'route' : nature(p.x, p.z, d);
  const c = capRoute(ici), q = surRoute(ici);
  moi.etape = ici; moi.loin = d; moi.voie = (p.x - q.x) * Math.sin(c) + (p.z - q.z) * Math.cos(c);
  const [e, l, k] = d > LARGE && !tablier(p.x, p.z, p.y) ? pointPiste(p.x, p.z) : [99];
  if (l && e < 10) { const cap = capPiste(l, k); moi.piste = l; moi.rang = k; if (moi.allure > 2) moi.sensPiste = Math.sign(u.x * Math.cos(cap) - u.z * Math.sin(cap)) || 1; } else moi.piste = null;
  moi.perte = ou === 'route' ? 0 : borne(R[ou] / 100 * moi.profil.terrain, 0, 0.75);
  if (moi.mordue) moi.perte = Math.min(0.85, moi.perte + moi.mordue * R.poidsMort / 100);
  if (ou !== 'route' && moi.perte && moi.auSol && moi.allure > 8 && Math.random() < (ou === 'sable' ? 0.7 : 0.25)) // la poussière le montre
    jeter(p.vsub(avant.scale(1.5)).vadd(moi.droite.scale(hasard(0.9))).vsub(moi.haut.scale(0.4)), [u.x * 0.4 + hasard(1), 1 + Math.random(), u.z * 0.4 + hasard(1)], ou === 'sable' ? '#e6cb8f' : '#a89e90', 0.28, 0.5, 0.2, 2);
}
function pas(reel) { // rend le temps écoulé dans le jeu
  const dt = etat.lenteur > 0 ? reel * 0.2 : reel; // les gros chocs ralentissent le temps
  etat.lenteur -= reel;
  monde.gravity.set(0, -pesanteur(), 0);
  // cannon-es applique le frottement par pas et non par seconde : sans ce PAS, tout colle au moindre contact
  monde.frictionGravity.set(0, -pesanteur() * PAS, 0);
  for (const v of rivaux) { const m = R.masseCible * v.type.masse; if (v.corps.mass !== m) { v.corps.mass = m; v.corps.updateMassProperties(); } }
  if (!partie.lancee && !partie.essai) lacher();
  tater(); trier();
  monde.step(PAS, dt, 12);
  frotter(dt);
  proches = null; // hors du pas de physique, rien n'est ignoré
  for (const v of rivaux) if (v.morte && (v.morte += dt) > 4 && !v.vaincu) renaitre(v);
  compter(dt); animerPouvoirs(dt); animerSpeciaux(dt); animerObjets(dt); animerZombies(dt); animerColosses(dt); animerMorceaux(dt); animerCourse(); animerMission(dt);
  if (!partie.garage || partie.essai) etat.secousse = Math.max(0, etat.secousse - reel * 1.8);
  return dt;
}

export {
  brancher, borne, vers, hasard, flamber, memoire, R, origine, base, pouvoirs, pesanteur, etat, monde, CASE, N, DEMI, carte, route, surRoute, capRoute, pointRoute, niveaux, hauteur, nature, dalle, LARGEUR, EPAISSEUR, REBORD, pistes, distPiste, pointPiste, portes, passerelles, tablier, sol,
  RAYON, NEUTRE, moi, chef, rivaux, voitures, placer, remettre, PALIERS, surLaRoute, renaitre, TAILLE, MILIEU, TROUPE, zombies, hausse, toucher, abimer, GEANT, PORTEE, ECRASE, colosses, MORCEAUX, morceaux,
  objets, murs, charger, asseoir, batir, ajouts, retraits, poserObjet, oterObjet, repousser, indicePorte, partie, progres, beta, garderProgres, BUTS, viser3, VAGUES, peintureGagnee, changerPeinture, missionOuverte, depotProche, commencer, gagner,
  prixReparation, reparable, payerReparation, cloturer, aMoi, niveau, niveauSuivant, essayer, amelioree, voiture, choisirVoiture, acheter, prixPiece, ameliorable, ameliorer, auMaximum, aSpecial, specialAchetable, acheterSpecial, flammes, chargee, utiliser, changerMode, changerStade, rentrer, palier, troupe, lieuPrise, pas,
};
