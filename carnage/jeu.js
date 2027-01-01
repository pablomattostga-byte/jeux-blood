import * as THREE from 'three';
import * as C from 'cannon-es';
import { REGLAGES } from './reglages.js';
import { PORTES, VEHICULES, CARACTERES, RIVAUX, TYPES, POUVOIRS, ZOMBIES, CIRCUITS, ATELIER, attirail } from './monde.js';
import MODELES from './modeles.js';

const $ = id => document.getElementById(id);
const borne = (x, a, b) => Math.min(b, Math.max(a, x));
const vers = (vitesse, dt) => 1 - Math.exp(-vitesse * dt); // rapprochement indépendant de la cadence

// ---------- Réglages : R contient les valeurs en cours ----------
const lignes = Object.values(REGLAGES).flatMap(g => Object.entries(g));
const origine = Object.fromEntries(lignes.map(([nom, l]) => [nom, l[0]]));
const base = JSON.stringify(origine);
const R = { ...origine };
try { // les essais du joueur survivent, sauf ceux dont la valeur d'origine a changé depuis
  const garde = JSON.parse(localStorage.getItem('carnage')), avant = JSON.parse(garde.base);
  for (const nom in R) if (nom in garde.valeurs && avant[nom] === origine[nom]) R[nom] = garde.valeurs[nom];
} catch {}

const pouvoirs = {}; // ceux en cours : secondes restantes
const pesanteur = () => R.gravite * (pouvoirs.lune ? 0.4 : 1);

// ---------- Monde ----------
const PAS = 1 / 120, CASE = 5, N = 160, DEMI = CASE * N / 2, BORD = DEMI - 55;
const monde = new C.World();
monde.broadphase.collisionPairs = function (w, un, deux) { // d'origine, tout est comparé à tout ; ici, seulement ce qui bouge
  for (const a of w.bodies) {
    if (a.type !== C.Body.DYNAMIC || a.sleepState === C.Body.SLEEPING) continue;
    for (const b of w.bodies) {
      if (b === a || b.dalle && !b.pres || (b.index > a.index && b.type === C.Body.DYNAMIC && b.sleepState !== C.Body.SLEEPING)) continue; // paire déjà vue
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
  for (const b of monde.bodies) if (b.dalle) b.pres = false;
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
  const c = new THREE.CatmullRomCurve3(carte.route.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  c.arcLengthDivisions = 1000;
  route.length = 0; route.push(...c.getSpacedPoints(Math.round(c.getLength() / 2.5)).slice(0, -1));
}
const surRoute = i => route[((i % route.length) + route.length) % route.length];
const capRoute = i => { const a = surRoute(i - 1), b = surRoute(i + 1); return Math.atan2(-(b.z - a.z), b.x - a.x); };
function pointRoute(x, z) { // point de route le plus proche : [indice, distance]
  let m = Infinity, k = 0;
  for (let i = 0; i < route.length; i++) { const d = (route[i].x - x) ** 2 + (route[i].z - z) ** 2; if (d < m) { m = d; k = i; } }
  return [k, Math.sqrt(m)];
}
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
      const k = borne((d - 10) / 40, 0, 1);
      h[i].push(doux + carte.relief * bosses * k * k * (3 - 2 * k) + bord / 60);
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
  if (d < LARGE) return 'route';
  return d > 14 && Math.sin(x / 38 + 1) * Math.sin(z / 33 + 2) + 0.35 * Math.sin(x / 15 - z / 19) > 0.3 ? 'sable' : 'terre';
}
// ---------- Passerelles : des dalles posées bout à bout le long d'une courbe ----------
const DALLE = 6, LARGEUR = 13, EPAISSEUR = 0.5, grille = new Map(); // grille : quelles dalles au-dessus de chaque case de 8 m
const case8 = (x, z) => Math.floor(x / 8) * 1000 + Math.floor(z / 8);
const passerelles = [];
function dresser() { grille.clear(); passerelles.length = 0; passerelles.push(...carte.passerelles.map(l => {
  const b = surRoute(l.de), f = surRoute(l.a), cap = capRoute(l.de) - l.cote * 0.1, fin = capRoute(l.a), rampe = TYPES.envol.rampe;
  const x0 = b.x + Math.sin(capRoute(l.de)) * l.cote * 5.5, z0 = b.z + Math.cos(capRoute(l.de)) * l.cote * 5.5; // le pied de la rampe
  const pente = (hauteur(x0 + Math.cos(cap) * 13, z0 - Math.sin(cap) * 13) - hauteur(x0, z0)) / 13;
  const A = [x0 + Math.cos(cap) * (rampe + 7), z0 - Math.sin(cap) * (rampe + 7)], D = [f.x + Math.sin(fin) * l.cote * 6, f.z + Math.cos(fin) * l.cote * 6];
  const k = 0.36 * Math.hypot(D[0] - A[0], D[1] - A[1]);
  const courbe = new THREE.CubicBezierCurve3(new THREE.Vector3(A[0], 0, A[1]), new THREE.Vector3(A[0] + Math.cos(cap) * k, 0, A[1] - Math.sin(cap) * k), new THREE.Vector3(D[0] - Math.cos(fin) * k, 0, D[1] + Math.sin(fin) * k), new THREE.Vector3(D[0], 0, D[1]));
  const n = Math.round(courbe.getLength() / DALLE), points = courbe.getSpacedPoints(n), haut0 = hauteur(x0, z0) + rampe * pente + 0.01075 * rampe * rampe;
  // assez haut pour passer dessous, sans jamais monter trop raide
  const besoin = points.map(p => { let m = 0; for (const [u, w] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]]) m = Math.max(m, hauteur(p.x + u, p.z + w)); return m + 3.6; });
  const lisse = points.map((_, i) => Math.max(...besoin.map((h, j) => h - 0.1 * DALLE * Math.abs(i - j))));
  const y = lisse.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n, i + 2); j++) { s += lisse[j]; c++; } return s / c; });
  y.forEach((h, i) => { const e = borne((i - 2) / 6, 0, 1); y[i] = Math.max(haut0, haut0 + (h - haut0) * e); }); // l'arrivée du saut est à plat, au niveau de la rampe
  const trou = l.trou ? Math.round(l.trou * n) : -9;
  if (l.trou) { y[trou] += l.elan ?? 0.7; y[trou - 1] += 0.15; } // un petit tremplin avant le vide
  const dalles = [];
  for (let i = 0; i < n; i++) {
    if (i === trou || i === trou + 1) continue; // le vide : 12 m moins le recouvrement
    const a = points[i], c = points[i + 1], long = Math.hypot(c.x - a.x, c.z - a.z), d = { rang: i / n, x: a.x, y: y[i], z: a.z, cap: Math.atan2(-(c.z - a.z), c.x - a.x), long, pente: (y[i + 1] - y[i]) / long };
    d.passerelle = l; dalles.push(d);
    const vues = new Set();
    for (let u = -1; u <= long + 1; u += 1.5) for (let w = -LARGEUR / 2; w <= LARGEUR / 2; w += 1.625) vues.add(case8(d.x + Math.cos(d.cap) * u + Math.sin(d.cap) * w, d.z - Math.sin(d.cap) * u + Math.cos(d.cap) * w));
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
    const dx = x - d.x, dz = z - d.z, c = Math.cos(d.cap), s = Math.sin(d.cap), u = dx * c - dz * s;
    if (u < -0.3 || u > d.long + 0.3 || Math.abs(dx * s + dz * c) > LARGEUR / 2) continue;
    const ici = d.y + u * d.pente;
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

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dca36c');
scene.fog = new THREE.Fog('#dca36c', 90, 330);
scene.add(new THREE.HemisphereLight('#fff3e0', '#6b6460', 1.7));
const soleil = new THREE.DirectionalLight('#fff', 2.2);
soleil.castShadow = true;
soleil.shadow.mapSize.set(1024, 1024);
Object.assign(soleil.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 110 });
scene.add(soleil, soleil.target);

const decor = []; // ce que le circuit suivant remplacera : [image, corps…]
function terrasser() { // le sol
  const points = [], uv = [], faces = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const a = i * (N + 1) + j;
    points.push(i * CASE - DEMI, niveaux[i][j], DEMI - j * CASE); uv.push(i / N, j / N);
    if (i < N && j < N) faces.push(a, a + N + 1, a + 1, a + N + 2, a + 1, a + N + 1);
  }
  const corps = new C.Body({ mass: 0, shape: new C.Heightfield(niveaux, { elementSize: CASE }) });
  corps.position.set(-DEMI, 0, DEMI);
  corps.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  monde.addBody(corps); decor.push(corps);
  scene.background.set(carte.ciel); scene.fog.color.set(carte.ciel);

  // une seule grande image, vue du ciel : damier et route
  const T = 2048, e = T / (2 * DEMI), toile = Object.assign(document.createElement('canvas'), { width: T, height: T }), d = toile.getContext('2d');
  d.scale(e, e); d.translate(DEMI, DEMI);
  d.fillStyle = carte.sol[0]; d.fillRect(-DEMI, -DEMI, 2 * DEMI, 2 * DEMI);
  d.fillStyle = carte.sol[1];
  for (let x = -DEMI; x < DEMI; x += 8) for (let z = -DEMI; z < DEMI; z += 8) if ((x + z) / 8 & 1) d.fillRect(x, z, 8, 8);
  for (let x = -DEMI; x < DEMI; x += 4) for (let z = -DEMI; z < DEMI; z += 4) if (nature(x + 2, z + 2) === 'sable') { d.fillStyle = carte.sol[(x + z) / 4 & 1 ? 2 : 3]; d.fillRect(x, z, 4.1, 4.1); }
  const trait = (couleur, l, pointille = []) => {
    d.beginPath(); route.forEach(p => d.lineTo(p.x, p.z)); d.closePath();
    d.strokeStyle = couleur; d.lineWidth = l; d.setLineDash(pointille); d.lineJoin = 'round'; d.stroke();
  };
  trait('#d8d2c6', 17); trait('#56535a', 15.6); trait('#4d4a51', 15.6, [6, 6]); trait('#e8dfc8', 0.7, [4, 6]);
  const map = new THREE.CanvasTexture(toile);
  map.anisotropy = 8; map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(faces); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map }));
  mesh.receiveShadow = true; scene.add(mesh); decor.push(mesh);
}

// Un modèle 3D de modeles.js, déplié en triangles : dim = taille voulue (les côtés absents suivent), peint = couleur de carrosserie, roues = où tomber sur les essieux
const MOYEU = -0.3; // hauteur du centre des roues quand la voiture repose
const octets = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer, tsl = { h: 0, s: 0, l: 0 };
function deplier({ m, dim, x = 0, y = 0, z = 0, peint, blanche, roues }) { // blanche : c'est la carrosserie blanche qu'on repeint
  const d = MODELES[m], p = d.pts ??= new Int16Array(octets(d.p)), t = d.tri ??= new Uint16Array(octets(d.t)), k = d.kul ??= new Uint8Array(octets(d.k)), pos = [], col = [];
  const base = dim.findIndex(v => v), [sx, sy, sz] = [0, 1, 2].map(i => (dim[i] ?? dim[base] / d.dim[base] * d.dim[i]) / d.dim[i]), bout = d.dim[0] / 2;
  const reperes = !roues || !d.essieux ? null : [[-bout, -bout * sx], ...[[d.essieux[1], -roues], [d.essieux[0], roues]].flatMap(([o, r]) => [[o - 0.36, r - 0.5], [o + 0.36, r + 0.5]]), [bout, bout * sx]];
  const long = v => { // chaque passage de roue tombe en face de sa roue sans se déformer ; le reste s'étire
    if (!reperes) return v * sx;
    const n = Math.max(1, reperes.findIndex(([o]) => v <= o)), [a, A] = reperes[n - 1], [b, B] = reperes[n];
    return A + (v - a) / (b - a) * (B - A);
  };
  const toit = d.dim[1], aile = 0.56; // en hauteur aussi : l'aile à la taille de la roue, l'habitacle s'étire au-dessus
  const haut = v => !reperes ? v * sy + y : v < aile ? MOYEU + (v - 0.15) * 1.4 : MOYEU + (aile - 0.15) * 1.4 + (v - aile) / (toit - aile) * (toit * sy + y - MOYEU - (aile - 0.15) * 1.4);
  const teintes = d.c.map(c => new THREE.Color(c));
  if (peint) { // toutes les nuances de la couleur vive dominante passent à la nouvelle, plus ou moins claires
    const vif = teintes.find(c => { c.getHSL(tsl, THREE.SRGBColorSpace); return blanche ? tsl.l > 0.8 : tsl.s > 0.3 && tsl.l > 0.2; }) ?? teintes[0], { h, s, l } = vif.getHSL({}, THREE.SRGBColorSpace), neuve = new THREE.Color(peint);
    for (const c of teintes) {
      c.getHSL(tsl, THREE.SRGBColorSpace); const ecart = Math.abs(tsl.h - h);
      if (!blanche ? Math.min(ecart, 1 - ecart) < 0.06 && tsl.s > 0.25 : tsl.l > 0.7) c.copy(neuve).multiplyScalar(borne((tsl.l / l) ** 2, 0.4, 1.8));
    }
  }
  for (let i = 0; i < t.length; i++) {
    const j = t[i] * 3, c = teintes[k[i / 3 | 0]];
    pos.push(long(p[j] * d.e) + x, haut(p[j + 1] * d.e), p[j + 2] * d.e * sz + z); col.push(c.r, c.g, c.b);
  }
  return [pos, col];
}
function pantin({ membres }, [sx, sy, sz], bras, garde = () => true) { // un personnage : bras = angle des bras vers l'avant
  const pos = [], uv = [];
  for (const [nom, b] of Object.entries(membres)) if (garde(nom)) {
    let haut = -1e9; for (let i = 1; i < b.p.length; i += 3) haut = Math.max(haut, b.p[i]);
    const a = nom.startsWith('arm') ? bras : 0, c = Math.cos(a), n = Math.sin(a), pivot = haut - 0.2;
    for (let i = 0; i < b.p.length; i += 3) { const x = b.p[i], y = b.p[i + 1] - pivot; pos.push((x * c - y * n) * sx, (x * n + y * c + pivot) * sy, b.p[i + 2] * sz); }
    uv.push(...b.uv);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}
function peauDe({ image }) { const t = new THREE.TextureLoader().load(image); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t }); }

function modele(blocs) { // des cubes colorés et des modèles 3D fondus en une seule forme
  const pos = [], col = [];
  for (const b of blocs) {
    if (b.m) { const [p, c] = deplier(b); for (const v of p) pos.push(v); for (const v of c) col.push(v); continue; }
    const [l, h, p, x, y, z, c, a = 0, cap = 0] = b, g = new THREE.BoxGeometry(l, h, p).rotateY(cap).rotateZ(a).translate(x, y, z).toNonIndexed(), k = new THREE.Color(c);
    pos.push(...g.attributes.position.array);
    for (let i = 0; i < 36; i++) col.push(k.r, k.g, k.b);
  }
  const geo = new THREE.BufferGeometry();
  for (const [nom, t] of [['position', pos], ['color', col]]) geo.setAttribute(nom, new THREE.Float32BufferAttribute(t, 3));
  geo.computeVertexNormals(); // une par face : les arêtes restent nettes
  return geo;
}
function troupeau(blocs, max, matiere = new THREE.MeshLambertMaterial({ vertexColors: true })) { // beaucoup d'exemplaires d'un modèle, dessinés d'un coup
  const m = new THREE.InstancedMesh(blocs.isBufferGeometry ? blocs : modele(blocs), matiere, max);
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m);
  return m;
}

