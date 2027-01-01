// Tout ce qui se voit dans la scène : circuit, voitures, zombies, éclats, caméra. Lit les règles, ne décide de rien.
import * as THREE from 'three';
import { TYPES, ZOMBIES, attirail } from './monde.js';
import MODELES from './modeles.js';
import {
  brancher, borne, vers, hasard, R, pesanteur, etat, monde, CASE, N, DEMI, carte, route, pointRoute, niveaux, hauteur, nature, LARGEUR, EPAISSEUR, REBORD, pistes, portes, passerelles,
  tablier, sol, RAYON, moi, rivaux, voitures, TAILLE, MILIEU, TROUPE, zombies, hausse, GEANT, PORTEE, ECRASE, colosses, MORCEAUX, morceaux, murs, repousser,
  partie, flammes,
} from './regles.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dca36c');
scene.fog = new THREE.Fog('#dca36c', 90, 330);
scene.add(new THREE.HemisphereLight('#fff3e0', '#6b6460', 1.7));
const soleil = new THREE.DirectionalLight('#fff', 2.2);
soleil.castShadow = true;
soleil.shadow.mapSize.set(1024, 1024);
Object.assign(soleil.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 110 });
scene.add(soleil, soleil.target);


const decor = []; // les images que le circuit suivant remplacera
function paysage() {
  for (const x of decor.splice(0)) { scene.remove(x); x.geometry.dispose(); x.material.map?.dispose(); x.material.dispose(); }
  terrasser(); daller(); signaler();
  modeles.arbre.geometry.dispose(); modeles.arbre.geometry = modele([carte.plante]);
}
function terrasser() { // le sol
  const points = [], uv = [], faces = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const a = i * (N + 1) + j;
    points.push(i * CASE - DEMI, niveaux[i][j], DEMI - j * CASE); uv.push(i / N, j / N);
    if (i < N && j < N) faces.push(a, a + N + 1, a + 1, a + N + 2, a + 1, a + N + 1);
  }
  scene.background.set(carte.ciel); scene.fog.color.set(carte.ciel);

  // une seule grande image, vue du ciel : damier et route
  const T = 2048, e = T / (2 * DEMI), toile = Object.assign(document.createElement('canvas'), { width: T, height: T }), d = toile.getContext('2d');
  d.scale(e, e); d.translate(DEMI, DEMI);
  d.fillStyle = carte.sol[0]; d.fillRect(-DEMI, -DEMI, 2 * DEMI, 2 * DEMI);
  d.fillStyle = carte.sol[1];
  for (let x = -DEMI; x < DEMI; x += 8) for (let z = -DEMI; z < DEMI; z += 8) if ((x + z) / 8 & 1) d.fillRect(x, z, 8, 8);
  for (let x = -DEMI; x < DEMI; x += 4) for (let z = -DEMI; z < DEMI; z += 4) if (nature(x + 2, z + 2) === 'sable') { d.fillStyle = carte.sol[(x + z) / 4 & 1 ? 2 : 3]; d.fillRect(x, z, 4.1, 4.1); }
  d.lineCap = d.lineJoin = 'round';
  const battre = (couleur, l, voie = 0) => { // les pistes : terre tassée et deux ornières
    d.strokeStyle = couleur; d.lineWidth = l;
    for (const { points: p } of pistes) { d.beginPath(); p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], n = Math.hypot(b.x - a.x, b.z - a.z); d.lineTo(q.x - (b.z - a.z) / n * voie, q.z + (b.x - a.x) / n * voie); }); d.stroke(); }
  };
  battre(carte.piste[0], 12.5); battre(carte.piste[1], 10.5); for (const s of [-1.9, 1.9]) battre(carte.piste[0], 1.2, s);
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

