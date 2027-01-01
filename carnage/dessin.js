// Tout ce qui se voit dans la scène : circuit, voitures, zombies, éclats, caméra. Lit les règles, ne décide de rien.
import * as THREE from 'three';
import { TYPES, ZOMBIES, attirail } from './monde.js';
import MODELES from './modeles.js';
import {
  brancher, borne, vers, R, etat, monde, CASE, N, DEMI, carte, route, pointRoute, niveaux, hauteur, nature, LARGEUR, EPAISSEUR, REBORD, pistes, portes, passerelles,
  tablier, sol, RAYON, moi, rivaux, voitures, TAILLE, MILIEU, TROUPE, zombies, hausse, GEANT, PORTEE, ECRASE, colosses, MORCEAUX, morceaux, murs, repousser,
  partie,
} from './regles.js';
import { scene, rendu, etage, caches, eclairer, rendre as composer } from './image.js';
import { grener, plan, terrain } from './matieres.js';
import { eclats, jeter, teinte, animerParticules } from './particules.js';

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

  // une seule grande image, vue du ciel : distances à la route et aux pistes, sable, tirets ; la matière se calcule à l'écran
  const T = 2048, map = plan(T, (d, loin) => {
    d.fillStyle = '#000'; d.fillRect(0, 0, T, T); d.scale(T / (2 * DEMI), T / (2 * DEMI)); d.translate(DEMI, DEMI);
    d.fillStyle = '#00f'; for (let x = -DEMI; x < DEMI; x += 4) for (let z = -DEMI; z < DEMI; z += 4) if (nature(x + 2, z + 2) === 'sable') d.fillRect(x, z, 4.1, 4.1);
    d.lineCap = d.lineJoin = 'round';
    const tour = new Path2D(), traces = new Path2D(); route.forEach(p => tour.lineTo(p.x, p.z)); tour.closePath();
    for (const { points: p } of pistes) p.forEach((q, i) => i ? traces.lineTo(q.x, q.z) : traces.moveTo(q.x, q.z));
    for (let e = loin; e > 0; e -= 0.4) { const k = Math.round(255 * (1 - e / loin)); d.lineWidth = 2 * e; d.strokeStyle = `rgb(${k},0,0)`; d.stroke(tour); d.strokeStyle = `rgb(0,${k},0)`; d.stroke(traces); }
    d.lineCap = 'butt'; d.lineWidth = 3; d.strokeStyle = '#00f'; d.setLineDash([4, 6]); d.stroke(tour);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(faces); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, terrain(map, carte, etage.solRiche));
  mesh.receiveShadow = true; scene.add(mesh); decor.push(mesh); caches[0] = mesh;
}