function daller() { // les passerelles : tout en une seule forme, et un corps fixe par dalle
  const pos = [], nor = [], col = [], P = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), un = new THREE.Vector3(1, 1, 1), K = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const bloc = (l, h, e, x, y, z, couleur) => {
    const g = new THREE.BoxGeometry(l, h, e).translate(x, y, z).applyMatrix4(M).toNonIndexed(); K.set(couleur);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < 36; i++) col.push(K.r, K.g, K.b);
  };
  const fixe = (l, h, e, x, y, z) => {
    const c = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(l / 2, h / 2, e / 2)) });
    c.position.copy(P.set(x, y, z).applyMatrix4(M)); c.quaternion.copy(Q); c.aabbNeedsUpdate = true; c.dalle = true; monde.addBody(c); decor.push(c); // ignoré tant qu'aucune voiture n'est près
  };
  for (const l of passerelles) l.dalles.forEach((d, i) => {
    Q.setFromAxisAngle(Y, d.cap).multiply(Q2.setFromAxisAngle(Z, Math.atan(d.pente)));
    M.compose(P.set(d.x, d.y, d.z), Q, un);
    const long = Math.hypot(d.long, d.long * d.pente) + 0.5, x = long / 2 - 0.25;
    fixe(long, EPAISSEUR, LARGEUR, x, -EPAISSEUR / 2, 0);
    bloc(long, EPAISSEUR, LARGEUR, x, -EPAISSEUR / 2, 0, i % 2 ? '#6b6570' : '#5b5661');
    bloc(2, 0.04, 0.5, x, 0.01, 0, '#e8dfc8');
    for (const s of [-1, 1]) bloc(long, 0.3, 0.45, x, 0.02, s * (LARGEUR / 2 - 0.22), i % 2 ? '#ff5a2b' : '#f2e6d0'); // les bords se voient de loin
    if (i % 4 !== 2 || pointRoute(d.x, d.z)[1] < 14) return;
    const h = d.y - EPAISSEUR - hauteur(d.x, d.z) + 1; // un pilier, jamais sur la route
    Q.identity(); M.compose(P.set(d.x, d.y - EPAISSEUR, d.z), Q, un);
    fixe(1.3, h, 1.3, 0, -h / 2, 0); bloc(1.3, h, 1.3, 0, -h / 2, 0, '#8a4a26'); bloc(3, 0.5, 3, 0, -0.25, 0, '#3a3532');
  });
  const geo = new THREE.BufferGeometry();
  for (const [nom, t] of [['position', pos], ['normal', nor], ['color', col]]) geo.setAttribute(nom, new THREE.Float32BufferAttribute(t, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.castShadow = m.receiveShadow = true; scene.add(m); decor.push(m);
}

// ---------- Voitures : l'avant est +x, la droite +z ----------
const RAYON = 0.42, REPOS = 0.47;
const AVANT = new C.Vec3(1, 0, 0), HAUT = new C.Vec3(0, 1, 0), DROITE = new C.Vec3(0, 0, 1);

// Ce qu'un véhicule multiplie quand sa ligne n'en dit rien, et la forme de base : [longueur, hauteur, largeur], puis le recul de la cabine
const NEUTRE = { masse: 1, vitesse: 1, acceleration: 1, direction: 1, adherence: 1, coup: 1, controle: 1, courbe: 1, angle: 1, charge: 1, turbo: 1, terrain: 1, degats: 1, plus: [] };
function habiller(v, ligne) { // donne à la voiture la forme, le poids et le caractère d'un véhicule
  const p = v.profil = { ...NEUTRE, ...ligne }, [l, h, e] = p.caisse, [cl, ch, ce, cx] = p.cabine, y = h / 2 - 0.2, cy = h - 0.2 + ch / 2 - 0.02;
  for (const f of [...v.corps.shapes]) v.corps.removeShape(f);
  v.corps.mass = 1000 * p.masse;
  v.corps.addShape(new C.Box(new C.Vec3(l / 2, h / 2, e / 2)), new C.Vec3(0, y, 0));
  v.corps.addShape(new C.Box(new C.Vec3(cl / 2, ch / 2, ce / 2)), new C.Vec3(cx, cy, 0));
  v.corps.aabbNeedsUpdate = true;
  v.caisses = [[0, (h - 0.75) / 2, 0, l / 2, (h + 0.35) / 2, e / 2 + 0.1], [cx, cy, 0, cl / 2, ch / 2, ce / 2]]; // centre puis demi-tailles : avant, haut, droite
  for (const t of v.toles.splice(0)) { v.auto.remove(t); t.geometry.dispose(); t.material.dispose(); }
  const tole = new THREE.Mesh(modele([{ m: p.modele, dim: [l, h + ch + 0.25, e + 0.1], y: -0.38, peint: p.couleur, blanche: p.blanche, roues: l / 2 - 0.68 }, ...p.plus, ...attirail(p, p.niveaux ?? { parechocs: 2, moteur: 2, blindage: 1 })]), new THREE.MeshLambertMaterial({ vertexColors: true }));
  tole.castShadow = tole.receiveShadow = true; v.auto.add(tole); v.toles.push(tole);
  for (const t of v.toles) { t.userData.neuf = t.geometry.attributes.position.array.slice(); t.userData.couleur = t.material.color.clone(); }
  v.roues.forEach((r, i) => {
    const x = (i < 2 ? 1 : -1) * (l / 2 - 0.68), z = (i % 2 ? 1 : -1) * (e / 2 - 0.02);
    r.pivot.position.set(x, 0, z - Math.sign(z) * 0.15); r.axe.scale.z = -Math.sign(z); // dessinée sous l'aile, jante dehors
    v.vehicule.wheelInfos[i].chassisConnectionPointLocal.set(x, 0.07, z);
  });
}
const formeRoue = new THREE.Mesh(modele([{ m: 'roue', dim: [RAYON * 2, RAYON * 2, 0.36], y: -RAYON }]), new THREE.MeshLambertMaterial({ vertexColors: true }));
function creerVoiture(ligne, type) {
  const corps = new C.Body({ allowSleep: false, mass: 1000, angularDamping: 0.25, linearDamping: 0.01 });
  const vehicule = new C.RaycastVehicle({ chassisBody: corps });
  const auto = new THREE.Group();
  scene.add(auto);
  const roues = [[1.32, -0.88], [1.32, 0.88], [-1.32, -0.88], [-1.32, 0.88]].map(([x, z]) => {
    vehicule.addWheel({
      radius: RAYON, suspensionRestLength: REPOS, maxSuspensionTravel: 0.4,
      chassisConnectionPointLocal: new C.Vec3(x, 0.07, z),
      directionLocal: new C.Vec3(0, -1, 0), axleLocal: new C.Vec3(0, 0, 1),
      useCustomSlidingRotationalSpeed: true, customSlidingRotationalSpeed: -35, // les roues tournent dans le vide
    });
    const pivot = new THREE.Group(), axe = formeRoue.clone(); axe.castShadow = true;
    pivot.position.set(x, 0, z); pivot.add(axe); auto.add(pivot);
    return { pivot, axe };
  });
  vehicule.addToWorld(monde);
  const v = {
    corps, vehicule, auto, toles: [], roues, avant: new C.Vec3(), haut: new C.Vec3(), droite: new C.Vec3(), avantDV: new C.Vec3(),
    cmd: { volant: 0, gaz: 0, frein: 0, main: 0, saut: 0, haut: 0 }, volant: 0, auSol: 0, tempsAir: 0, tempsSol: 0, figure: null, figures: [], saute: false, touche: -1, tenu: 0, demande: 0, tempsDos: 0, cogne: -9, glisse: 0, allure: 0, vie: 1, morte: 0,
    type, heurte: -9, charge: 0, palier: 0, turbo: 0, sortie: 0, sens: 0, cap: 0, lance: 0, perte: 0, travers: 0, etape: 0, voie: 0, loin: 0, bloquee: 0, recule: 0, colle: 0, sensRoute: 1, attaque: false, humeur: 0, rancune: 0,
  };
  corps.addEventListener('collide', e => { // premier contact, avant que la physique ne réponde
    const k = e.contact, force = Math.abs(k.getImpactVelocityAlongNormal());
    if (v.tempsAir > 0.3 && v.touche < 0 && e.body.mass === 0) v.touche = monde.time; // la caisse a touché avant les roues ; frotter le bord du tremplin en partant ne compte pas
    if (force > 4) bosses.push([v, k.bi.position.vadd(k.ri), force]);
    if (type && e.body === moi.corps) heurt = { v, point: k.bi.position.vadd(k.ri), moi: moi.corps.velocity.clone(), elle: corps.velocity.clone() };
  });
  habiller(v, ligne);
  return v;
}
const bosses = []; // tôles à enfoncer à la fin du pas
let heurt = null;
// Le chef du circuit : sa voiture est à gagner
const typeChef = () => { const v = VEHICULES.find(v => v.trophee === CIRCUITS.indexOf(carte)); return { ...v, ...v.chef, caractere: 'chef', niveaux: { parechocs: 3, moteur: 3, blindage: 3 } }; };
const moi = creerVoiture(VEHICULES[0]), chef = creerVoiture(typeChef(), typeChef()), rivaux = [chef, ...RIVAUX.map(t => creerVoiture(t, t))], voitures = [moi, ...rivaux];
const { corps, auto, cmd, avant } = moi;

function placer(v, x, z, cap, y = -Infinity) {
  v.corps.position.set(x, Math.max(y, hauteur(x, z)) + 1.3, z);
  v.corps.quaternion.setFromEuler(0, cap, 0);
  v.corps.velocity.setZero(); v.corps.angularVelocity.setZero();
  v.avantDV.setZero(); v.tempsAir = v.tempsDos = v.charge = v.palier = v.turbo = v.sortie = v.sens = v.travers = v.tempsSol = v.demande = 0;
  v.figure = null; v.figures.length = 0; v.saute = false; v.touche = -1;
}
function remettre(v = moi) {
  const p = v.corps.position;
  v.corps.vectorToWorldFrame(AVANT, v.avant);
  placer(v, p.x, p.z, Math.atan2(-v.avant.z, v.avant.x), p.y);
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
  const angle = -v.volant * profil.direction * THREE.MathUtils.degToRad(R.braquage + (R.braquageVite - R.braquage) * Math.sqrt(part));

  const partSol = borne(part / (1 - v.perte), 0, 1.5); // hors de la route, le sol colle : moins de reprise et de pointe
  let pousse = 0, frein = 1.5; // sans gaz, le moteur retient un peu
  if (v.morte) frein = 0;
  else if (cmd.frein) { if (allure > 1) frein = R.freinage; else { frein = 0; pousse = -reprise * 0.6 * (1 - borne(-allure / 12, 0, 1)); } }
  else if (cmd.gaz) { frein = 0; pousse = reprise * (1 - v.perte) * Math.max(0, 1 - partSol * partSol); if (allure < -1) frein = R.freinage; }

  v.vehicule.wheelInfos.forEach((r, i) => {
    const arriere = i > 1;
    r.steering = arriere ? 0 : v.sens ? v.sens * Math.min(0.6, Math.atan2(v.glisse, Math.max(1, allure)) * 0.8) : angle; // en dérapage, les roues contre-braquent
    r.engineForce = pousse * masse / 4;
    r.brake = frein * masse * dt / 4;
    r.frictionSlip = R.adherence * profil.adherence * (arriere ? R.arriere * (cmd.main ? R.derapage : 1) : 1) * (v.travers > 0 ? 0.12 : 1);
    r.rollInfluence = R.roulis;
    r.suspensionStiffness = v.morte ? 0 : R.raideur; // une épave n'a plus de roues
    r.dampingCompression = v.morte ? 0 : R.amorti * Math.sqrt(R.raideur);
    r.dampingRelaxation = r.dampingCompression * 1.2;
  });
  if (cmd.main && !cmd.gaz) for (const i of [2, 3]) v.vehicule.wheelInfos[i].brake = R.freinage * masse * dt / 4;

  if (v.auSol > 2 && allure > 5 && !v.sens) { // le dérapage s'ouvre jusqu'à l'angle voulu, sans tête-à-queue
    const a = Math.atan2(corps.velocity.dot(droite), allure), trop = Math.abs(a) - THREE.MathUtils.degToRad(R.angleDerapage);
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
    if (son && R.sonChocs) bouffee(0.5, 300, 0.25);
    for (let i = 0; i < 12; i++) jeter(p.vsub(v.haut.scale(0.4)), [u.x * 0.6 + hasard(5), hasard(1), u.z * 0.6 + hasard(5)], '#e6cb8f', 0.3, 0.4, 0.1, 2);
  }
  if (!v.figure && v.tempsAir > 0.1 && p.y - sol(p.x, p.z, p.y) > 1.5 && (v.demande > 0 || (v.figures.length && cmd.saut))) {
    const x = cmd.volant, y = cmd.haut, penche = Math.abs(y) > Math.abs(x);
    v.demande = 0;
    v.figure = { reste: 2 * Math.PI, ...Math.max(Math.abs(x), Math.abs(y)) < 0.35 ? { nom: 'Toupie', axe: 'haut', sens: 1 }
      : penche ? { nom: y > 0 ? 'Salto avant' : 'Salto arrière', axe: 'droite', sens: -Math.sign(y) } : { nom: 'Tonneau', axe: 'avant', sens: Math.sign(x) } };
    if (son && R.sonChocs) bouffee(0.35, 900, 0.3);
  }
  const f = v.figure;
  if (f) {
    if (v.auSol || v.touche > 0 || p.y - sol(p.x, p.z, p.y) < 0.7) return manquer();
    const vite = Math.min(2 * Math.PI / R.dureeFigure, f.reste / dt), a = v[f.axe];
    w.set(a.x * f.sens * vite, a.y * f.sens * vite, a.z * f.sens * vite);
    if ((f.reste -= vite * dt) < 1e-4) { v.figures.push(f.nom); v.figure = null; w.setZero(); note(520 * 1.25 ** v.figures.length, 0.12, 0.2, 'square'); }
  } else if (v.figures.length && !v.auSol && v.haut.y < 0.4 && p.y - sol(p.x, p.z, p.y) < 1) manquer();
}
function manquer() {
  moi.corps.angularVelocity.scale(0.5, moi.corps.angularVelocity);
  moi.figure = null; moi.figures.length = 0;
  annoncer('Raté'); note(160, 0.25, 0.2, 'square');
}
const prixDuVol = t => Math.round(t * t * 5) * 10, virgule = t => t.toFixed(1).replace('.', ',');
function recevoir(vol, haut) { // sur ses roues : plus il y a de figures, plus le turbo est fort
  const l = moi.figures.splice(0), n = Math.min(3, l.length), points = 40 * l.length * new Set(l).size;
  moi.turbo = PALIERS[n].duree * R.boostFigure;
  // sauter sur place ne recharge pas le chrono : il faut un tremplin ou une bosse
  const nom = l.length > 1 ? `${l.length} figures` : l[0];
  if (vol) partie.figure++;
  gagner(vol ? 'vol' : 'figure', (haut ? l.length * R.gainFigure : 0) + vol * R.gainVol, points + prixDuVol(vol), vol ? `${nom}, vol ${virgule(vol)} s` : nom);
  if (son && R.sonChocs) bouffee(0.5 + n * 0.15, 700, 0.3 + n * 0.15);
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
      if (son && R.sonChocs) bouffee(0.5 + v.palier * 0.15, 700, 0.3 + v.palier * 0.15);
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
  const angle = -v.sens * Math.atan2(u.x * v.droite.x + u.z * v.droite.z, v.allure), vise = THREE.MathUtils.degToRad(R.angleDerapage * v.profil.angle) * dose;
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
  if (p.y < -10 || Math.max(Math.abs(p.x), Math.abs(p.z)) > DEMI - 3) surLaRoute(v, pointRoute(p.x, p.z)[0]);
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
let dernierHeurt = -1, lenteur = 0;
function surLaRoute(v, i, voie = 0) { // voie : décalage vers la droite, en mètres
  const p = surRoute(i), c = capRoute(i);
  v.etape = ((i % route.length) + route.length) % route.length; placer(v, p.x + Math.sin(c) * voie, p.z + Math.cos(c) * voie, c);
}
const devant = v => ((v.etape - moi.etape + route.length * 1.5) % route.length) - route.length / 2; // son avance sur moi, en points de route
// Ce que son caractère lui fait faire : une place sur la largeur de la route, une vitesse, et parfois droit sur moi.
const plan = { voie: 0, vite: 0, droit: false };
function decider(v, dt) {
  const nom = v.rancune > 0 && !['froussard', 'chef'].includes(v.type.caractere) ? 'belier' : v.type.caractere, k = CARACTERES[nom]; // une voiture que j'ai cognée m'en veut
  const p = v.corps.position, q = corps.position, dx = p.x - q.x, dz = p.z - q.z, dist = Math.hypot(dx, dz), c = capRoute(moi.etape);
  const avance = dx * Math.cos(c) - dz * Math.sin(c), cote = Math.sign(dx * Math.sin(c) + dz * Math.cos(c)) || 1; // devant ou derrière moi, à ma droite ou à ma gauche
  const portee = k.portee * R.agressivite, mienne = Math.max(0, moi.allure), face = nom === 'kamikaze';
  const meute = borne(1 - devant(v) / 250 * R.meute, 0.7, 1.45); // celles de derrière forcent, celles de devant lèvent le pied
  plan.voie = nom === 'zinzin' ? 6.5 * Math.sin(monde.time * 1.2 + v.corps.id) : v.voie;
  plan.vite = R.allureCible * carte.allure / 3.6 * v.type.allure * meute * (0.6 + 0.4 * v.vie);
  plan.droit = false;
  v.rancune -= dt; v.humeur -= dt;
  if (v.attaque) {
    if (v.humeur < 0 || dist > portee * 1.5 + 20 || (face && avance < -6)) {
      v.attaque = false; v.humeur = k.calme * (0.6 + Math.random() * 0.8);
      if (v.sensRoute < 0) { v.sensRoute = 1; v.etape = pointRoute(p.x, p.z)[0]; }
    }
  } else if (v.humeur < 0 && dist < portee && partie.duree > 4 && v.haut.y > 0.5 && (!face || (avance > 45 && moi.loin < 10))
    && (nom === 'froussard' || rivaux.filter(a => a.attaque && a.type.caractere !== 'froussard').length < 1 + 2 * R.agressivite)) { // jamais toutes à la fois
    v.attaque = true; v.humeur = k.hargne;
    if (face) { v.sensRoute = -1; v.etape = pointRoute(p.x, p.z)[0]; }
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
function conduire(v, dt) {
  const c = v.cmd, p = v.corps.position, vite = Math.max(0, v.allure);
  c.gaz = c.frein = c.volant = 0;
  if (!partie.lancee || partie.garage || v.morte || !R.allureCible || pouvoirs.panne) return;
  decider(v, dt);
  const s = v.sensRoute, loin = i => (surRoute(i).x - p.x) ** 2 + (surRoute(i).z - p.z) ** 2;
  let mieux = 0; // projetée en avant par un choc, elle ne doit pas faire demi-tour
  for (let k = 3; k < 25; k += 3) if (loin(v.etape + k * s) < loin(v.etape + mieux * s)) mieux = k;
  v.etape += mieux * s;
  for (let k = 0; k < 8 && loin(v.etape) < 169; k++) v.etape += s;
  v.etape = (v.etape + route.length) % route.length;
  const voie = borne(plan.voie, -7, 7), angle = (x, z) => Math.atan2((x - p.x) * v.droite.x + (z - p.z) * v.droite.z, (x - p.x) * v.avant.x + (z - p.z) * v.avant.z);
  const angleVers = i => { const q = surRoute(i), cap = capRoute(i); return angle(q.x + Math.sin(cap) * voie, q.z + Math.cos(cap) * voie); };
  const d = s > 0 && !plan.droit && tablier(p.x, p.z, p.y); // montée par la rampe, elle suit la passerelle jusqu'au bout
  if (d) {
    const l = d.passerelle, q = l.lieu(Math.min(1, d.rang + 3 / l.points.length), borne(voie, -4, 4));
    v.etape = Math.round(l.de + (l.a - l.de) * d.rang);
    c.volant = borne(angle(q.x, q.z) * 1.8, -1, 1); c.gaz = +(vite < Math.max(16, plan.vite)); return;
  }
  let a = angleVers(v.etape + s * Math.round(vite * 0.12)), virage = Math.abs(angleVers(v.etape + s * (5 + Math.round(vite * 0.45))));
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
  const lance = Math.min(9, force * 0.45 * Math.sqrt(v.type.masse / moi.profil.masse)) * R.brutalite;
  u.x -= x * lance; u.z -= z * lance; u.y += lance * 0.12;
  w.y += borne((r.x * z - r.z * x) * lance * 0.12, -1.6, 1.6);
  moi.travers = Math.max(moi.travers, 0.7); moi.avantDV.copy(u);
  choc(force * 0.7, 0, true);
  for (let i = 0; i < force; i++) jeter(h.point, [u.x * 0.5 + hasard(6), hasard(3) + 4, u.z * 0.5 + hasard(6)], '#ffb02e', 0.1, 0.6);
  v.humeur = Math.min(v.humeur, 0.6); // le coup est porté, elle se dégage avant de revenir
  blesser(v, force * 0.4); abimer(force * 0.007 * R.fragilite / Math.sqrt(moi.profil.masse));
}
function frotter(dt) { // pousser une voiture gaz ouverts l'use petit à petit
  if (!cmd.gaz || corps.velocity.length() < 4) return;
  for (const v of rivaux) if (!v.morte && monde.contacts.some(k => (k.bi === corps && k.bj === v.corps) || (k.bj === corps && k.bi === v.corps))) {
    v.colle += dt;
    if (v.colle > 1.2) v.humeur = Math.min(v.humeur, 0); // collée depuis trop longtemps : elle lâche prise
    v.heurte = Math.max(v.heurte, monde.time - 0.3); // à mon crédit
    if (Math.random() < dt * 40) jeter(corps.position.vadd(v.corps.position).scale(0.5), [hasard(4), 2 + hasard(2), hasard(4)], '#ffb02e', 0.1, 0.4);
    blesser(v, R.usure * dt);
  } else v.colle = Math.max(0, v.colle - dt);
}

function heurter(h) { // le joueur percute un adversaire : la physique a répondu, on en rajoute
  const { v } = h, a = corps.position, b = v.corps.position, dist = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const vers = [(b.x - a.x) / dist, (b.z - a.z) / dist], rel = [h.moi.x - h.elle.x, h.moi.z - h.elle.z];
  const force = Math.min(45, rel[0] * vers[0] + rel[1] * vers[1]);
  if (force < 3 || monde.time - v.heurte < 0.25) return;
  const mien = h.moi.x * vers[0] + h.moi.z * vers[1];
  dernierHeurt = v.heurte = monde.time;
  if (force - mien > mien * 1.3) return encaisser(h, force, ...vers);
  if (force > 5) { v.rancune = 12; v.humeur = Math.min(v.humeur, 1); }
  const n = Math.hypot(...rel), d = [vers[0] + rel[0] / n, vers[1] + rel[1] / n], l = Math.hypot(...d), x = d[0] / l, z = d[1] / l;
  const u = v.corps.velocity, w = v.corps.angularVelocity, { masse, coup } = moi.profil, lance = force * coup / Math.max(1, Math.sqrt(v.type.masse)); // les lourdes volent moins
  u.x += x * lance * R.projection; u.z += z * lance * R.projection; u.y += lance * R.soulevement;
  w.x += z * lance * R.culbute; w.z -= x * lance * R.culbute; // le toit part dans le sens du coup
  corps.velocity.lerp(h.moi, Math.min(0.95, R.percee * Math.sqrt(masse)), corps.velocity);
  moi.avantDV.copy(corps.velocity); v.avantDV.copy(u);
  choc(force * 0.7, 0, true);
  if (force > 7 && !v.morte) gagner('coup');
  if (force > 10) lenteur = Math.max(lenteur, force * 0.008 * R.ralenti);
  for (let i = 0; i < force; i++) jeter(h.point, [u.x * 0.5 + hasard(7), hasard(4) + 5, u.z * 0.5 + hasard(7)], i % 3 ? '#ffb02e' : v.type.couleur, i % 3 ? 0.1 : 0.22, 0.7);
  blesser(v, force * coup);
}
const parMoi = v => monde.time - v.heurte < 4; // ce qui lui arrive après mon coup est à mon crédit
function blesser(v, degats) {
  if (v.morte) return;
  v.vie -= degats / (R.solidite * v.type.solidite) * (v.haut.y < 0.3 ? R.acharnement : 1);
  if (v.vie <= 0) exploser(v);
}
function exploser(v) {
  const p = v.corps.position;
  v.vie = 0; v.morte = PAS;
  v.corps.velocity.y += 9;
  v.corps.angularVelocity.set(hasard(7), hasard(3), hasard(7));
  v.avantDV.copy(v.corps.velocity);
  for (const t of v.toles) t.material.color.set('#1b1817');
  for (const r of v.roues) r.pivot.visible = false;
  for (let i = 0; i < 6; i++) bosseler(v, p.vadd(new C.Vec3(hasard(2), hasard(1), hasard(2))), 20);
  for (let i = 0; i < 24; i++) jeter(p, [hasard(13), 9 + hasard(7), hasard(13)], i % 2 ? '#1d1b1a' : v.type.couleur, i < 4 ? 0.7 : 0.3, 3);
  if (parMoi(v)) { const k = CARACTERES[v.type.caractere].prime ?? 1; gagner('explosion', R.gainExplosion * k, 200 * k, v === chef ? chef.type.nom : k > 1 ? CARACTERES[v.type.caractere].nom : ''); lenteur = Math.max(lenteur, 0.6 * R.ralenti); }
  souffler(p, parMoi(v), v === chef ? 1.8 : 1);
  if (v !== chef || !parMoi(v)) return;
  v.vaincu = true;
  if (progres.voitures.includes(v.type.nom)) return;
  progres.voitures.push(v.type.nom); garderProgres();
  annoncer(`${v.type.nom} est à toi !`, 1.6); [392, 523, 659, 784, 1047].forEach((hz, i) => note(hz, 0.35, 0.25, 'square', i * 0.1));
}
function souffler(p, mien, taille) { // voiture ou baril : le feu, le bruit, et tout ce qui est autour
  const loin = p.distanceTo(corps.position), large = Math.max(1, taille); // un gros souffle porte plus loin
  for (let i = 0; i < 40 * taille; i++) jeter(p, [hasard(9), 3 + hasard(5), hasard(9)], ['#ff5a1f', '#ffb02e', '#fff0b0'][i % 3], 0.8 * taille, 0.7, 0, 2);
  secousse = Math.max(secousse, 1 / (1 + (loin / 40) ** 2));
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
function renaitre(v, i, voie = hasard(4)) { // une neuve, sur la route, devant le joueur
  for (let k = 0; i === undefined && k < 12; k++) { // là où il n'y a personne
    const e = moi.etape + 70 + Math.round(Math.random() * 40), q = surRoute(e);
    if (k === 11 || rivaux.every(a => a === v || Math.hypot(a.corps.position.x - q.x, a.corps.position.z - q.z) > 14)) i = e;
  }
  surLaRoute(v, i, voie);
  v.vie = 1; v.morte = 0; v.vaincu = false; v.heurte = -9; v.attaque = false; v.sensRoute = 1; v.rancune = 0; v.humeur = Math.random() * 4;
  for (const r of v.roues) r.pivot.visible = true;
  for (const t of v.toles) t.material.color.copy(t.userData.couleur);
  debosseler(v);
}

// ---------- Tôle froissée ----------
const coin = new THREE.Vector3();
function bosseler(v, point, force) {
  for (const t of v.toles) {
    const ici = t.worldToLocal(coin.copy(point)), pos = t.geometry.attributes.position, neuf = t.userData.neuf;
    for (let i = 0; i < pos.count; i++) {
      const x = neuf[i * 3], y = neuf[i * 3 + 1], z = neuf[i * 3 + 2], pres = 1 - Math.hypot(x - ici.x, y - ici.y, z - ici.z) / 1.5;
      if (pres <= 0) continue;
      // le relief du froissement dépend du sommet, pour que les faces restent jointes
      const k = Math.min(0.5, pres * force * 0.025) * (0.7 + 0.3 * Math.sin(x * 9 + y * 23 + z * 14));
      const garde = v === moi ? 0.85 : 0.62; // jamais enfoncé de plus que ça : la tienne reste une voiture
      pos.setX(i, x * Math.max(garde, pos.getX(i) / (x || 1) - k / 2));
      pos.setY(i, y * Math.max(garde, pos.getY(i) / (y || 1) - k));
      pos.setZ(i, z * Math.max(garde, pos.getZ(i) / (z || 1) - k));
    }
    pos.needsUpdate = true;
  }
}
function debosseler(v) {
  for (const t of v.toles) { t.geometry.attributes.position.array.set(t.userData.neuf); t.geometry.attributes.position.needsUpdate = true; }
}

// ---------- Éclats, flammes et fumée : des cubes sans physique ----------
const hasard = a => (Math.random() * 2 - 1) * a;
const MAX = 420, eclats = [], moule = new THREE.Object3D(), teintes = {}, teinte = c => teintes[c] ??= new THREE.Color(c);
const nuee = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MAX);
nuee.frustumCulled = false; scene.add(nuee);
function jeter(p, v, couleur, taille, duree, poids = 1, gonfle = 0) {
  if (eclats.length >= MAX) eclats.shift();
  eclats.push({ p: [p.x, p.y, p.z], v, couleur, taille, duree: duree * (0.7 + Math.random() * 0.6), poids, gonfle, age: 0, tour: hasard(9) });
}
function animerEclats(dt) {
  for (const v of voitures) if (v.vie < 0.65 && Math.random() < dt * 45 * (1 - v.vie)) { // elle fume, puis elle brûle
    const feu = v.vie < 0.3 && Math.random() < 0.5;
    jeter(v.auto.position, [hasard(1), 3, hasard(1)], feu ? '#ff7a1f' : v.vie < 0.4 ? '#2a2624' : '#77706b', 0.4, feu ? 0.5 : 1.3, 0, 1.6);
  }
  for (let i = eclats.length - 1; i >= 0; i--) {
    const e = eclats[i];
    if ((e.age += dt) > e.duree) { eclats.splice(i, 1); continue; }
    e.v[1] -= pesanteur() * e.poids * dt;
    for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt;
    const bas = sol(e.p[0], e.p[2], e.p[1]) + e.taille / 2;
    if (e.p[1] < bas) { e.p[1] = bas; e.v[1] *= -0.45; e.v[0] *= 0.7; e.v[2] *= 0.7; e.tour *= 0.6; }
  }
  eclats.forEach((e, i) => {
    moule.position.set(...e.p); moule.rotation.set(e.age * e.tour, e.tour, e.age * e.tour * 0.7);
    moule.scale.setScalar(e.taille * (1 + e.gonfle * e.age) * Math.min(1, 3 * (1 - e.age / e.duree)) * borne((camera.position.distanceTo(moule.position) - 2) / 4, 0, 1)); moule.updateMatrix();
    nuee.setMatrixAt(i, moule.matrix); nuee.setColorAt(i, teinte(e.couleur));
  });
  nuee.count = eclats.length; nuee.instanceMatrix.needsUpdate = true;
  if (nuee.instanceColor) nuee.instanceColor.needsUpdate = true;
}

// ---------- Zombies : des hordes de corps solides, faits de six membres ; quelques isolés sont enragés ----------
const MEMBRES = ZOMBIES.errant.blocs;
const TAILLE = 1.15, MILIEU = 1.05, TROUPE = 150, zombies = [], horde = { x: 0, z: 0, reste: 0 };
const foule = troupeau(pantin(MODELES.zombie, [0.62, 0.72, 0.62], 1.4), TROUPE, peauDe(MODELES.zombie)), peau = {};
const corpsDe = {}, attributs = {}, attente = {}; // par genre : ses morceaux, ce qu'il porte en plus, et quand il peut revenir
for (const [g, k] of Object.entries(ZOMBIES)) if (g !== 'colosse') {
  const teinter = new THREE.Color(...k.teinte);
  peau[g] = teinter;
  corpsDe[g] = [...MEMBRES.map(b => [...b.slice(0, 6), '#' + new THREE.Color(b[6]).multiply(teinter).getHexString()]), ...k.plus ?? []];
  if (k.plus) attributs[g] = troupeau(k.plus, 12);
}
const hausse = z => ZOMBIES[z.genre].taille ?? 1;
const PRISES = [[2.1, -0.35, -0.5, Math.PI], [2.1, -0.35, 0.5, Math.PI], [0, -0.35, 1.3, Math.PI / 2], [0, -0.35, -1.3, -Math.PI / 2]]; // où les enragés s'accrochent : capot et portières

// Une boule de rayon r à la place p touche-t-elle la voiture v ? Rend la sortie la plus courte, ou null.
function toucher(v, p, r, debout) {
  const c = v.auto.position, x = p.x - c.x, y = p.y - c.y, z = p.z - c.z;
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

function lever(z) { // rejoint une horde, à bonne distance du joueur
  z.genre = 'errant'; z.prise = null; z.furie = 0; z.vu = false;
  for (const [g, k] of Object.entries(ZOMBIES)) { // d'abord ceux qui sortent du lot
    if (!k.nombre || monde.time < (attente[g] ?? 0) || zombies.filter(a => a !== z && a.genre === g).length >= R[k.nombre]) continue;
    let x = horde.x + hasard(horde.large * 0.6), y = horde.z + hasard(horde.large * 0.6);
    if (!k.enHorde) { // un isolé, au bord de la route
      const e = moi.etape + 40 + Math.floor(Math.random() * 90), q = surRoute(e), c = capRoute(e), cote = Math.sign(hasard(1)) * (9 + Math.random() * 14);
      x = q.x + Math.sin(c) * cote; y = q.z + Math.cos(c) * cote;
    }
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
  const special = !!ZOMBIES[z.genre].plus, entier = kmh < R.vitesseEclat && !z.corps && !special;
  const f = entier ? 0.25 : borne(0.35 + (kmh - R.vitesseEclat) / 70, 0.35, 1.3); // violence : 1 vers 95 km/h
  if (!z.corps) attente[z.genre] = monde.time + (ZOMBIES[z.genre].attente ?? 0);
  if (mien && !z.corps && z.genre !== 'porteur') gagner('zombie', R.gainZombie * (z.genre === 'hurleur' ? 3 : 1), z.genre === 'hurleur' ? 50 : 10, z.genre === 'hurleur' ? 'Hurleur' : '');
  if (mien && pouvoirs.explosif) petards.push({ p: new C.Vec3(z.x, z.y + 1, z.z), t: 0.08 + Math.random() * 0.15 });
  bruitMou(f / (1 + loin / 15));
  z.vol = 0.001; z.prise = null;
  if (entier) {
    z.corps = {
      p: new THREE.Vector3(z.x, z.y + MILIEU, z.z), v: new THREE.Vector3(u.x * 1.1 + hasard(0.6), 1 + vite * 0.12, u.z * 1.1 + hasard(0.6)),
      q: new THREE.Quaternion().setFromAxisAngle(HAUT, z.cap), axe: new THREE.Vector3(-u.z, 0, u.x).normalize(), tour: 3 + vite * 0.25, // bascule vers le capot
      r: 0.42, plat: 0.24, couche: null, age: 0,
    };
    return;
  }
  const dresse = z.corps ? 0.3 : 1; // déjà à terre : les morceaux partent du sol
  z.corps = null;
  if (special) finir(z, mien);
  eparpiller(corpsDe[z.furie > monde.time ? 'enrage' : z.genre], z, new THREE.Quaternion().setFromAxisAngle(HAUT, z.cap), u, f, TAILLE * hausse(z), dresse);
  for (let i = 0; i < 8 * f; i++) jeter({ x: z.x, y: z.y + 1.2 * dresse, z: z.z }, [u.x * 0.6 + hasard(5 * f), 3 * f + hasard(2), u.z * 0.6 + hasard(5 * f)], '#4c7a20', 0.16, 0.9);
}
function finir(z, mien) { // la dernière action de ceux qui portent quelque chose
  const ici = new C.Vec3(z.x, z.y + 1.2, z.z), d = ici.distanceTo(corps.position);
  if (z.genre === 'porteur') { if (mien) ouvrir({ rang: Math.random() < 0.4 ? 6 : Math.floor(Math.random() * 6) }); }
  else if (z.genre === 'kamikaze') petards.push({ p: ici, t: 0, taille: 1.1, mien: true, blesse: true });
  else if (z.genre === 'gonfle') {
    for (let i = 0; i < 34; i++) jeter(ici, [hasard(6), 1 + hasard(3), hasard(6)], ['#b5d83a', '#8fbf2a', '#d8ee6a'][i % 3], 0.9, 2.2, 0.05, 1.6);
    bruitMou(1.3 / (1 + d / 20));
    if (d < 9) brume = Math.max(brume, R.brouillard);
    for (const a of zombies) { const dx = a.x - z.x, dz = a.z - z.z, l = Math.hypot(dx, dz) || 1; if (a !== z && !a.vol && !a.prise && l < 6.5) faucher(a, { x: dx / l * 17, z: dz / l * 17 }, mien); }
  }
}
let brume = 0; // nuage vert collé au pare-brise : secondes restantes
function eparpiller(blocs, base, q, u, f, taille = 1, dresse = 1) { // chaque bloc devient un vrai morceau
  const haut = Math.max(...blocs.map(b => b[4]));
  for (const [l, h, e, x, y, z, couleur] of blocs) {
    if (h > 20) continue; // le rayon du sablier n'est que de la lumière
    if (morceaux.length >= MORCEAUX) morceaux.shift();
    const elan = 1 + (R.ejection - 1) * f + hasard(0.3) * f, ecart = 1 + 3 * f;
    morceaux.push({
      p: new THREE.Vector3(x, y * dresse, z).multiplyScalar(taille).applyQuaternion(q).add(base),
      v: new THREE.Vector3(u.x * elan + hasard(ecart), (1 + y / haut * 4 + Math.random() * 3) * f, u.z * elan + hasard(ecart)), // le haut part plus haut
      q: new THREE.Quaternion().copy(q), axe: new THREE.Vector3(hasard(1), hasard(1), hasard(1)).normalize(), tour: (5 + Math.random() * 12) * f,
      dim: new THREE.Vector3(l, h, e).multiplyScalar(taille), r: (l + h + e) / 6 * taille, plat: Math.min(l, h, e) / 2 * taille,
      couche: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 7, h > l ? Math.PI / 2 : 0)), couleur, age: 0,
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
  for (const g in attributs) attributs[g].count = 0;
  zombies.forEach((z, i) => {
    if (z.corps) { // renversé : un seul bloc, qu'on peut encore éclater en repassant dessus
      const m = z.corps, u = corps.velocity;
      z.vol += dt;
      if (m.age > 0.6 && u.length() * 3.6 > R.vitesseEclat && toucher(moi, m.p, m.r)) { z.x = m.p.x; z.z = m.p.z; z.y = sol(z.x, z.z, m.p.y); faucher(z, u, true); }
      else { bouger(m, dt); if (m.age > R.dureeMorceaux) lever(z); }
    } else if (z.vol) { if ((z.vol += dt) > 3) lever(z); }
    else if (z.prise) mordre(z, dt);
    else {
      const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz);
      if (d > 210) lever(z);
      // sans toi ils flânent autour de leur coin ; selon « reaction », ils te fuient ou t'attaquent
      let vise = Math.sin(monde.time * 0.25 + z.phase * 0.1 + i * 2.4) * 3 + i, allure = 1, vif = 1;
      if (Math.hypot(z.chezX - z.x, z.chezZ - z.z) > z.large) vise = Math.atan2(z.z - z.chezZ, z.chezX - z.x);
      const g = z.genre, enrage = g === 'enrage' || z.furie > monde.time, vite = Math.max(0.1, R.vitesseZombies), actif = !moi.morte && !partie.finie && Math.abs(p.y - z.y) < 4;
      if ((enrage || g === 'kamikaze') && d < (enrage ? 45 : 55) && actif) { // il coupe la trajectoire
        vise = Math.atan2(-(dz + corps.velocity.z * 0.5), dx + corps.velocity.x * 0.5); allure = (enrage ? R.vitesseEnrage : R.vitesseKamikaze) / vite; vif = 5;
        if (g === 'kamikaze' && (z.bip = (z.bip ?? 0) - dt) < 0) { z.bip = 0.08 + d / 90; note(1200, 0.05, 0.16 * (1.1 - d / 55), 'square'); }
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
      z.pousse = Math.min(1, z.pousse + dt); z.phase += dt * (2 + R.vitesseZombies * allure * 2.5);
      for (const v of voitures) {
        const h = toucher(v, { x: z.x, y: borne(v.auto.position.y, z.y, z.y + 1.9 * hausse(z)), z: z.z }, ZOMBIES[g].large ?? 0.32, true);
        if (!h) continue;
        const u = v.corps.velocity, vite = u.length();
        if (g === 'kamikaze' || (g === 'porteur' && v === moi)) { faucher(z, u, v === moi || parMoi(v)); break; } // le moindre contact suffit
        const libre = enrage && v === moi && !moi.morte && !partie.finie && vite < R.lachePas / 3.6 && PRISES.find(k => !zombies.some(a => a.prise === k));
        if (libre) { z.prise = libre; z.tient = 1; z.pousse = 1; if (!moi.mordue) annoncer('Accroché ! Dérape ou saute', 1); note(180, 0.3, 0.2, 'sawtooth'); break; }
        if (vite > R.vitesseRenverse / 3.6) {
          faucher(z, u, v === moi || parMoi(v));
          // la voiture encaisse le poids du corps, là où il a tapé
          const k = Math.min(0.5, R.masseZombie / v.corps.mass), recul = new C.Vec3(-u.x * k * v.corps.mass, 0, -u.z * k * v.corps.mass);
          v.corps.applyImpulse(recul, new C.Vec3((z.x - v.corps.position.x) * 0.5, 0.3, (z.z - v.corps.position.z) * 0.5));
          v.avantDV.copy(u);
          if (v === moi) { secousse = Math.min(1, Math.max(secousse, 0.15 + vite / 55)); }
          break;
        }
        // trop lent pour l'éclater : il fait obstacle, on le pousse
        z.x += h.x * h.fond; z.z += h.z * h.fond;
        const contre = u.x * h.x + u.z * h.z;
        if (contre > 0) { const k = contre * Math.min(1, R.masseZombie / v.corps.mass * dt * 60); u.x -= h.x * k; u.z -= h.z * k; }
      }
    }
    const furieux = z.genre === 'enrage' || z.furie > monde.time;
    foule.setColorAt(i, peau[furieux ? 'enrage' : z.genre]);
    moule.position.set(z.x, z.y, z.z); moule.rotation.set(Math.sin(z.phase) * 0.16, z.cap, furieux || z.genre === 'kamikaze' ? -0.35 : z.genre === 'hurleur' ? 0.15 : -0.12, 'YXZ');
    moule.scale.setScalar(z.vol ? 0 : z.pousse * TAILLE * hausse(z)); moule.updateMatrix();
    if (z.prise) { moule.position.set(...z.prise); moule.rotation.set(0, z.prise[3], -0.45 + Math.sin(z.phase) * 0.12, 'YXZ'); moule.updateMatrix(); moule.matrix.premultiply(auto.matrixWorld); }
    if (z.corps) { // le modèle est posé sur ses pieds, le corps tourne autour de son milieu
      const m = z.corps, t = borne((R.dureeMorceaux - m.age) * 2, 0.001, 1) * TAILLE;
      pied.set(0, -MILIEU, 0).applyQuaternion(m.q).add(m.p);
      moule.matrix.compose(pied, m.q, grandeur.setScalar(t));
    }
    foule.setMatrixAt(i, moule.matrix);
    const sac = attributs[z.genre];
    if (sac && !z.vol && !z.corps && sac.count < 12) {
      if (z.genre === 'kamikaze') sac.setColorAt(sac.count, Math.sin(monde.time * (z.bip < 0.4 ? 30 : 8)) > 0 ? CLAIR : BLANC); // elle clignote
      sac.setMatrixAt(sac.count++, moule.matrix);
    }
  });
  moule.rotation.order = 'XYZ';
  foule.count = n; foule.instanceMatrix.needsUpdate = true;
  if (foule.instanceColor) foule.instanceColor.needsUpdate = true;
  for (const g in attributs) { attributs[g].instanceMatrix.needsUpdate = true; if (attributs[g].instanceColor) attributs[g].instanceColor.needsUpdate = true; }
  brume = Math.max(0, brume - dt);
  ondes.forEach(o => { o.t += dt; o.visible = o.t < 0.8; if (o.visible) { o.scale.setScalar(1 + o.t * 26); o.material.opacity = 0.55 * (1 - o.t / 0.8); } });
  const voile = Math.round(Math.min(1, brume) * 20) / 20;
  if (ecrits.brume !== voile) { ecrits.brume = voile; $('brume').style.opacity = voile; }
  moi.mordue = zombies.reduce((k, z) => k + !!z.prise, 0);
}
const CLAIR = new THREE.Color(3, 2.2, 1.6), BLANC = new THREE.Color(1, 1, 1);
const ondes = Array.from({ length: 4 }, () => { // le cri se voit : des cercles qui s'élargissent
  const o = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d9c8ff', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  o.t = 9; o.visible = false; scene.add(o); return o;
});
function crier(z, d, dt) { // la horde alentour devient enragée tant qu'il tient debout
  for (const a of zombies) if (a.genre === 'errant' && !a.vol && Math.hypot(a.x - z.x, a.z - z.z) < 22) a.furie = monde.time + 0.6;
  if ((z.cri = (z.cri ?? 0) - dt) > 0) return;
  z.cri = 0.9;
  const o = ondes.reduce((a, b) => a.t > b.t ? a : b); o.t = 0; o.position.set(z.x, z.y + 2.2, z.z);
  const v = 0.22 / (1 + d / 25); note(620, 0.5, v, 'sawtooth'); note(655, 0.5, v, 'sawtooth'); note(930, 0.35, v * 0.6, 'sawtooth', 0.1);
}
function renaitreAilleurs() { // en Survie, au calme, loin des adversaires mais toujours avant la porte à passer ; contre la montre, juste un peu en arrière
  let ou = moi.etape - 20;
  if (partie.survie) for (let k = 0, mieux = -1; k < 24; k++) {
    const e = indicePorte(partie.prochaine) - 12 - Math.floor(Math.random() * route.length / 2), q = surRoute(e);
    const calme = Math.min(150, Math.hypot(q.x - corps.position.x, q.z - corps.position.z), ...rivaux.filter(v => !v.morte).map(v => Math.hypot(v.corps.position.x - q.x, v.corps.position.z - q.z)));
    if (calme > mieux) { mieux = calme; ou = e; }
  }
  reparer(); surLaRoute(moi, ou); moi.etape = (ou + route.length) % route.length;
  regard.set(Math.cos(capRoute(ou)), 0, -Math.sin(capRoute(ou)));
  lireCommandes(); note(440, 0.15, 0.2); note(660, 0.3, 0.2, 'triangle', 0.12);
}
let chocVu = 0;
function mordre(z, dt) { // accroché à ma voiture : il l'alourdit et l'abîme ; une glissade, un vol, une figure ou un gros choc le décroche
  const u = corps.velocity;
  moule.position.set(...z.prise).applyMatrix4(auto.matrixWorld); z.x = moule.position.x; z.y = moule.position.y; z.z = moule.position.z;
  z.phase += dt * 14; z.cap = Math.atan2(-avant.z, avant.x) + z.prise[3];
  z.tient -= dt * ((moi.glisse > 3.5 ? moi.glisse / 5 : 0) + (moi.figure ? 5 : moi.tempsAir > 0.25 ? 1.6 : 0)) + (chocs !== chocVu && secousse > 0.6 ? 0.5 : 0);
  if (zombies.findLast(a => a.prise) === z) chocVu = chocs;
  if (moi.morte || partie.finie || z.tient <= 0) {
    const s = z.prise[2] > 1 ? 1 : z.prise[2] < -1 ? -1 : Math.sign(hasard(1)), d = moi.droite;
    faucher(z, { x: u.x + d.x * s * 14, z: u.z + d.z * s * 14 }, z.tient <= 0); return;
  }
  if (Math.random() < dt * 8) jeter(z, [hasard(3), 3, hasard(3)], '#ffb02e', 0.1, 0.4);
  abimer(R.morsure / 100 * dt);
}

// ---------- Ma voiture : chocs, coups et zombies dangereux l'abîment ; à zéro, elle explose et renaît plus loin ----------
function abimer(k) {
  if (moi.morte || partie.finie || partie.edition || partie.garage) return;
  moi.vie -= k * moi.profil.degats * (partie.survie ? 1 + partie.duree / 300 * R.durcissement : 1); // en Survie, ça se corse
  if (moi.vie > 0) return;
  const p = corps.position;
  moi.vie = 0; moi.morte = PAS; moi.figure = null; moi.figures.length = 0;
  souffler(p, true, 1);
  corps.velocity.y += 8; corps.angularVelocity.set(hasard(6), hasard(3), hasard(6)); moi.avantDV.copy(corps.velocity);
  for (const t of moi.toles) t.material.color.set('#1b1817');
  for (const r of moi.roues) r.pivot.visible = false;
  partie.detruite++; partie.combo = 0; lenteur = 0.7;
  if (!partie.survie) { partie.chrono = Math.max(0.1, partie.chrono - (R.depart ? R.prixEpave : 0)); annoncer('Détruite', 1.5); }
  else if (--partie.vies > 0) annoncer(`Détruite, encore ${partie.vies} vie${partie.vies > 1 ? 's' : ''}`, 1.5);
  else terminer('Plus de vies');
}
function reparer() { // comme neuve, sans bouger
  moi.vie = 1; moi.morte = 0;
  for (const r of moi.roues) r.pivot.visible = true;
  for (const t of moi.toles) t.material.color.copy(t.userData.couleur);
  debosseler(moi);
}

// ---------- Colosses : ils marchent vers moi, lèvent les bras, et écrasent ce qui est devant eux ----------
const GEANT = ZOMBIES.colosse, cuir = peauDe(MODELES.ogre), geants = troupeau(pantin(MODELES.ogre, [1.7, 1.38, 1.75], 0, n => !n.startsWith('arm')), 4, cuir), zones = [], colosses = [];
const brasGeants = troupeau(pantin(MODELES.ogre, [1.7, 1.38, 1.85], 0, n => n.startsWith('arm')).translate(-GEANT.epaule[0], -GEANT.epaule[1], 0), 4, cuir);
const PORTEE = 2.6, ECRASE = 4.2; // le coup tombe à cette distance devant lui, sur ce rayon
for (let i = 0; i < 4; i++) {
  const c = { x: 0, y: -100, z: 0, cap: 0, vie: 1, bras: 0, etat: 'absent', t: 0, coup: -9, corps: new C.Body({ mass: 0, type: C.Body.KINEMATIC, shape: new C.Box(new C.Vec3(0.85, 1.7, 1.25)) }) };
  c.corps.position.set(0, -100, 0); monde.addBody(c.corps);
  c.corps.addEventListener('collide', e => {
    const force = Math.abs(e.contact.getImpactVelocityAlongNormal()), v = voitures.find(v => v.corps === e.body);
    if (!v || force < 5 || monde.time - c.coup < 0.4) return;
    c.coup = monde.time; c.recu = { v, force: force * Math.sqrt(v === moi ? moi.profil.masse * moi.profil.coup : v.type.masse), u: v.corps.velocity.clone() };
  });
  const zone = new THREE.Mesh(new THREE.CircleGeometry(ECRASE, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, depthWrite: false }));
  zone.visible = false; scene.add(zone); zones.push(zone); colosses.push(c);
}
function frapper(c, degats, mien) { // un coup de pare-chocs ou une explosion
  if (c.etat === 'absent') return;
  c.vie -= degats / R.vieColosse;
  for (let i = 0; i < 14; i++) jeter({ x: c.x, y: c.y + 1.8, z: c.z }, [hasard(7), 3 + hasard(3), hasard(7)], i % 2 ? '#4c7a20' : '#7db942', 0.25, 1);
  if (c.vie > 0) return;
  eparpiller([...GEANT.blocs, ...GEANT.bras.map(b => [...b.slice(0, 4), b[4] + 2.8, ...b.slice(5)])], new THREE.Vector3(c.x, c.y, c.z), giration.setFromAxisAngle(HAUT, c.cap), { x: Math.cos(c.cap) * -6, z: Math.sin(c.cap) * 6 }, 1);
  bruitMou(1.3); bruitDeChoc(0.6, 0.6); renvoyer(c, 20);
  if (mien) { gagner('colosse', undefined, undefined, 'Colosse'); lenteur = Math.max(lenteur, 0.6 * R.ralenti); }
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
    if (!actif || i >= R.colosses) { if (c.etat !== 'absent') renvoyer(c, 5); }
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
          const loin = d < 4 ? 0 : d; secousse = Math.max(secousse, 1 / (1 + (loin / 15) ** 2)); bruitDeChoc(1 / (1 + loin / 30), 1);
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
    const la = c.etat !== 'absent', roulis = la && c.etat === 'marche' ? Math.sin((c.pas ?? 0)) * 0.07 : 0;
    moule.position.set(c.x, c.y, c.z); moule.rotation.set(roulis, c.cap, c.etat === 'arme' ? 0.12 : c.etat === 'frappe' ? -0.2 : 0, 'YXZ'); moule.scale.setScalar(la ? 1 : 0); moule.updateMatrix();
    geants.setMatrixAt(i, moule.matrix);
    brasGeants.setMatrixAt(i, pose.makeRotationZ(c.bras).setPosition(...GEANT.epaule, 0).premultiply(moule.matrix));
    const z = zones[i]; z.visible = c.etat === 'arme' || (c.etat === 'frappe' && c.t < 0.15);
    if (z.visible) { z.position.set(c.x + Math.cos(c.cap) * PORTEE, 0, c.z - Math.sin(c.cap) * PORTEE); z.position.y = sol(z.position.x, z.position.z) + 0.3; const k = c.etat === 'arme' ? c.t / R.armeColosse : 1; z.scale.setScalar(0.3 + 0.7 * k); z.material.opacity = 0.2 + 0.4 * k; }
  });
  moule.rotation.order = 'XYZ';
  geants.count = brasGeants.count = colosses.length; geants.instanceMatrix.needsUpdate = brasGeants.instanceMatrix.needsUpdate = true;
}

// ---------- Morceaux : ils cognent le sol et les voitures, puis restent par terre ----------
const MORCEAUX = 480, morceaux = [], pose = new THREE.Matrix4(), giration = new THREE.Quaternion(), grandeur = new THREE.Vector3(), pied = new THREE.Vector3();
const tas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), MORCEAUX);
tas.castShadow = tas.receiveShadow = true; tas.frustumCulled = false; scene.add(tas);
function bouger(m, dt) {
  const { p, v } = m;
  m.age += dt;
  v.y -= pesanteur() * dt; p.addScaledVector(v, dt);
  if (v.x * v.x + v.z * v.z > 0.05) for (const o of murs) repousser(o, p, m.r, false, v);
  for (const a of voitures) {
    const h = toucher(a, p, m.r);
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
      m.couche = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(pied.z, -pied.x), Math.PI / 2));
    }
    if (pose) m.q.slerp(m.couche, vers(14, dt));
  }
  if (!pose) m.q.premultiply(giration.setFromAxisAngle(m.axe, m.tour * dt));
}
function animerMorceaux(dt) {
  for (let i = morceaux.length - 1; i >= 0; i--) {
    if (morceaux[i].age > R.dureeMorceaux) morceaux.splice(i, 1); else bouger(morceaux[i], dt);
  }
  morceaux.forEach((m, i) => {
    grandeur.copy(m.dim).multiplyScalar(borne((R.dureeMorceaux - m.age) * 2, 0.001, 1));
    tas.setMatrixAt(i, pose.compose(m.p, m.q, grandeur)); tas.setColorAt(i, teinte(m.couleur));
  });
  tas.count = morceaux.length; tas.instanceMatrix.needsUpdate = true;
  if (tas.instanceColor) tas.instanceColor.needsUpdate = true;
}