function daller() { // les passerelles : tout en une seule forme
  const pos = [], nor = [], col = [], K = new THREE.Color();
  const bloc = (place, l, h, e, x, y, z, couleur) => {
    const g = new THREE.BoxGeometry(l, h, e).translate(x, y, z).applyMatrix4(place).toNonIndexed(); K.set(couleur);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < 36; i++) col.push(K.r, K.g, K.b);
  };
  for (const l of passerelles) l.dalles.forEach((d, i) => {
    const long = d.portee, x = long / 2 - 0.25;
    bloc(d.place, long, EPAISSEUR, LARGEUR, x, -EPAISSEUR / 2, 0, i % 2 ? '#6b6570' : '#5b5661');
    bloc(d.place, 2, 0.04, 0.5, x, 0.01, 0, '#e8dfc8');
    d.bords.forEach((m, k) => { // les bords relevés se voient de loin
      const s = k ? 1 : -1;
      bloc(m, d.bord, EPAISSEUR, REBORD - 0.7, 0, -EPAISSEUR / 2, s * (REBORD - 0.7) / 2, i % 2 ? '#7d7680' : '#6d6772');
      bloc(m, d.bord, EPAISSEUR + 0.1, 0.7, 0, -EPAISSEUR / 2, s * (REBORD - 0.35), i % 2 ? '#ff5a2b' : '#f2e6d0');
    });
    for (const [pied, haut] of d.piliers) { bloc(pied, 1, haut, 1, 0, -haut / 2, 0, '#8a4a26'); bloc(pied, 2.2, 0.5, 2.2, 0, -0.25, 0, '#3a3532'); }
  });
  const geo = new THREE.BufferGeometry();
  for (const [nom, t] of [['position', pos], ['normal', nor], ['color', col]]) geo.setAttribute(nom, new THREE.Float32BufferAttribute(t, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.castShadow = m.receiveShadow = true; scene.add(m); decor.push(m);
}

// ---------- Entrées des pistes : deux grands fanions de la couleur de leur arceau ----------
const PISTES = '#1fc7b6', fanions = troupeau([[0.22, 7, 0.22, 0, 3.5, 0, '#3a3532'], [0.1, 1.9, 2.6, 0, 5.9, 1.4, PISTES]], 48);
function signaler() {
  let n = 0;
  for (const { points, chemin } of pistes) if (chemin) for (const l of [points, points.toReversed()]) {
    const i = l.findIndex(p => pointRoute(p.x, p.z)[1] > 13), p = l[i], q = l[i + 1], c = Math.atan2(p.z - q.z, q.x - p.x);
    for (const s of [-1, 1]) { const x = p.x + Math.sin(c) * s * 7, z = p.z + Math.cos(c) * s * 7; fanions.setMatrixAt(n++, pose.compose(pied.set(x, hauteur(x, z), z), giration.setFromAxisAngle(moule.up, c + (s < 0 ? Math.PI : 0)), grandeur.set(1, 1, 1))); }
  }
  fanions.count = n; fanions.instanceMatrix.needsUpdate = true;
}

// ---------- Voitures ----------
const formeRoue = new THREE.Mesh(modele([{ m: 'roue', dim: [RAYON * 2, RAYON * 2, 0.36], y: -RAYON }]), new THREE.MeshLambertMaterial({ vertexColors: true }));
for (const v of voitures) {
  v.auto = new THREE.Group(); v.toles = []; scene.add(v.auto);
  v.roues = Array.from({ length: 4 }, () => { const pivot = new THREE.Group(), axe = formeRoue.clone(); axe.castShadow = true; pivot.add(axe); v.auto.add(pivot); return { pivot, axe }; });
  vetir(v);
}
function vetir(v) { // les tôles et les roues du véhicule que les règles viennent de lui donner
  const p = v.profil, [l, h, e] = p.caisse, ch = p.cabine[1];
  for (const t of v.toles.splice(0)) { v.auto.remove(t); t.geometry.dispose(); t.material.dispose(); }
  const tole = new THREE.Mesh(modele([{ m: p.modele, dim: [l, h + ch + 0.25, e + 0.1], y: -0.38, peint: p.couleur, blanche: p.blanche, roues: l / 2 - 0.68 }, ...p.plus, ...attirail(p, p.niveaux ?? { parechocs: 2, moteur: 2, blindage: 1 })]), new THREE.MeshLambertMaterial({ vertexColors: true }));
  tole.castShadow = tole.receiveShadow = true; v.auto.add(tole); v.toles.push(tole);
  for (const t of v.toles) { t.userData.neuf = t.geometry.attributes.position.array.slice(); t.userData.couleur = t.material.color.clone(); }
  v.roues.forEach((r, i) => {
    const x = (i < 2 ? 1 : -1) * (l / 2 - 0.68), z = (i % 2 ? 1 : -1) * (e / 2 - 0.02);
    r.pivot.position.set(x, 0, z - Math.sign(z) * 0.15); r.axe.scale.z = -Math.sign(z); // dessinée sous l'aile, jante dehors
  });
}
function calciner(v) { for (const t of v.toles) t.material.color.set('#1b1817'); for (const r of v.roues) r.pivot.visible = false; }
function refaire(v) { for (const t of v.toles) t.material.color.copy(t.userData.couleur); for (const r of v.roues) r.pivot.visible = true; debosseler(v); }
function rouler() { // chaque voiture là où la physique l'a mise
  for (const v of voitures) {
    v.auto.position.copy(v.lieu); v.auto.quaternion.copy(v.tourne);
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
    jeter(v.lieu, [hasard(1), 3, hasard(1)], feu ? '#ff7a1f' : v.vie < 0.4 ? '#2a2624' : '#77706b', 0.4, feu ? 0.5 : 1.3, 0, 1.6);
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

// ---------- Zombies ----------
const peau = {}, attributs = {}; // par genre : sa teinte, et ce qu'il porte en plus
const foule = troupeau(pantin(MODELES.zombie, [0.62, 0.72, 0.62], 1.4), TROUPE, peauDe(MODELES.zombie));
for (const [g, k] of Object.entries(ZOMBIES)) if (g !== 'colosse') {
  peau[g] = new THREE.Color(...k.teinte);
  if (k.plus) attributs[g] = troupeau(k.plus, 12);
}
const SPECTRE = new THREE.Color(1.7, 1.3, 3.2), CLAIR = new THREE.Color(3, 2.2, 1.6), BLANC = new THREE.Color(1, 1, 1);
const ondes = Array.from({ length: 4 }, () => { // le cri se voit : des cercles qui s'élargissent
  const o = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d9c8ff', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  o.t = 9; o.visible = false; scene.add(o); return o;
});
function onde(z, couleur = '#d9c8ff') { const o = ondes.reduce((a, b) => a.t > b.t ? a : b); o.t = 0; o.material.color.set(couleur); o.position.set(z.x, z.y + 2.2, z.z); }
function dessinerZombies(dt) {
  for (const g in attributs) attributs[g].count = 0;
  zombies.forEach((z, i) => {
    const furieux = z.spectre || z.genre === 'enrage' || z.furie > monde.time;
    foule.setColorAt(i, z.spectre ? SPECTRE : peau[furieux ? 'enrage' : z.genre]);
    moule.position.set(z.x, z.y, z.z); moule.rotation.set(Math.sin(z.phase) * 0.16, z.cap, furieux || z.genre === 'kamikaze' ? -0.35 : z.genre === 'hurleur' ? 0.15 : -0.12, 'YXZ');
    moule.scale.setScalar(z.vol ? 0 : z.pousse * TAILLE * hausse(z)); moule.updateMatrix();
    if (z.prise) { moule.position.set(...z.prise); moule.rotation.set(0, z.prise[3], -0.45 + Math.sin(z.phase) * 0.12, 'YXZ'); moule.updateMatrix(); moule.matrix.premultiply(moi.auto.matrixWorld); }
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
  foule.count = zombies.length; foule.instanceMatrix.needsUpdate = true;
  if (foule.instanceColor) foule.instanceColor.needsUpdate = true;
  for (const g in attributs) { attributs[g].instanceMatrix.needsUpdate = true; if (attributs[g].instanceColor) attributs[g].instanceColor.needsUpdate = true; }
  ondes.forEach(o => { o.t += dt; o.visible = o.t < 0.8; if (o.visible) { o.scale.setScalar(1 + o.t * 26); o.material.opacity = 0.55 * (1 - o.t / 0.8); } });
}

// ---------- Traînée de feu : deux cônes par flamme, l'orange et le cœur jaune ----------
const brasier = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(), 320);
brasier.frustumCulled = false; scene.add(brasier);
for (let i = 0; i < 320; i++) brasier.setColorAt(i, new THREE.Color(i % 2 ? '#ffd23f' : '#ff6a1a'));
function dessinerFlammes() {
  flammes.forEach((f, i) => {
    const fort = Math.min(1, f.reste, (6.2 - f.reste) * 4, (Math.hypot(camera.position.x - f.x, camera.position.z - f.z) - 3) / 6), // jamais en travers de la vue
      danse = Math.sin(monde.time * 13 + f.x * 3 + f.z);
    for (const k of [0, 1]) {
      moule.position.set(f.x + danse * 0.12 * k, f.y - 0.1, f.z); moule.rotation.set(danse * 0.12, f.x + monde.time * 2, 0);
      moule.scale.set(k ? 0.55 : 1, (k ? 1.3 : 2.3) + danse * 0.5, k ? 0.55 : 1).multiplyScalar(Math.max(0.01, fort)); moule.updateMatrix();
      brasier.setMatrixAt(i * 2 + k, moule.matrix);
    }
  });
  brasier.count = flammes.length * 2; brasier.instanceMatrix.needsUpdate = true;
}

// ---------- Colosses ----------
const cuir = peauDe(MODELES.ogre), geants = troupeau(pantin(MODELES.ogre, [1.7, 1.38, 1.75], 0, n => !n.startsWith('arm')), 4, cuir), zones = [];
const brasGeants = troupeau(pantin(MODELES.ogre, [1.7, 1.38, 1.85], 0, n => n.startsWith('arm')).translate(-GEANT.epaule[0], -GEANT.epaule[1], 0), 4, cuir);
for (let i = 0; i < colosses.length; i++) {
  const zone = new THREE.Mesh(new THREE.CircleGeometry(ECRASE, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, depthWrite: false }));
  zone.visible = false; scene.add(zone); zones.push(zone);
}
function dessinerColosses() {
  colosses.forEach((c, i) => {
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

// ---------- Morceaux ----------
const pose = new THREE.Matrix4(), giration = new THREE.Quaternion(), grandeur = new THREE.Vector3(), pied = new THREE.Vector3();
const tas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), MORCEAUX);
tas.castShadow = tas.receiveShadow = true; tas.frustumCulled = false; scene.add(tas);
function dessinerMorceaux() {
  morceaux.forEach((m, i) => {
    grandeur.copy(m.dim).multiplyScalar(borne((R.dureeMorceaux - m.age) * 2, 0.001, 1));
    tas.setMatrixAt(i, pose.compose(m.p, m.q, grandeur)); tas.setColorAt(i, teinte(m.couleur));
  });
  tas.count = morceaux.length; tas.instanceMatrix.needsUpdate = true;
  if (tas.instanceColor) tas.instanceColor.needsUpdate = true;
}

// ---------- Objets ----------
const modeles = {};
for (const [nom, t] of Object.entries(TYPES)) {
  const image = t.image ?? [...t.eclats, ...t.deco || []];
  modeles[nom] = troupeau(image.length ? image : [[0, 0, 0, 0, 0, 0, '#000']], 200);
  if (!t.image) continue; // un modèle détaillé projette l'ombre de ses cubes : deux fois moins à dessiner
  const m = modeles[nom], ombre = troupeau(t.eclats, 1, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  m.castShadow = ombre.receiveShadow = false; ombre.instanceMatrix = m.instanceMatrix;
  Object.defineProperty(ombre, 'count', { get: () => m.count });
}
modeles.sablier.castShadow = modeles.caisson.castShadow = false;

const invisible = new THREE.Matrix4().makeScale(0, 0, 0);
function montrer(o) {
  if (o.casse) modeles[o.nom].setMatrixAt(o.rang, invisible);
  else {
    if (o.corps) { pied.set(0, -o.type.milieu, 0).applyQuaternion(o.corps.quaternion).add(o.corps.position); giration.copy(o.corps.quaternion); }
    else { pied.set(o.x, o.y, o.z); giration.setFromAxisAngle(moule.up, monde.time * 2 + o.x); }
    modeles[o.nom].setMatrixAt(o.rang, pose.compose(pied, giration, grandeur.setScalar(1)));
  }
  modeles[o.nom].instanceMatrix.needsUpdate = true;
}
function garnir(compte) { for (const nom in modeles) { modeles[nom].count = (compte[nom] ?? -1) + 1; modeles[nom].instanceMatrix.needsUpdate = true; } }

// ---------- Les arceaux : le prochain est vif, les autres sont ternes ----------
const arceaux = troupeau([[0.8, 16, 0.025, 0, 1, -0.5, '#fff'], [0.8, 16, 0.025, 0, 1, 0.5, '#fff'], [0.9, 1.8, 1.025, 0, 9, 0, '#fff']], 30, new THREE.MeshBasicMaterial({ vertexColors: true })); // larges d'un mètre, étirés ensuite ; les pieds s'enfoncent dans les pentes
arceaux.castShadow = arceaux.receiveShadow = false;
const porte = new THREE.Vector3(); // le prochain
function dessinerPortes() {
  portes.forEach((g, k) => {
    const vise = k === partie.prochaine;
    pied.set(g.x, hauteur(g.x, g.z), g.z); if (vise) porte.copy(pied);
    arceaux.setMatrixAt(k, pose.compose(pied, giration.setFromAxisAngle(moule.up, g.cap), grandeur.set(1, 1, g.large ?? R.largeurPorte))); arceaux.setColorAt(k, teinte(vise ? '#ff5a2b' : g.large ? PISTES : '#8a5a48'));
  });
  arceaux.count = portes.length; arceaux.instanceMatrix.needsUpdate = arceaux.instanceColor.needsUpdate = true;
}

// ---------- L'éditeur : l'objet flotte devant la voiture ----------
const fantome = new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }));
fantome.visible = false; scene.add(fantome);
function formerFantome(nom) { const t = TYPES[nom]; fantome.geometry = t.fantome ? modele(t.fantome) : modeles[nom].geometry; }
function placerFantome(a) { fantome.visible = !!a; if (a) { fantome.position.set(a.x, a.y, a.z); fantome.quaternion.copy(a.q); } }

// ---------- Caméra ----------
const rendu = new THREE.WebGLRenderer({ antialias: true });
rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
rendu.shadowMap.enabled = true;
document.body.prepend(rendu.domElement);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 700);
const regard = new THREE.Vector3(1, 0, 0), voulu = new THREE.Vector3(), cible3 = new THREE.Vector3();
let camY = 3, champ = 60, horloge = 0;

const regarder = cap => regard.set(Math.cos(cap), 0, -Math.sin(cap));
function cadrer(dt) {
  const p = moi.auto.position, v = moi.corps.velocity, avant = moi.avant, part = borne(v.length() / (R.vitesseMax / 3.6), 0, 1.2);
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

  horloge += dt;
  const s = etat.secousse ** 2 * R.secousse, onde = (a, b) => Math.sin(horloge * a) + Math.sin(horloge * b);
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

// ---------- Une image ----------
function dessiner(dt, reel) { // dt : temps du jeu, ralenti par les gros chocs ; reel : temps du joueur
  rouler();
  soleil.target.position.copy(moi.auto.position);
  soleil.position.copy(moi.auto.position).add(cible3.set(-14, 40, 12));
  dessinerZombies(dt); dessinerFlammes(); dessinerColosses(); dessinerMorceaux(); animerEclats(dt); dessinerPortes(); cadrer(reel);
}
const rendre = () => rendu.render(scene, camera);

brancher({ jeter, onde, regarder, vetir, bosseler, calciner, refaire, paysage, montrer, garnir });
export { scene, rendu, regard, regarder, porte, eclats, debosseler, formerFantome, placerFantome, dimensionner, dessiner, rendre };