// Un modèle 3D de modeles.js, déplié en triangles : dim = taille voulue (les côtés absents suivent), peint = couleur de carrosserie, roues = où tomber sur les essieux
const MOYEU = -0.3; // hauteur du centre des roues quand la voiture repose
const octets = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer, tsl = { h: 0, s: 0, l: 0 };
const VERRE = [0.06, 0], NOIR = [0.9, 0], METAL = [0.38, 0.8], PEINTURE = [0.3, 0.2], ROUILLE = [0.85, 0.3]; // rugosité, métal
function matiere(c) { // d'après la couleur, pour les tôles
  const { r, g, b } = new THREE.Color(c).getRGB({}, THREE.SRGBColorSpace), haut = Math.max(r, g, b), gris = haut - Math.min(r, g, b);
  return b > 0.9 && b > g && g > r + 0.015 ? VERRE : haut < 0.3 ? NOIR : gris < 0.16 ? METAL : haut < 0.62 && r > b * 1.6 ? ROUILLE : PEINTURE;
}
function deplier({ m, dim, x = 0, y = 0, z = 0, peint, blanche, roues }) { // blanche : c'est la carrosserie blanche qu'on repeint
  const d = MODELES[m], mat = [], p = d.pts ??= new Int16Array(octets(d.p)), t = d.tri ??= new Uint16Array(octets(d.t)), k = d.kul ??= new Uint8Array(octets(d.k)), pos = [], col = [];
  const base = dim.findIndex(v => v), [sx, sy, sz] = [0, 1, 2].map(i => (dim[i] ?? dim[base] / d.dim[base] * d.dim[i]) / d.dim[i]), bout = d.dim[0] / 2;
  const reperes = !roues || !d.essieux ? null : [[-bout, -bout * sx], ...[[d.essieux[1], -roues], [d.essieux[0], roues]].flatMap(([o, r]) => [[o - 0.36, r - 0.5], [o + 0.36, r + 0.5]]), [bout, bout * sx]];
  const long = v => { // chaque passage de roue tombe en face de sa roue sans se déformer ; le reste s'étire
    if (!reperes) return v * sx;
    const n = Math.max(1, reperes.findIndex(([o]) => v <= o)), [a, A] = reperes[n - 1], [b, B] = reperes[n];
    return A + (v - a) / (b - a) * (B - A);
  };
  const toit = d.dim[1], aile = 0.56; // en hauteur aussi : l'aile à la taille de la roue, l'habitacle s'étire au-dessus
  const haut = v => !reperes ? v * sy + y : v < aile ? MOYEU + (v - 0.15) * 1.4 : MOYEU + (aile - 0.15) * 1.4 + (v - aile) / (toit - aile) * (toit * sy + y - MOYEU - (aile - 0.15) * 1.4);
  const teintes = d.c.map(c => new THREE.Color(c)), sortes = d.c.map(c => matiere(c)); // avant de repeindre : c'est la couleur d'origine qui dit la matière
  if (roues) teintes.forEach((c, i) => { if (sortes[i] === VERRE) c.multiplyScalar(0.16); }); // vitres fumées
  if (peint) { // toutes les nuances de la couleur vive dominante passent à la nouvelle, plus ou moins claires
    const vif = teintes.find(c => { c.getHSL(tsl, THREE.SRGBColorSpace); return blanche ? tsl.l > 0.8 : tsl.s > 0.3 && tsl.l > 0.2; }) ?? teintes[0], { h, s, l } = vif.getHSL({}, THREE.SRGBColorSpace), neuve = new THREE.Color(peint);
    for (const c of teintes) {
      c.getHSL(tsl, THREE.SRGBColorSpace); const ecart = Math.abs(tsl.h - h);
      if (!blanche ? Math.min(ecart, 1 - ecart) < 0.06 && tsl.s > 0.25 : tsl.l > 0.7) c.copy(neuve).multiplyScalar(borne((tsl.l / l) ** 2, 0.4, 1.8));
    }
  }
  for (let i = 0; i < t.length; i++) {
    const j = t[i] * 3, c = teintes[k[i / 3 | 0]];
    pos.push(long(p[j] * d.e) + x, haut(p[j + 1] * d.e), p[j + 2] * d.e * sz + z); col.push(c.r, c.g, c.b); mat.push(...sortes[k[i / 3 | 0]]);
  }
  return [pos, col, mat];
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
function peauDe({ image }) { const t = new THREE.TextureLoader().load(image); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return grener(new THREE.MeshLambertMaterial({ map: t }), { echelle: 0.9, force: 0.5, bosse: 0.03, translucide: 1 }); }

function modele(blocs) { // des cubes colorés et des modèles 3D fondus en une seule forme
  const pos = [], col = [], mat = [];
  for (const b of blocs) {
    if (b.m) { const [p, c, m] = deplier(b); for (const v of p) pos.push(v); for (const v of c) col.push(v); for (const v of m) mat.push(v); continue; }
    const [l, h, p, x, y, z, c, a = 0, cap = 0] = b, g = new THREE.BoxGeometry(l, h, p).rotateY(cap).rotateZ(a).translate(x, y, z).toNonIndexed(), k = new THREE.Color(c);
    pos.push(...g.attributes.position.array);
    const s = matiere(c); for (let i = 0; i < 36; i++) { col.push(k.r, k.g, k.b); mat.push(...s); }
  }
  const geo = new THREE.BufferGeometry();
  for (const [nom, t] of [['position', pos], ['color', col]]) geo.setAttribute(nom, new THREE.Float32BufferAttribute(t, 3));
  geo.setAttribute('matiere', new THREE.Float32BufferAttribute(mat, 2));
  geo.computeVertexNormals(); // une par face : les arêtes restent nettes
  const nor = geo.attributes.normal; for (let i = 0; i < nor.count; i++) if (!(nor.getX(i) || nor.getY(i) || nor.getZ(i))) nor.setY(i, 1); // un triangle plat n'a pas de face : sans cela, un point blanc
  return geo;
}
function troupeau(blocs, max, habit = grener(new THREE.MeshLambertMaterial({ vertexColors: true }))) { // beaucoup d'exemplaires d'un modèle, dessinés d'un coup
  const m = new THREE.InstancedMesh(blocs.isBufferGeometry ? blocs : modele(blocs), habit, max);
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
  const m = new THREE.Mesh(geo, grener(new THREE.MeshLambertMaterial({ vertexColors: true }), { echelle: 0.16, force: 0.7, bosse: 0.05 }));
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
const peinture = () => grener(etage.reflets ? new THREE.MeshStandardMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }), { echelle: 0.5, force: 0.8, bosse: 0.004, tole: true });
const formeRoue = new THREE.Mesh(modele([{ m: 'roue', dim: [RAYON * 2, RAYON * 2, 0.36], y: -RAYON }]), peinture());
function rhabiller() { // les mêmes objets, dans la matière que permet la qualité du moment
  const m = decor[0].material; if (!!m.isMeshStandardMaterial !== etage.solRiche) { decor[0].material = terrain(m.map, carte, etage.solRiche); m.dispose(); }
  if (!!formeRoue.material.isMeshStandardMaterial === etage.reflets) return;
  formeRoue.material.dispose(); formeRoue.material = peinture();
  for (const v of voitures) {
    for (const r of v.roues) r.axe.material = formeRoue.material;
    for (const t of v.toles) { const a = t.material, { opacity, transparent, depthWrite } = a; t.material = Object.assign(peinture(), { opacity, transparent, depthWrite }); t.material.color.copy(a.color); t.material.froisse.value = a.froisse.value; a.dispose(); }
  }
}
for (const v of voitures) {
  v.auto = new THREE.Group(); v.toles = []; scene.add(v.auto);
  v.roues = Array.from({ length: 4 }, () => { const pivot = new THREE.Group(), axe = formeRoue.clone(); axe.castShadow = true; pivot.add(axe); v.auto.add(pivot); return { pivot, axe }; });
  vetir(v);
}
function vetir(v) { // les tôles et les roues du véhicule que les règles viennent de lui donner
  const p = v.profil, [l, h, e] = p.caisse, ch = p.cabine[1];
  for (const t of v.toles.splice(0)) { v.auto.remove(t); t.geometry.dispose(); t.material.dispose(); }
  const tole = new THREE.Mesh(modele([{ m: p.modele, dim: [l, h + ch + 0.25, e + 0.1], y: -0.38, peint: p.couleur, blanche: p.blanche, roues: l / 2 - 0.68 }, ...p.plus, ...attirail(p, p.niveaux ?? { parechocs: 2, moteur: 2, blindage: 1 })]), peinture());
  tole.castShadow = tole.receiveShadow = true; v.auto.add(tole); v.toles.push(tole);
  for (const t of v.toles) { t.userData.neuf = t.geometry.attributes.position.array.slice(); t.userData.couleur = t.material.color.clone(); }
  v.roues.forEach((r, i) => {
    const x = (i < 2 ? 1 : -1) * (l / 2 - 0.68), z = (i % 2 ? 1 : -1) * (e / 2 - 0.02);
    r.pivot.position.set(x, 0, z - Math.sign(z) * 0.15); r.axe.scale.z = -Math.sign(z); // dessinée sous l'aile, jante dehors
  });
}
function calciner(v) { for (const t of v.toles) { t.material.color.set('#1b1817'); t.material.froisse.value = 1; } for (const r of v.roues) r.pivot.visible = false; }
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
    pos.needsUpdate = true; t.material.froisse.value = Math.min(1, t.material.froisse.value + force * 0.006);
  }
}
function debosseler(v) {
  for (const t of v.toles) { t.material.froisse.value = 0; t.geometry.attributes.position.array.set(t.userData.neuf); t.geometry.attributes.position.needsUpdate = true; }
}

const moule = new THREE.Object3D();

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
const tas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), grener(new THREE.MeshLambertMaterial(), { echelle: 0.8, translucide: 0.5 }), MORCEAUX);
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
  modeles[nom] = troupeau(image.length ? image : [[0, 0, 0, 0, 0, 0, '#000']], 200, nom === 'arbre' ? grener(new THREE.MeshLambertMaterial({ vertexColors: true }), { translucide: 0.9 }) : undefined);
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
  dessinerZombies(dt); dessinerColosses(); dessinerMorceaux(); dessinerPortes(); cadrer(reel); eclairer(regard, reel, rhabiller); animerParticules(dt, camera);
}
const rendre = () => composer(camera);

brancher({ jeter, onde, regarder, vetir, bosseler, calciner, refaire, paysage, montrer, garnir });
export { scene, rendu, regard, regarder, porte, eclats, debosseler, formerFantome, placerFantome, dimensionner, dessiner, rendre };