// ---------- Objets : une ligne de monde.js, un corps qui dort, un modèle partagé ----------
const objets = [], murs = [], rampes = [], modeles = {};
for (const [nom, t] of Object.entries(TYPES)) {
  t.eclats ??= t.blocs;
  t.milieu = t.masse ? t.blocs[0][1] / 2 + (t.blocs[0][4] - t.blocs[0][1] / 2) : 0; // un corps mobile tourne autour de son centre
  const image = t.image ?? [...t.eclats, ...t.deco || []];
  modeles[nom] = troupeau(image.length ? image : [[0, 0, 0, 0, 0, 0, '#000']], 200);
  if (!t.image) continue; // un modèle détaillé projette l'ombre de ses cubes : deux fois moins à dessiner
  const m = modeles[nom], ombre = troupeau(t.eclats, 1, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  m.castShadow = ombre.receiveShadow = false; ombre.instanceMatrix = m.instanceMatrix;
  Object.defineProperty(ombre, 'count', { get: () => m.count });
}
modeles.sablier.castShadow = modeles.caisson.castShadow = false;

const cle = l => JSON.stringify(l.slice(0, 5));
let ajouts = [], retraits = []; // ce que le joueur a changé dans l'éditeur, gardé sur son téléphone
const cleMonde = () => 'carnage-monde' + (CIRCUITS.indexOf(carte) || '');
let remplissage = [], surPasserelles = [];
function semer() { // arbres, caisses et barils semés par la graine, jamais sur la route ni sur un objet posé
  const a = hasardFixe(carte.graine * 31), l = [], arrondi = x => Math.round(x * 10) / 10;
  const degage = (x, z) => passerelles.every(l => l.points.every(p => Math.hypot(p.x - x, p.z - z) > 9) && Math.hypot(l.rampe.x + Math.cos(l.rampe.cap) * 9 - x, l.rampe.z - Math.sin(l.rampe.cap) * 9 - z) > 14);
  const libre = (x, z, d) => degage(x, z) && pointRoute(x, z)[1] > d && Math.abs(x) < BORD - 5 && Math.abs(z) < BORD - 5 && carte.objets.every(o => Math.hypot(o[1] - x, o[2] - z) > (TYPES[o[0]].masse === 0 ? 20 : 7));
  const poser = (type, x, z, d, cap = 0, haut) => libre(x, z, d) && l.push([type, arrondi(x), arrondi(z), arrondi(cap), ...haut ? [haut] : []]);
  for (let i = 0; i < route.length; i += 9) for (const cote of [-1, 1]) {
    const p = route[i], c = capRoute(i), e = cote * (12 + a() * 14), x = p.x + Math.sin(c) * e, z = p.z + Math.cos(c) * e, t = a();
    if (t < 0.5) poser('arbre', x, z, 11);
    else if (t < 0.6) { // une pile de caisses au bord de la route, parfois piégée
      const u = p.x + Math.sin(c) * cote * 9.5, w = p.z + Math.cos(c) * cote * 9.5, dx = Math.cos(c) * 1.5, dz = -Math.sin(c) * 1.5;
      poser('caisse', u, w, 9, c); poser('caisse', u + dx, w + dz, 9, c); poser('caisse', u + dx / 2, w + dz / 2, 9, c, 1.41);
      if (a() < 0.15) poser('baril', u - dx, w - dz, 9);
    }
  }
  for (let i = 0; i < 45; i++) poser('arbre', (a() * 2 - 1) * BORD, (a() * 2 - 1) * BORD, 25);
  remplissage = l;

  surPasserelles = passerelles.flatMap(l => [l.depart, ...l.bonus.map(([nom, e, voie, haut = 0]) => {
  const p = l.lieu(e, voie);
  return [nom, p.x, p.z, p.cap, p.y + haut - hauteur(p.x, p.z), l];
})]);
}
function charger(k) { // tout le monde change : route, relief, passerelles, objets
  for (const x of decor.splice(0)) {
    if (x instanceof C.Body) monde.removeBody(x);
    else { scene.remove(x); x.geometry.dispose(); x.material.map?.dispose(); x.material.dispose(); }
  }
  carte = CIRCUITS[k];
  tracer(); relever(); dresser(); terrasser(); daller();
  chef.type = typeChef(); habiller(chef, chef.type);
  modeles.arbre.geometry.dispose(); modeles.arbre.geometry = modele([carte.plante]);
  ajouts = []; retraits = [];
  try { ({ ajouts, retraits } = JSON.parse(localStorage.getItem(cleMonde())) ?? { ajouts, retraits }); } catch {}
  semer();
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
      if (type.masse) o.corps.sleep(); else if (type.rampe) rampes.push(o); else murs.push(o);
      [o.bl, o.bh, o.be] = type.blocs[0].map(k => k / 2); o.cy = type.blocs[0][4];
    }
    objets.push(o); dessinerObjet(o);
  }
  for (const nom in modeles) { modeles[nom].count = (compte[nom] ?? -1) + 1; modeles[nom].instanceMatrix.needsUpdate = true; }
}
const invisible = new THREE.Matrix4().makeScale(0, 0, 0);
function dessinerObjet(o) {
  if (o.casse) modeles[o.nom].setMatrixAt(o.rang, invisible);
  else {
    if (o.corps) { pied.set(0, -o.type.milieu, 0).applyQuaternion(o.corps.quaternion).add(o.corps.position); giration.copy(o.corps.quaternion); }
    else { pied.set(o.x, o.y, o.z); giration.setFromAxisAngle(HAUT, monde.time * 2 + o.x); }
    modeles[o.nom].setMatrixAt(o.rang, pose.compose(pied, giration, grandeur.setScalar(1)));
  }
  modeles[o.nom].instanceMatrix.needsUpdate = true;
}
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
  o.casse = true; monde.removeBody(o.corps); dessinerObjet(o);
  const p = o.corps.position, u = o.elan ?? new C.Vec3(hasard(6), 0, hasard(6)), loin = p.distanceTo(corps.position);
  pied.set(0, -o.type.milieu, 0).applyQuaternion(o.corps.quaternion).add(p);
  eparpiller(o.type.eclats, pied.clone(), o.corps.quaternion, u, borne(u.length() / 28, 0.4, 1.2));
  if (o.mien) gagner('casse', o.type.prime[0] * R.gainCasse, o.type.prime[1]);
  if (o.type.explose) souffler(p, o.mien, o.type.explose);
  else if (son && R.sonChocs) bouffee(0.8 / (1 + loin / 20), 420, 0.16);
  for (const a of objets) if (a.corps && !a.casse && a.type.masse && a.corps.position.distanceTo(p) < 4) a.corps.wakeUp(); // rien ne flotte
}
function animerObjets(dt) {
  for (const o of objets) {
    if (o.casse) continue;
    if (!o.corps && o.type.prime) {
      const p = corps.position;
      if (Math.hypot(p.x - o.x, p.y - o.y - 1.5, p.z - o.z) < 3.6 && !partie.edition) {
        o.casse = true; eparpiller(o.type.eclats, o, new THREE.Quaternion(), corps.velocity, 0.8);
        if (o.nom === 'caisson') { ouvrir(o); return; }
        gagner('sablier'); note(1319, 0.4, 0.2); note(1760, 0.6, 0.2, 'triangle', 0.1);
      }
      dessinerObjet(o);
    } else if (o.meche) { if ((o.meche -= dt) <= 0) briser(o); }
    else if (o.type.masse && o.corps.sleepState !== C.Body.SLEEPING) dessinerObjet(o);
  }
}

// ---------- Caissons cachés : chacun donne un pouvoir ----------
const petards = []; // zombies explosifs : chaque corps saute un instant après l'autre
let tinte = 0;
function ouvrir(o) {
  const noms = Object.keys(POUVOIRS), k = noms[o.rang % noms.length], p = POUVOIRS[k], ici = corps.position;
  gagner('caisson', k === 'temps' && !partie.survie ? R.tempsCaisson : 0, 100, partie.survie && p.survie || p.nom);
  if (k === 'temps' && partie.survie) reparer();
  [523, 659, 784, 1047].forEach((hz, i) => note(hz, 0.25, 0.2, 'square', i * 0.08));
  if (p.duree) {
    if (k === 'lourd' && !pouvoirs.lourd) { moi.leger = moi.profil; moi.profil = { ...moi.profil, masse: moi.profil.masse * 4, coup: moi.profil.coup * 2.5, terrain: 0 }; peser(); }
    pouvoirs[k] = p.duree * R.dureePouvoir;
  }
  if (k === 'seisme') {
    secousse = 1; bruitDeChoc(1, 2);
    for (let i = 0; i < 90; i++) { const a = i / 90 * 2 * Math.PI; jeter(ici, [Math.cos(a) * 32, 2 + Math.random() * 3, Math.sin(a) * 32], i % 2 ? '#e6cb8f' : p.couleur, 0.7, 0.9, 0.2, 1); }
    const pousser = (b, fort) => { const d = b.position.vsub(ici), l = d.length(); if (l > 45) return false; b.wakeUp(); b.velocity.x += d.x / l * fort; b.velocity.z += d.z / l * fort; b.velocity.y += fort; b.angularVelocity.set(hasard(4), hasard(2), hasard(4)); return true; };
    for (const v of rivaux) if (!v.morte && pousser(v.corps, 11)) { v.heurte = monde.time; v.avantDV.copy(v.corps.velocity); blesser(v, 8); }
    for (const b of objets) if (b.corps && !b.casse && b.type.masse) pousser(b.corps, 9);
    for (const z of zombies) { const dx = z.x - ici.x, dz = z.z - ici.z, l = Math.hypot(dx, dz) || 1; if (!z.vol && l < 45) faucher(z, { x: dx / l * 20, z: dz / l * 20 }, true); }
    for (const c of colosses) if (Math.hypot(c.x - ici.x, c.z - ici.z) < 45) frapper(c, R.vieColosse * 0.6, true);
  }
}
function peser() { corps.mass = 1000 * moi.profil.masse; corps.updateMassProperties(); }
function eteindre(k) {
  delete pouvoirs[k];
  if (k === 'lourd') { moi.profil = moi.leger; peser(); }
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
  ecrire('pouvoirs', Object.keys(pouvoirs).map(k => `${POUVOIRS[k].nom} ${Math.ceil(pouvoirs[k])}`).join('\n'));
  // on ne le voit pas, mais on l'entend : le tintement s'accélère en approchant
  if ((tinte -= dt) > 0 || partie.edition || partie.garage) return;
  const d = Math.min(...objets.filter(o => o.nom === 'caisson' && !o.casse).map(o => Math.hypot(o.x - corps.position.x, o.z - corps.position.z)), Infinity);
  if (d < R.entendre) { note(1568, 0.12, 0.1 * (1.2 - d / R.entendre)); tinte = 0.2 + d / R.entendre; } else tinte = 0.3;
}

// ---------- La course : passer les portes dans l'ordre ----------
const porte = new THREE.Group();
for (const [l, h, p, y, z] of [[0.8, 8, 0.8, 4, -9.5], [0.8, 8, 0.8, 4, 9.5], [0.9, 1.8, 19.8, 8, 0]]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), new THREE.MeshBasicMaterial({ color: '#ff5a2b' }));
  m.position.set(0, y, z); porte.add(m);
}
scene.add(porte);
const indicePorte = k => Math.round((k % PORTES) * route.length / PORTES);
function animerCourse() {
  const i = indicePorte(partie.prochaine), g = surRoute(i);
  porte.position.set(g.x, hauteur(g.x, g.z), g.z); porte.rotation.y = capRoute(i);
  if (Math.hypot(corps.position.x - g.x, corps.position.z - g.z) < 12 && !partie.finie && !partie.edition) {
    gagner(partie.prochaine++ % PORTES === 0 ? 'tour' : 'porte'); moi.vie = Math.min(1, moi.vie + R.reparation / 100);
  }
  const d = moi.auSol && !partie.finie && !partie.edition && tablier(corps.position.x, corps.position.z, corps.position.y);
  if (d) {
    const l = d.passerelle;
    if (d.rang < 0.3) partie.passage = l; // montée au début
    else if (d.rang > 0.8 && partie.passage === l) { // et tenue jusqu'au bout : la porte sautée compte
      partie.passage = null;
      if (i > l.de && i < l.a) { partie.prochaine++; moi.vie = Math.min(1, moi.vie + R.reparation / 100); }
      gagner('passerelle', undefined, undefined, 'Raccourci');
    }
  }
  viser('porte', porte.position);
  const v = rivaux.filter(v => !v.morte).sort((a, b) => a.auto.position.distanceTo(auto.position) - b.auto.position.distanceTo(auto.position))[0];
  viser('rival', v?.auto.position, v ? (v === chef ? v.type.nom : CARACTERES[v.type.caractere].nom) + (v.attaque ? '\u00a0! ' : ' ') : '');
  if (v) { $('jauge').style.width = v.vie * 100 + '%'; $('jauge').style.background = $('rival').firstElementChild.firstElementChild.style.fill = v.type.couleur; }
  for (const v of rivaux) if (!v.morte && v.corps.position.distanceTo(corps.position) > 330) renaitre(v); // trop loin : il revient dans la course
}

// ---------- Partie : le chrono, que le chaos recharge ----------
const PRIMES = { zombie: ['gainZombie', 10], coup: ['gainCoup', 25], toit: ['gainToit', 50], explosion: ['gainExplosion', 200], porte: ['gainPorte', 50], tour: ['gainTour', 500], passerelle: ['gainPasserelle', 150], colosse: ['gainSablier', 300], sablier: ['gainSablier', 100] };
const partie = {};
// Ce que le joueur a gagné, gardé sur son téléphone : crédits, voitures achetées, dernier circuit ouvert
const progres = {};
function lireProgres() { // en bêta, tout est ouvert, dans une sauvegarde à part : la vraie progression ne bouge pas
  const beta = !!R.beta, cle = beta ? 'carnage-progres-beta' : 'carnage-progres', tout = { credits: 999999, voitures: VEHICULES.map(v => v.nom), ouvert: CIRCUITS.length - 1 };
  Object.assign(progres, { credits: 0, atelier: {}, voitures: [VEHICULES[0].nom], ouvert: 0, circuit: 0, survie: false });
  try { Object.assign(progres, JSON.parse(localStorage.getItem(cle))); } catch {}
  Object.assign(progres, beta && tout);
  progres.ouvert = borne(progres.ouvert | 0, 0, CIRCUITS.length - 1); progres.circuit = borne(progres.circuit | 0, 0, progres.ouvert);
  Object.assign(lireProgres, { beta, cle });
}
lireProgres();
function garderProgres() { try { localStorage.setItem(lireProgres.cle, JSON.stringify(progres)); } catch {} }
// Trois façons de gagner un circuit, une seule suffit
const BUTS = { tour: ['Tours', 2], explosion: ['Épaves', 1.5], zombie: ['Zombies', 1.5] }; // nom affiché, et combien de fois plus en Survie
const viser3 = type => Math.ceil(carte.but[type] * (progres.survie ? BUTS[type][1] : 1));
function encaisserCredits() { // le score de la partie devient des crédits, une seule fois
  const gain = Math.round(partie.score * R.creditScore / 100) + (partie.gagnee ? R.creditVictoire : 0) - (partie.verse ?? 0);
  if (gain > 0) { partie.verse = (partie.verse ?? 0) + gain; progres.credits += gain; garderProgres(); }
  return partie.verse ?? 0;
}
function terminer(titre) {
  if (partie.finie) return;
  partie.finie = PAS; partie.titre = titre; lenteur = 0.8;
}
function commencer() {
  if (partie.duree) encaisserCredits(); // partie quittée en route
  Object.assign(partie, { survie: progres.survie, vies: R.vies, gagnee: false, verse: 0, titre: '', chrono: R.depart, duree: 0, score: 0, combo: 0, meilleur: 0, dernier: -99, lancee: false, finie: 0, edition: false, garage: false, prochaine: 1, porte: 0, zombie: 0, coup: 0, toit: 0, explosion: 0, casse: 0, tour: 0, sablier: 0, derapage: 0, vol: 0, volMax: 0, figure: 0, caisson: 0, colosse: 0, detruite: 0, passerelle: 0, passage: null });
  petards.length = 0; brume = 0; Object.assign(attente, { hurleur: monde.time + 15, kamikaze: monde.time + 12, porteur: monde.time + 20 }); for (const k in pouvoirs) eteindre(k);
  batir();
  reparer(); moi.mordue = 0; colosses.forEach((c, i) => renvoyer(c, 8 + i * 14));
  // la grille de départ : trois de front, moi au milieu de la dernière ligne
  const lignes = Math.ceil((rivaux.length + 1) / 3);
  surLaRoute(moi, 0);
  rivaux.forEach((v, i) => { const k = i < (lignes - 1) * 3 + 1 ? i : i + 1; renaitre(v, (lignes - 1 - Math.floor(k / 3)) * 3, (k % 3 - 1) * 4.4); v.voie = hasard(4.2); });
  zombies.length = morceaux.length = 0; Object.assign(horde, { ...surRoute(30), y: 0, large: 6, reste: 10 }); // la première horde attend sur la route
  $('fin').hidden = $('garage').hidden = true; document.body.classList.remove('au-garage');
}
let annonce = null;
function annoncer(texte, taille = 1.2) {
  if (partie.garage) return;
  $('gain').textContent = texte;
  annonce?.cancel();
  annonce = $('gain').animate([{ opacity: 1, transform: `scale(${taille})` }, { opacity: 1, transform: 'scale(1)', offset: 0.3 }, { opacity: 0, transform: 'translateY(-8px)' }], 1100);
}
function gagner(type, secondes = R[PRIMES[type]?.[0]], points = PRIMES[type]?.[1], titre = '') {
  if (partie.finie || partie.edition || partie.garage) return;
  const p = partie;
  p.lancee = true; p[type]++;
  if (BUTS[type] && p[type] === viser3(type)) { // gagné
    p.gagnee = true; p.nouveau = progres.circuit === progres.ouvert && progres.ouvert < CIRCUITS.length - 1;
    if (p.nouveau) { progres.ouvert++; garderProgres(); }
    [523, 659, 784, 1047, 1319].forEach((hz, i) => note(hz, 0.4, 0.25, 'square', i * 0.12)); terminer('Circuit gagné');
  }
  const suite = p.duree - p.dernier < R.tempsCombo;
  if (type === 'derapage' || type === 'figure') p.combo = suite ? p.combo : 1; // profite de l'enchaînement sans le nourrir : tourner en rond ne paie pas
  else { p.combo = suite ? p.combo + 1 : 1; p.dernier = p.duree; }
  p.meilleur = Math.max(p.meilleur, p.combo);
  p.score += points * p.combo;
  const s = secondes / (1 + p.duree / 100 * R.durcissement); // la partie se corse peu à peu
  if (!p.survie) p.chrono += s;
  const texte = (type === 'tour' ? `Tour ${p.tour} !  ` : titre && titre + '  ') + (R.depart && s > 0.04 && !p.survie ? `+${s.toFixed(1).replace('.', ',')} s` : `+${points * p.combo}`) + (p.combo > 1 ? `  ×${p.combo}` : '');
  annoncer(texte, 1.2 + Math.min(p.combo, 20) * 0.04);
  note(440 * 2 ** ([0, 2, 4, 7, 9][p.combo % 5] / 12 + Math.min(2, Math.floor(p.combo / 5))), 0.12, 0.12);
}
function compter(dt) {
  const p = partie;
  if (p.garage) { Object.assign(cmd, { volant: 0, gaz: 0, frein: 0, main: 0, saut: 0, haut: 0 }); return; }
  if (moi.morte && (moi.morte += dt) > R.renaissance && !p.finie) renaitreAilleurs();
  if (moi.morte && !p.finie) Object.assign(cmd, { volant: 0, gaz: 0, frein: 0, main: 0, saut: 0, haut: 0 });
  const jauge = Math.round(borne(moi.vie, 0, 1) * 100); // la jauge n'apparaît qu'entamée
  if (ecrits.vie !== jauge) { ecrits.vie = jauge; $('etat').hidden = jauge > 99; $('vie').style.width = jauge + '%'; $('vie').style.background = jauge < 35 ? '#ff3b1f' : jauge < 65 ? '#ffb02e' : '#8fd14a'; }
  if (p.finie) { // moteur coupé ; le bilan arrive un peu après, pour ne pas le toucher par erreur
    Object.assign(cmd, { volant: 0, gaz: 0, frein: 0, main: 0, saut: 0, haut: 0 });
    if ((p.finie += dt) > 1.2 && $('fin').hidden) bilan();
    return;
  }
  p.lancee ||= !!(cmd.gaz || cmd.frein);
  if (p.lancee && $('panneau').hidden && !p.edition) { // régler ou construire met le chrono en pause
    const avant = Math.ceil(p.chrono);
    p.duree += dt;
    if (R.depart && !p.survie) {
      p.chrono -= dt;
      if (p.chrono < 6 && Math.ceil(p.chrono) < avant) note(880, 0.08, 0.15, 'square');
      if (p.chrono <= 0) { p.chrono = 0; terminer('Temps écoulé'); note(220, 0.5, 0.25, 'square'); note(147, 1, 0.25, 'square', 0.35); }
    }
  }
  ecrire('chrono', p.survie ? '♥'.repeat(Math.min(p.vies, 6)) || '0' : R.depart ? Math.ceil(p.chrono) : '∞');
  $('chrono').classList.toggle('urgent', p.survie ? p.vies < 2 : !!R.depart && p.chrono < 10);
  ecrire('buts', Object.keys(BUTS).map(k => `${BUTS[k][0]} ${p[k]}/${viser3(k)}`).join('\n') + `\n${chef.type.nom} ${chef.vaincu ? 'hors jeu' : Math.ceil(chef.vie * 100) + ' %'}`);
  const prix = Math.ceil((1 - moi.vie) * 100 * R.prixReparation * !lireProgres.beta), peut = moi.vie < 0.7 && !moi.morte && progres.credits >= prix; // comme au stand, mais en roulant
  if ($('reparer').hidden === peut) $('reparer').hidden = !peut;
  if (peut) ecrire('reparer', prix ? `Réparer ${prix} cr` : 'Réparer');
  ecrire('score', p.score);
}
function bilan() {
  const p = partie, nom = `carnage-record-${progres.survie ? 'survie' : 'chrono'}-${progres.circuit}`, credits = encaisserCredits();
  let record = 0;
  try { record = +localStorage.getItem(nom) || 0; if (p.score > record) localStorage.setItem(nom, p.score); } catch {}
  const min = Math.floor(p.duree / 60), sec = String(Math.floor(p.duree % 60)).padStart(2, '0');
  $('bilan-titre').textContent = p.titre;
  $('bilan-score').textContent = p.score;
  $('bilan-record').textContent = `${p.nouveau ? `${CIRCUITS[progres.ouvert].nom} débloqué. ` : ''}${p.score > record ? 'Nouveau record. ' : `Record : ${record}. `}+${credits} crédits`;
  $('changer').textContent = p.nouveau ? 'Circuit suivant' : 'Garage';
  const n = (k, mot) => `${k} ${mot}${k > 1 ? 's' : ''}`, total = objets.filter(o => o.nom === 'sablier').length;
  $('bilan-detail').textContent = `${n(p.zombie, 'zombie')}, ${n(p.explosion, 'voiture')}, ${n(p.colosse, 'colosse')}, ${n(p.tour, 'tour')}, ${p.sablier} sablier${p.sablier > 1 ? 's' : ''} sur ${total}, ${n(p.caisson, 'caisson')}, ${n(p.passerelle, 'passerelle')}, ${n(p.derapage, 'turbo')}, ${n(p.figure, 'acrobatie')}, vol le plus long ${p.volMax.toFixed(1).replace('.', ',')} s, enchaînement ×${p.meilleur}, tenu ${min}:${sec}`;
  $('fin').hidden = false;
}
$('reparer').onclick = e => {
  const prix = Math.ceil((1 - moi.vie) * 100 * R.prixReparation * !lireProgres.beta); e.currentTarget.blur();
  if (moi.morte || partie.finie || progres.credits < prix) return;
  progres.credits -= prix; garderProgres(); reparer(); annoncer('Réparée'); note(784, 0.12, 0.2); note(1047, 0.2, 0.2, 'triangle', 0.1);
};
$('rejouer').onclick = e => { pleinEcran(); commencer(); lireCommandes(); e.currentTarget.blur(); };

// ---------- Garage : la voiture tourne à l'écran, on choisit, on part ----------
const NOTES = { Vitesse: p => p.vitesse, Reprise: p => p.acceleration, Chocs: p => p.coup, Dérapage: p => p.controle * p.courbe / p.charge, 'Hors route': p => -p.terrain };
const aMoi = v => (!v.prix && v.trophee === undefined) || progres.voitures.includes(v.nom);
const niveau = (v, piece) => progres.atelier[v.nom]?.[piece] ?? 0;
function amelioree(v) { // la voiture telle que l'atelier l'a faite
  const p = { ...NEUTRE, ...v, niveaux: {} };
  for (const [piece, a] of Object.entries(ATELIER)) { const n = p.niveaux[piece] = niveau(v, piece); for (const k in a.par) p[k] *= a.par[k] ** n; }
  return p;
}
let voiture = 0;
try { voiture = Math.max(0, VEHICULES.findIndex(v => v.nom === localStorage.getItem('carnage-voiture'))); } catch {}
if (!aMoi(VEHICULES[voiture])) voiture = 0;
function prendre(k) {
  voiture = (k + VEHICULES.length) % VEHICULES.length; etabli &&= aMoi(VEHICULES[voiture]);
  const v = VEHICULES[voiture];
  habiller(moi, amelioree(v)); surLaRoute(moi, -12); // un peu en retrait de la grille
  if (aMoi(v)) try { localStorage.setItem('carnage-voiture', v.nom); } catch {}
  $('nom-voiture').textContent = v.nom; $('mot').textContent = v.mot;
  $('notes').replaceChildren(...Object.entries(NOTES).map(([nom, lire]) => { // chaque barre compare aux autres véhicules
    const tous = VEHICULES.map(l => lire({ ...NEUTRE, ...l })), min = Math.min(...tous), max = Math.max(...tous);
    const ligne = document.createElement('div'), barre = document.createElement('i'), plein = document.createElement('b');
    plein.style.width = borne(20 + 80 * (lire(moi.profil) - min) / (max - min), 8, 100) + '%';
    barre.append(plein); ligne.append(nom, barre);
    return ligne;
  }));
  afficherChoix();
}
let vu = progres.circuit; // le circuit montré ; un circuit fermé se regarde mais ne se joue pas
function afficherChoix() {
  const v = VEHICULES[voiture], c = CIRCUITS[vu], ferme = vu > progres.ouvert;
  $('credits').textContent = lireProgres.beta ? 'Bêta : tout est ouvert' : `${progres.credits} crédits`;
  $('mode').textContent = progres.survie ? `Survie : ${R.vies} vies` : 'Contre la montre';
  $('circuit').textContent = `${vu + 1}. ${c.nom}`;
  $('but').textContent = ferme ? `Fermé : gagne d'abord ${CIRCUITS[vu - 1].nom}.` : `Pour gagner : ${viser3('tour')} tours, ou ${viser3('explosion')} épaves, ou ${viser3('zombie')} zombies.`;
  const trophee = !aMoi(v) && v.trophee !== undefined;
  $('partir').textContent = trophee ? `Chef : ${CIRCUITS[v.trophee].nom}` : ferme ? 'Circuit fermé' : aMoi(v) ? 'Partir' : progres.credits >= v.prix ? `Acheter, ${v.prix} crédits` : `Il faut ${v.prix} crédits`;
  $('partir').classList.toggle('non', trophee || ferme || (!aMoi(v) && progres.credits < v.prix));
  if (trophee) $('mot').textContent = `Pas à vendre. Détruis son pilote dans ${c === CIRCUITS[v.trophee] ? 'ce circuit' : `« ${CIRCUITS[v.trophee].nom} »`} et ce véhicule est à toi.`;
  $('atelier').textContent = etabli ? 'Retour' : 'Atelier'; $('atelier').disabled = !aMoi(v);
  $('notes').hidden = etabli; $('pieces').hidden = !etabli;
  $('pieces').replaceChildren(...Object.entries(ATELIER).map(([piece, a]) => {
    const n = niveau(v, piece), prix = lireProgres.beta ? 0 : a.prix[n], b = document.createElement('button');
    b.id = 'piece-' + piece; b.append(`${a.nom} ${'●'.repeat(n)}${'○'.repeat(a.prix.length - n)}`, Object.assign(document.createElement('span'), { textContent: prix ? `${prix} cr` : lireProgres.beta ? (n < 3 ? 'gratuit' : 'remettre à zéro') : 'au maximum' }));
    const non = !lireProgres.beta && (!prix || progres.credits < prix);
    b.classList.toggle('non', non);
    b.onclick = () => {
      if (non) { note(160, 0.2, 0.2, 'square'); return; }
      progres.credits -= prix; (progres.atelier[v.nom] ??= {})[piece] = (n + 1) % (a.prix.length + 1); garderProgres(); prendre(voiture);
      note(196, 0.1, 0.3, 'square'); note(294, 0.1, 0.3, 'square', 0.12); note(587, 0.25, 0.2, 'square', 0.24);
    };
    return b;
  }));
}
let etabli = false; // l'atelier est ouvert
$('atelier').onclick = e => { etabli = !etabli; afficherChoix(); note(392, 0.08, 0.12); e.currentTarget.blur(); };
$('mode').onclick = e => { progres.survie = !progres.survie; garderProgres(); afficherChoix(); note(587, 0.08, 0.12); e.currentTarget.blur(); };
$('circuit').onclick = e => {
  vu = (vu + 1) % CIRCUITS.length; note(523, 0.08, 0.12); e.currentTarget.blur();
  if (vu <= progres.ouvert && vu !== progres.circuit) { progres.circuit = vu; garderProgres(); charger(vu); garer(); } else afficherChoix();
};
function garer() {
  if (!!R.beta !== lireProgres.beta) { // le curseur a changé : l'autre sauvegarde
    if (partie.duree) encaisserCredits(); partie.duree = 0; partie.nouveau = false;
    lireProgres(); vu = progres.circuit; if (!aMoi(VEHICULES[voiture])) voiture = 0; etabli = false; charger(vu);
  }
  if (partie.nouveau) { partie.nouveau = false; progres.circuit = vu = progres.ouvert; garderProgres(); charger(vu); }
  commencer(); partie.garage = true; prendre(voiture);
  $('panneau').hidden = true; $('ouvrir').textContent = '☰';
  $('garage').hidden = false; document.body.classList.add('au-garage');
}
$('precedente').onclick = () => { prendre(voiture - 1); note(440, 0.08, 0.12); };
$('suivante').onclick = () => { prendre(voiture + 1); note(494, 0.08, 0.12); };
$('partir').onclick = e => {
  const v = VEHICULES[voiture];
  e.currentTarget.blur();
  if (vu > progres.ouvert) { note(160, 0.2, 0.2, 'square'); return; }
  if (!aMoi(v)) { // acheter d'abord, partir ensuite
    if (!(progres.credits >= v.prix)) { note(160, 0.2, 0.2, 'square'); return; }
    progres.credits -= v.prix; progres.voitures.push(v.nom); garderProgres(); prendre(voiture);
    [523, 784, 1047].forEach((hz, i) => note(hz, 0.2, 0.2, 'square', i * 0.08)); return;
  }
  pleinEcran(); commencer(); regard.set(Math.cos(capRoute(0)), 0, -Math.sin(capRoute(0))); lireCommandes(); note(660, 0.15, 0.15); };
$('changer').onclick = $('garer').onclick = garer;

// ---------- Chocs : secousse et bruit ----------
let secousse = 0, dernierChoc = 0, chocs = 0;
function choc(force, loin = 0, tole = false) { // force en m/s environ : 2 = frôlement, 15 = énorme
  if (force < 1.5) return;
  if (!loin) { secousse = Math.min(1, Math.max(secousse, 0.2 + force / 14)); chocs++; }
  if (monde.time - dernierChoc < 0.09 && !tole) return;
  dernierChoc = monde.time;
  bruitDeChoc(borne(force / 12, 0.1, 1) / (1 + loin / 20), 0, tole);
}

let son;
function reveillerSon() {
  if (son) { if (son.ctx.state !== 'running') son.ctx.resume(); return; }
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  const ctx = new Audio();
  const bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = bruit.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const sortie = ctx.createDynamicsCompressor(); sortie.connect(ctx.destination);
  const filtre = (type, f, vers) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.connect(vers); return n; };
  const gain = (v, vers) => { const n = ctx.createGain(); n.gain.value = v; n.connect(vers); return n; };
  const volMoteur = gain(0, sortie), ouverture = filtre('lowpass', 400, volMoteur);
  const oscs = [1, 0.503].map(m => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.connect(ouverture); o.start(); return [o, m]; });
  const volPneus = gain(0, sortie), pneus = ctx.createBufferSource();
  pneus.buffer = bruit; pneus.loop = true; pneus.connect(filtre('bandpass', 1100, volPneus)); pneus.start();
  son = { ctx, bruit, sortie, filtre, gain, volMoteur, ouverture, oscs, volPneus };
  ctx.resume();
}
function bruitDeChoc(f, longueur = 0, metal = false) {
  if (!son || !R.sonChocs) return;
  const { ctx } = son, t = ctx.currentTime, fin = t + 0.15 + f * 0.45 + longueur;
  const tole = son.gain(0, son.sortie), src = ctx.createBufferSource();
  tole.gain.setValueAtTime(f * R.sonChocs, t); tole.gain.exponentialRampToValueAtTime(0.001, fin);
  src.buffer = son.bruit; src.connect(son.filtre('lowpass', 500 + f * 3500, tole));
  src.start(t, Math.random() * 0.4); src.stop(fin);
  const coup = son.gain(0, son.sortie), o = ctx.createOscillator();
  coup.gain.setValueAtTime(f * 1.4 * R.sonChocs, t); coup.gain.exponentialRampToValueAtTime(0.001, fin);
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(35, fin);
  o.connect(coup); o.start(t); o.stop(fin);
  if (metal) for (const note of [317, 541, 893]) { // la tôle sonne
    const g = son.gain(0, son.sortie), m = ctx.createOscillator();
    m.type = 'square'; m.frequency.value = note * (0.9 + Math.random() * 0.2);
    g.gain.setValueAtTime(f * 0.13 * R.sonChocs, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12 + f * 0.25);
    m.connect(g); m.start(t); m.stop(t + 0.5);
  }
}
function bouffee(volume, grave, duree) { // un souffle de bruit filtré, qui retombe
  const { ctx } = son, t = ctx.currentTime, g = son.gain(0, son.sortie), src = ctx.createBufferSource(), passe = son.filtre('lowpass', grave * 7, g);
  passe.frequency.exponentialRampToValueAtTime(grave, t + duree);
  g.gain.setValueAtTime(volume * R.sonChocs, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  src.buffer = son.bruit; src.connect(passe); src.start(t, Math.random() * 0.6); src.stop(t + duree);
}
let dernierMou = 0;
function bruitMou(f) { // un corps contre la calandre : un coup sourd, puis ça craque
  if (!son || !R.sonChocs || son.ctx.currentTime - dernierMou < 0.05) return;
  dernierMou = son.ctx.currentTime;
  bouffee(f, 170, 0.22);
  const t = son.ctx.currentTime, g = son.gain(0, son.sortie), o = son.ctx.createOscillator();
  g.gain.setValueAtTime(f * 1.1 * R.sonChocs, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
  o.connect(g); o.start(t); o.stop(t + 0.2);
}
let dernierSec = 0;
function bruitSec(f) { // un morceau rebondit sur la tôle
  if (!son || !R.sonChocs || son.ctx.currentTime - dernierSec < 0.04) return;
  dernierSec = son.ctx.currentTime;
  bouffee(f * 0.5, 600, 0.07);
}
function note(hz, duree, volume, forme = 'triangle', attente = 0) {
  if (!son || !R.sonBonus) return;
  const t = son.ctx.currentTime + attente, g = son.gain(0, son.sortie), o = son.ctx.createOscillator();
  o.type = forme; o.frequency.value = hz; o.connect(g);
  g.gain.setValueAtTime(volume * R.sonBonus * 2, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  o.start(t); o.stop(t + duree);
}
function sonContinu() {
  if (!son) return;
  const { allure, auSol, glisse } = moi;
  const t = son.ctx.currentTime, rapport = Math.abs(allure) / (R.vitesseMax * moi.profil.vitesse / 3.6) * 5, grave = moi.profil.masse ** -0.3; // les lourdes grondent
  const regime = auSol ? 0.25 + 0.75 * (rapport < 1 ? rapport : 0.45 + 0.55 * (rapport % 1)) : 0.6 + 0.4 * cmd.gaz;
  for (const [o, m] of son.oscs) o.frequency.setTargetAtTime((40 + regime * 120) * m * grave, t, 0.05);
  son.ouverture.frequency.setTargetAtTime(250 + regime * 500 + cmd.gaz * 900, t, 0.05);
  son.volMoteur.gain.setTargetAtTime(R.sonMoteur * (0.35 + 0.35 * cmd.gaz), t, 0.05);
  son.volPneus.gain.setTargetAtTime(auSol ? borne((glisse - 3) / 12, 0, 1) * 0.5 * R.sonMoteur : 0, t, 0.05);
}
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, reveillerSon, true);
document.addEventListener('visibilitychange', () => document.hidden ? son?.ctx.suspend() : son?.ctx.resume());

// ---------- Caméra ----------
const rendu = new THREE.WebGLRenderer({ antialias: true });
rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
rendu.shadowMap.enabled = true;
document.body.prepend(rendu.domElement);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 700);
const regard = new THREE.Vector3(1, 0, 0), voulu = new THREE.Vector3(), cible3 = new THREE.Vector3();
let camY = 3, champ = 60, horloge = 0;

function cadrer(dt) {
  const p = auto.position, v = corps.velocity, part = borne(v.length() / (R.vitesseMax / 3.6), 0, 1.2);
  if (partie.garage) { // on tourne autour de la voiture, au-dessus du panneau
    horloge += dt;
    const a = horloge * 0.5 + 0.7, k = Math.max(1, moi.profil.caisse[0] / 4.2), loin = 7.6 * k * k;
    camera.position.set(p.x + Math.cos(a) * loin, 0, p.z + Math.sin(a) * loin);
    camera.position.y = Math.max(p.y + 1.9 * k, hauteur(camera.position.x, camera.position.z) + 0.8);
    const debout = camera.aspect < 1;
    camera.lookAt(cible3.set(p.x, p.y - (debout ? 1.8 * k * k : 0), p.z)); camera.fov = debout ? 66 : 50;
    if (!debout) camera.rotateY(-0.42); // téléphone couché : le panneau est à droite
    camera.updateProjectionMatrix();
    camY = p.y;
    return;
  }
  // on regarde surtout là où la voiture va : le dérapage se voit de profil
  voulu.set(avant.x, 0, avant.z);
  if (moi.figure) voulu.set(v.x, 0, v.z); // la caméra ne tourne pas avec la figure
  else
  if (moi.allure > 3) voulu.normalize().multiplyScalar(0.45).add(cible3.set(v.x, 0, v.z).normalize());
  if (voulu.lengthSq() > 0.01) regard.lerp(voulu.normalize(), vers(R.suivi, dt));
  if (regard.lengthSq() < 0.01) regard.copy(voulu);
  regard.normalize();
  camY += (p.y - camY) * vers(R.suivi * 2, dt);
  camera.position.copy(p).addScaledVector(regard, -R.distance);
  camera.position.y = Math.max(camY + R.hauteur, hauteur(camera.position.x, camera.position.z) + 1);
  const plafond = tablier(camera.position.x, camera.position.z, p.y, true) ?? tablier(p.x, p.z, p.y, true); // sous une passerelle, elle se baisse
  if (plafond) camera.position.y = Math.min(camera.position.y, plafond.ici - EPAISSEUR - 0.4);
  for (let f = 0.2; f <= 1; f += 0.1) { // un mur entre la voiture et la caméra : on se rapproche
    coin.lerpVectors(p, camera.position, f);
    if (murs.some(o => { const q = moule.position.copy(coin); repousser(o, q, 0.4, false); return q.distanceToSquared(coin) > 1e-6; })) { camera.position.lerpVectors(p, camera.position, Math.max(0.25, f - 0.12)); camera.position.y += 0.6; break; }
  }
  cible3.copy(p).addScaledVector(regard, 3); cible3.y += 1;
  camera.lookAt(cible3);

  horloge += dt; secousse = Math.max(0, secousse - dt * 1.8);
  const s = secousse ** 2 * R.secousse, onde = (a, b) => Math.sin(horloge * a) + Math.sin(horloge * b);
  camera.position.y += onde(71, 47) * 0.22 * s;
  camera.rotateX(onde(67, 43) * 0.025 * s); camera.rotateY(onde(59, 83) * 0.02 * s); camera.rotateZ(onde(53, 37) * 0.04 * s);

  champ += (R.champ + R.champVitesse * part * part + (moi.turbo > 0 ? 14 : 0) - champ) * vers(6, dt);
  const portrait = Math.sqrt(Math.min(1, camera.aspect)); // écran debout : on élargit
  camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(champ / 2)) / portrait));
  camera.updateProjectionMatrix();
}
function dimensionner() {
  rendu.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
}
addEventListener('resize', dimensionner); dimensionner();

// ---------- Commandes : pouce gauche = volant, pouce droit = pédales ----------
const touches = new Set(), doigts = new Map();
let doigtVolant = null, x0 = 0, y0 = 0, volantDoigt = 0, hautDoigt = 0;
function lireCommandes() {
  const pads = new Set(doigts.values());
  for (const id of ['gaz', 'frein', 'derapage', 'saut']) $(id).classList.toggle('actif', pads.has(id));
  const t = (...noms) => noms.some(n => touches.has(n)) ? 1 : 0;
  cmd.volant = borne(volantDoigt + t('ArrowRight', 'KeyD') - t('ArrowLeft', 'KeyA'), -1, 1);
  cmd.gaz = +(pads.has('gaz') || pads.has('derapage') || pads.has('saut') || t('ArrowUp', 'KeyW'));
  cmd.frein = +(pads.has('frein') || t('ArrowDown', 'KeyS'));
  cmd.main = +(pads.has('derapage') || t('Space'));
  cmd.saut = +(pads.has('saut') || t('KeyE'));
  cmd.haut = borne(hautDoigt + t('ArrowUp', 'KeyW') - t('ArrowDown', 'KeyS'), -1, 1); // vers le haut de l'écran : piquer du nez
  $('pouce').style.transform = `translate(${volantDoigt * 42}px,${hautDoigt * -14}px)`;
}
$('direction').addEventListener('pointerdown', e => {
  if (doigtVolant !== null) return;
  doigtVolant = e.pointerId; x0 = e.clientX; y0 = e.clientY; e.currentTarget.setPointerCapture(e.pointerId);
});
$('direction').addEventListener('pointermove', e => {
  if (e.pointerId !== doigtVolant) return;
  volantDoigt = borne((e.clientX - x0) / R.courseDoigt, -1, 1); hautDoigt = borne((y0 - e.clientY) / R.courseDoigt, -1, 1); lireCommandes();
});
function pedale(e) { // le pouce peut glisser d'une pédale à l'autre
  if (e.type !== 'pointerdown' && !doigts.has(e.pointerId)) return;
  const id = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pad')?.id;
  doigts.set(e.pointerId, id || doigts.get(e.pointerId)); lireCommandes();
}
$('droite').addEventListener('pointerdown', e => { e.currentTarget.setPointerCapture(e.pointerId); pedale(e); });
$('droite').addEventListener('pointermove', pedale);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
  if (e.pointerId === doigtVolant) { doigtVolant = null; volantDoigt = hautDoigt = 0; }
  doigts.delete(e.pointerId); lireCommandes();
});
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,button')) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.code === 'KeyR') { remettre(); debosseler(moi); }
  touches.add(e.code); lireCommandes();
});
addEventListener('keyup', e => { touches.delete(e.code); lireCommandes(); });
addEventListener('blur', () => { touches.clear(); doigts.clear(); doigtVolant = null; volantDoigt = hautDoigt = 0; lireCommandes(); });
addEventListener('contextmenu', e => e.preventDefault());
// Plein écran : cache la barre de l'application ou du navigateur. Certains téléphones le refusent, le jeu continue alors tel quel.
function pleinEcran() {
  if (document.fullscreenElement) return;
  try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); } catch {}
}
const montrerPlein = () => { $('plein').hidden = !document.fullscreenEnabled || !!document.fullscreenElement; };
$('plein').onclick = e => { pleinEcran(); e.currentTarget.blur(); };
document.addEventListener('fullscreenchange', () => { montrerPlein(); dimensionner(); }); montrerPlein();
$('remettre').onclick = e => { remettre(); debosseler(moi); e.currentTarget.blur(); };

// ---------- Curseurs ----------
const curseurs = {};
function noter() { try { localStorage.setItem('carnage', JSON.stringify({ base, valeurs: R })); } catch {} }
for (const [titre, groupe] of Object.entries(REGLAGES)) {
  $('curseurs').append(Object.assign(document.createElement('h2'), { textContent: titre }));
  for (const [nom, [, min, max, step, libelle]] of Object.entries(groupe)) {
    const label = document.createElement('label'), valeur = document.createElement('output');
    const c = Object.assign(document.createElement('input'), { type: 'range', id: 'r-' + nom, min, max, step });
    const montrer = () => { c.value = R[nom]; valeur.textContent = R[nom]; };
    c.oninput = () => { R[nom] = +c.value; valeur.textContent = R[nom]; noter(); };
    label.append(libelle, valeur, c); $('curseurs').append(label);
    curseurs[nom] = montrer; montrer();
  }
}
$('ouvrir').onclick = e => { $('panneau').hidden = !$('panneau').hidden; e.currentTarget.textContent = $('panneau').hidden ? '☰' : '✕'; e.currentTarget.blur(); };
$('defaut').onclick = () => { Object.assign(R, origine); Object.values(curseurs).forEach(f => f()); noter(); };
async function copier(b, texte) {
  const nom = b.textContent;
  try { await navigator.clipboard.writeText(texte); b.textContent = 'Copié'; }
  catch { $('panneau').hidden = false; $('texte').hidden = false; $('texte').value = texte; $('texte').select(); b.textContent = 'À copier'; }
  setTimeout(() => { b.textContent = nom; }, 2000);
}
$('copier').onclick = () => copier($('copier'), 'Réglages Carnage ' + JSON.stringify(R));

// ---------- Éditeur : on roule, l'objet flotte devant la voiture, on le pose ----------
const posables = Object.keys(TYPES), fantome = new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }));
let choix = 0, quart = 0, futur = null;
fantome.visible = false; scene.add(fantome);
function choisir(k) {
  choix = (k + posables.length) % posables.length;
  const t = TYPES[posables[choix]];
  fantome.geometry = t.fantome ? modele(t.fantome) : modeles[posables[choix]].geometry;
  $('objet').textContent = t.libelle;
}
function editer() {
  fantome.visible = partie.edition;
  if (!partie.edition) return;
  const nom = posables[choix], t = TYPES[nom], loin = 7 + (t.rampe ? 0 : (t.blocs[0]?.[0] ?? 2) / 2), cap = Math.atan2(-avant.z, avant.x), rond = x => Math.round(x * 10) / 10;
  futur = [nom, rond(corps.position.x + Math.cos(cap) * loin), rond(corps.position.z - Math.sin(cap) * loin), Math.round((cap + quart * Math.PI / 4) * 100) / 100];
  const a = asseoir(...futur);
  fantome.position.set(a.x, a.y, a.z); fantome.quaternion.copy(a.q);
}
function changerMonde() {
  try { localStorage.setItem(cleMonde(), JSON.stringify({ ajouts, retraits })); } catch {}
  batir(); note(660, 0.1, 0.12);
}
$('editer').onclick = () => {
  commencer(); partie.edition = true; choisir(choix);
  $('panneau').hidden = true; $('ouvrir').textContent = '☰'; $('editeur').hidden = false; $('info').hidden = true;
};
$('avant').onclick = () => choisir(choix - 1);
$('apres').onclick = () => choisir(choix + 1);
$('tourner').onclick = () => { quart = (quart + 1) % 8; };
$('poser').onclick = () => { if (futur) { ajouts.push(futur); changerMonde(); } };
$('effacer').onclick = () => { // le plus proche de l'emplacement montré
  const d = o => Math.hypot(o.x - futur[1], o.z - futur[2]), o = objets.filter(o => d(o) < 14).sort((a, b) => d(a) - d(b))[0];
  if (!o) return;
  if (ajouts.includes(o.ligne)) ajouts = ajouts.filter(l => l !== o.ligne); else retraits.push(cle(o.ligne));
  changerMonde();
};
$('copier-monde').onclick = () => copier($('copier-monde'), 'Monde Carnage ' + JSON.stringify({ ajouts, retraits }));
$('fini').onclick = () => { $('editeur').hidden = true; $('info').hidden = false; commencer(); };

// ---------- Boucle ----------
const ecrits = {};
function ecrire(id, texte, ou = $(id)) { if (ecrits[id] !== texte) ou.textContent = ecrits[id] = texte; } // réécrire à chaque image coûte cher
function viser(id, p, mot = '') { // flèche et distance vers un point
  const dx = p ? p.x - auto.position.x : 0, dz = p ? p.z - auto.position.z : 0;
  $(id).style.visibility = p ? '' : 'hidden';
  $(id).firstElementChild.style.transform = `rotate(${Math.atan2(dz * regard.x - dx * regard.z, dx * regard.x + dz * regard.z)}rad)`;
  ecrire(id, mot + Math.round(Math.hypot(dx, dz)) + ' m', $(id).lastElementChild);
}
function tater() { // le sol sous mes roues, une fois par image ; un toit ou un tremplin roule comme la route
  const p = corps.position, u = corps.velocity, [ici, d] = pointRoute(p.x, p.z), ou = p.y - hauteur(p.x, p.z) > 1.5 ? 'route' : nature(p.x, p.z, d);
  const c = capRoute(ici), q = surRoute(ici);
  moi.etape = ici; moi.loin = d; moi.voie = (p.x - q.x) * Math.sin(c) + (p.z - q.z) * Math.cos(c);
  moi.perte = ou === 'route' ? 0 : borne((ou === 'sable' ? R.sable : R.terre) / 100 * moi.profil.terrain, 0, 0.75);
  if (moi.mordue) moi.perte = Math.min(0.85, moi.perte + moi.mordue * R.poidsMort / 100);
  if (ou !== 'route' && moi.perte && moi.auSol && moi.allure > 8 && Math.random() < (ou === 'sable' ? 0.7 : 0.25)) // la poussière le montre
    jeter(p.vsub(avant.scale(1.5)).vadd(moi.droite.scale(hasard(0.9))).vsub(moi.haut.scale(0.4)), [u.x * 0.4 + hasard(1), 1 + Math.random(), u.z * 0.4 + hasard(1)], ou === 'sable' ? '#e6cb8f' : '#a89e90', 0.28, 0.5, 0.2, 2);
}
function avancer(reel) {
  const dt = lenteur > 0 ? reel * 0.2 : reel; // les gros chocs ralentissent le temps
  lenteur -= reel;
  monde.gravity.set(0, -pesanteur(), 0);
  // cannon-es applique le frottement par pas et non par seconde : sans ce PAS, tout colle au moindre contact
  monde.frictionGravity.set(0, -pesanteur() * PAS, 0);
  for (const v of rivaux) { const m = R.masseCible * v.type.masse; if (v.corps.mass !== m) { v.corps.mass = m; v.corps.updateMassProperties(); } }
  tater(); trier();
  monde.step(PAS, dt, 12);
  frotter(dt);
  proches = null; // hors du pas de physique, rien n'est ignoré
  for (const v of rivaux) if (v.morte && (v.morte += dt) > 4 && !v.vaincu) renaitre(v);
  for (const v of voitures) {
    v.auto.position.copy(v.corps.interpolatedPosition); v.auto.quaternion.copy(v.corps.interpolatedQuaternion);
    v.auto.updateMatrixWorld();
    v.vehicule.wheelInfos.forEach((r, i) => {
      v.roues[i].pivot.position.y = r.chassisConnectionPointLocal.y - r.suspensionLength;
      v.roues[i].pivot.rotation.y = r.steering; v.roues[i].axe.rotation.z = r.rotation;
    });
  }
  for (const v of rivaux) { // une voiture entre la caméra et moi devient transparente
    const gene = !partie.garage && camera.position.distanceTo(v.auto.position) < 5;
    if (gene === v.gene) continue;
    v.gene = gene;
    for (const t of v.toles) { t.material.transparent = gene; t.material.opacity = gene ? 0.2 : 1; t.material.depthWrite = !gene; t.material.needsUpdate = true; }
    for (const q of v.roues) q.axe.visible = !gene;
  }
  soleil.target.position.copy(auto.position);
  soleil.position.copy(auto.position).add(cible3.set(-14, 40, 12));
  compter(dt); animerPouvoirs(dt); animerObjets(dt); animerZombies(dt); animerColosses(dt); animerMorceaux(dt); animerEclats(dt); cadrer(reel); sonContinu();
  ecrire('saut', moi.tempsAir > 0.1 ? 'Figure' : 'Saut');
  ecrire('vitesse', Math.round(corps.velocity.length() * 3.6));
  animerCourse(); editer();
}
let avantT = 0;
// Si l'image traîne, on la calcule un peu moins fine ; si ça n'aide pas, on revient en arrière et on n'y touche plus.
const rythme = { n: 0, somme: 0, avant: 0, nette: 0 };
function menager(ms) {
  if (rythme.fini || document.hidden || ms > 250) return;
  rythme.somme += ms;
  if (++rythme.n < 90) return;
  const m = rythme.somme / rythme.n, nette = rendu.getPixelRatio();
  rythme.n = rythme.somme = 0;
  if (rythme.avant && m > rythme.avant * 0.93) { rendu.setPixelRatio(rythme.nette); rythme.fini = true; }
  else if (m > 20 && nette > 1.25) { Object.assign(rythme, { avant: m, nette }); rendu.setPixelRatio(Math.max(1.25, nette - 0.35)); }
  else rythme.avant = 0;
}
function image(t) {
  menager(t - avantT);
  avancer(borne((t - avantT) / 1000, 0.001, 0.1)); avantT = t;
  rendu.render(scene, camera);
  requestAnimationFrame(image);
}
charger(progres.circuit); garer();
$('message').hidden = true;
requestAnimationFrame(t => { avantT = t; image(t + 1); });
window.carnage = { avancer, placer, moi, rivaux, chef, amelioree, scene, R, eclats, objets, route, murs, nature, rendu, hauteur, sol, pointRoute, capRoute, batir, pouvoirs, gagner, passerelles, progres, charger, tablier, colosses, abimer, indicePorte, surLaRoute, renaitre, zombies, morceaux, toucher, partie, commencer, prendre, garer, etat: () => ({ chocs, secousse, lenteur }) }; // pour le contrôle
