// Tout ce qui se voit dans la scène : circuit, voitures, zombies, éclats, caméra. Lit les règles, ne décide de rien.
import * as THREE from 'three';
import { TYPES, ZOMBIES } from './monde.js';
import { fondre, pave, tube, tour } from './formes.js';
import { zombie, PLUS, YEUX, colosse, brasColosse, PLANTES, TRAINE, OBJETS, fanion, chair } from './modeles.js';
import { voiture, garee, marteau, PIVOT, eclair, ELECTRODE, mobiles, livreur, pneu, GROSSEUR, VITRE } from './carrosseries.js';
import {
  brancher, borne, vers, R, pouvoirs, etat, monde, CASE, N, DEMI, carte, route, pointRoute, niveaux, hauteur, nature, dalle, LARGEUR, EPAISSEUR, REBORD, pistes, portes, passerelles,
  tablier, sol, RAYON, moi, rivaux, voitures, troupe, lieuPrise, TAILLE, MILIEU, TROUPE, zombies, hausse, GEANT, PORTEE, ECRASE, colosses, MORCEAUX, morceaux,
  partie,
} from './regles.js';
import { gene } from './pont.js';
import { scene, rendu, etage, caches, eclairer, rendre as composer } from './image.js';
import { grener, plan, terrain, eau, onduler } from './matieres.js';
import { dessinerBoss } from './megaboss.js';
import { dessinerDedans } from './convoi.js';
import { eclats, jeter, teinte, animerParticules } from './particules.js';

const decors = new Map(); let decor = []; // par circuit : son sol et ses passerelles, gardés pour que revenir soit immédiat
function paysage() {
  for (const x of decor) scene.remove(x);
  const vu = decors.get(carte); decor = vu?.decor ?? [];
  if (vu) { for (const x of decor) scene.add(x); caches[0] = decor[0]; semis = vu.semis; vuX = 1e9; }
  else { terrasser(); inonder(); daller(); semer(); decors.set(carte, { decor, semis }); }
  signaler();
  modeles.rocher.teintes = [0, 1, 2].map(k => new THREE.Color(carte.roche ?? carte.sol[k]).multiplyScalar(0.95 + k * 0.12));
  modeles.arbre.changer(PLANTES[carte.plante]);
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
    d.fillStyle = '#00f'; for (let x = -DEMI; x < DEMI; x += 4) for (let z = -DEMI; z < DEMI; z += 4) if (carte.ville ? dalle(x + 2, z + 2) : nature(x + 2, z + 2) === 'sable') d.fillRect(x, z, 4.1, 4.1);
    d.lineCap = d.lineJoin = 'round';
    // en ville, toutes les rues sont de la route (rouge), et le vert suit celles de la course
    const V = carte.ville, tour = new Path2D(), traces = new Path2D(); route.forEach(p => tour.lineTo(p.x, p.z)); tour.closePath();
    for (const { points: p } of pistes) p.forEach((q, i) => i ? traces.lineTo(q.x, q.z) : traces.moveTo(q.x, q.z));
    for (let e = loin; e > 0; e -= 0.4) { const k = Math.round(255 * (1 - e / loin)); d.lineWidth = 2 * e; d.strokeStyle = `rgb(${k},${V ? k : 0},0)`; d.stroke(tour); d.strokeStyle = V ? `rgb(${k},0,0)` : `rgb(0,${k},0)`; d.stroke(traces); }
    d.lineCap = 'butt'; d.lineWidth = 3; d.strokeStyle = '#00f'; d.setLineDash([4, 6]); d.stroke(V ? traces : tour);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(faces); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, terrain(map, carte, etage.solRiche));
  mesh.receiveShadow = true; scene.add(mesh); decor.push(mesh); caches[0] = mesh;
}

function inonder() { // l'eau des bassins : un disque plat, que la rive découpe ; chaque sommet connaît sa profondeur
  for (const b of carte.bassins) {
    const A = 48, C = 12, points = [b.x, b.niveau, b.z], fonds = [b.niveau - hauteur(b.x, b.z)], faces = [], large = b.r * (1 + b.onde) + 3;
    for (let c = 1; c <= C; c++) for (let i = 0; i < A; i++) {
      const a = i / A * 2 * Math.PI, l = large * Math.sqrt(c / C), x = b.x + Math.cos(a) * l, z = b.z + Math.sin(a) * l, k = 1 + (c - 1) * A, o = k - A, n = (i + 1) % A;
      points.push(x, b.niveau, z); fonds.push(b.niveau - hauteur(x, z));
      if (c === 1) faces.push(0, 1 + n, 1 + i); else faces.push(o + i, o + n, k + i, o + n, k + n, k + i);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); geo.setAttribute('fond', new THREE.Float32BufferAttribute(fonds, 1));
    geo.setIndex(faces); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, eau(b)); m.receiveShadow = true; scene.add(m); decor.push(m);
  }
}

// ---------- Des formes calculées (formes.js) aux objets de Three.js ----------
const COUP = 3.15; // le demi-tour du marteau, en radians
const VERRE = [0.06, 0], NOIR = [0.9, 0], METAL = [0.38, 0.8], PEINTURE = [0.3, 0.2], ROUILLE = [0.85, 0.3]; // rugosité, métal
function matiere(c) { // d'après la couleur, pour les tôles
  if (c === VITRE) return VERRE;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), haut = Math.max(r, g, b), gris = haut - Math.min(r, g, b);
  return haut < 0.3 ? NOIR : gris < 0.16 ? METAL : haut < 0.62 && r > b * 1.6 ? ROUILLE : PEINTURE;
}
const sortes = new Map(), sorte = c => sortes.get(c) ?? (sortes.set(c, matiere(c)), sortes.get(c));
function modele(pieces, tole = false, vivant = false) { // tole : rugosité et métal par sommet ; vivant : à quel membre appartient chaque sommet
  const f = fondre(pieces, tole ? (x, y, z, b, c) => b.verre ? VERRE : sorte(c) : vivant ? (x, y, z, b) => b.os : undefined), geo = new THREE.BufferGeometry();
  for (const [nom, t] of [['position', f.pos], ['normal', f.nor], ['color', f.col]]) geo.setAttribute(nom, new THREE.Float32BufferAttribute(t, 3));
  if (tole) geo.setAttribute('matiere', new THREE.Float32BufferAttribute(f.plus, 2));
  if (vivant) geo.setAttribute('os', new THREE.Float32BufferAttribute(f.plus, 4));
  geo.setIndex(f.index); return geo;
}
const sec = o => grener(new THREE.MeshLambertMaterial({ vertexColors: true }), o);
function troupeau(blocs, max, habit = sec(), vivant = false) { // beaucoup d'exemplaires d'un modèle, dessinés d'un coup
  const geo = blocs.isBufferGeometry ? blocs : modele(blocs, false, vivant), m = new THREE.InstancedMesh(geo, habit, max);
  if (vivant) { // ce qui change d'un corps à l'autre : le pas, l'ampleur des gestes, le désordre des bras ; et la couleur du tissu
    geo.setAttribute('vie', m.vie = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3)); geo.setAttribute('habit', m.habit = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3));
  }
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m);
  return m;
}
// Deux finesses d'un même modèle : détaillé jusqu'à « net » mètres, simple au-delà, rien derrière la caméra. rangs : la place de chaque exemplaire, ou null.
const champVu = new THREE.Frustum(), bulle = new THREE.Sphere(), vue = new THREE.Matrix4(), lieux = new THREE.Vector3();
const visible = (x, y, z, rayon) => { bulle.center.set(x, y, z); bulle.radius = rayon; return lieux.distanceToSquared(bulle.center) < (rayon + 14) ** 2 || champVu.intersectsSphere(bulle); }; // tout près, son ombre peut entrer dans l'image
function deuxFinesses(forme, max, net, rayon, loin = 420, habit) {
  const t = { rangs: [], pres: troupeau(forme(1), max, habit), simple: troupeau(forme(0), max, habit), connus: new Map(), changer(f) { const g = t.connus.get(f) ?? [modele(f(1)), modele(f(0))]; t.connus.set(f, g); [t.pres.geometry, t.simple.geometry] = g; } };
  t.simple.castShadow = false;
  t.trier = () => {
    let a = 0, b = 0;
    t.rangs.forEach((m, k) => { if (!m) return;
      const e = m.elements, x = e[12], y = e[13], z = e[14], d = Math.hypot(x - lieux.x, z - lieux.z);
      if (d > loin || !visible(x, y + rayon * 0.5, z, rayon)) return;
      const q = d < net ? t.pres : t.simple, i = d < net ? a++ : b++; q.setMatrixAt(i, m); if (t.teintes) q.setColorAt(i, t.teintes[k * 7 % t.teintes.length]); // chaque façade garde sa couleur
    });
    if (t.teintes && a + b) for (const q of [t.pres, t.simple]) if (q.instanceColor) q.instanceColor.needsUpdate = true;
    t.pres.count = a; t.simple.count = b; t.pres.instanceMatrix.needsUpdate = t.simple.instanceMatrix.needsUpdate = true;
  };
  return t;
}

function daller() { // les passerelles : tout en une seule forme
  const pieces = [], poser = (ou, p) => { const e = ou.elements, o = { p: [], n: [], c: p.c, cs: p.cs }; for (let i = 0; i < p.p.length; i += 3) for (const [de, vers, w] of [[p.p, o.p, 1], [p.n, o.n, 0]]) { const [x, y, z] = [de[i], de[i + 1], de[i + 2]]; for (let k = 0; k < 3; k++) vers.push(e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k] * w); } pieces.push(o); };
  const bloc = (ou, r, ...b) => poser(ou, pave(b, r));
  for (const l of passerelles) l.dalles.forEach((d, i) => {
    const long = d.portee, x = long / 2 - 0.25;
    bloc(d.place, 0, long, EPAISSEUR, LARGEUR, x, -EPAISSEUR / 2, 0, i % 2 ? '#6b6570' : '#5b5661');
    bloc(d.place, 0, 2, 0.04, 0.5, x, 0.01, 0, '#e8dfc8');
    for (const z of [-5, 0, 5]) bloc(d.place, 0, long, 0.4, 0.45, x, -EPAISSEUR - 0.18, z, '#4a3a30'); // les poutres dessous
    d.bords.forEach((m, k) => { // les bords relevés se voient de loin
      const s = k ? 1 : -1;
      bloc(m, 0, d.bord, EPAISSEUR, REBORD - 0.7, 0, -EPAISSEUR / 2, s * (REBORD - 0.7) / 2, i % 2 ? '#7d7680' : '#6d6772');
      bloc(m, 0.1, d.bord, EPAISSEUR + 0.1, 0.7, 0, -EPAISSEUR / 2, s * (REBORD - 0.35), i % 2 ? '#ff5a2b' : '#f2e6d0');
      poser(m, tube([[-d.bord / 2, 0.45, s * (REBORD - 0.3), 0.06], [d.bord / 2, 0.45, s * (REBORD - 0.3), 0.06]], '#a5a09a', { n: 4 })); poser(m, tube([[0, 0, s * (REBORD - 0.3), 0.05], [0, 0.45, s * (REBORD - 0.3), 0.05]], '#a5a09a', { n: 3 })); // garde-corps
    });
    for (const [pied, haut] of d.piliers) { poser(pied, tour([[0.5, -haut], [0.5, -haut + 1.2], [0.42, -haut + 1.6], [0.42, -1], [0.75, -0.35]], '#8a4a26', { n: 8 })); bloc(pied, 0.1, 2.4, 0.5, 2.4, 0, -0.25, 0, '#3a3532'); }
  });
  const m = new THREE.Mesh(modele(pieces), sec({ echelle: 0.16, force: 0.7, bosse: 0.05 }));
  m.castShadow = m.receiveShadow = true; scene.add(m); decor.push(m);
}

// ---------- Entrées des pistes : deux grands fanions turquoise ----------
const PISTES = '#1fc7b6', fanions = troupeau(fanion(PISTES), 48);
function signaler() {
  let n = 0;
  if (!carte.ville) for (const { points, chemin } of pistes) if (chemin) for (const l of [points, points.toReversed()]) {
    const i = l.findIndex(p => pointRoute(p.x, p.z)[1] > 13), p = l[i], q = l[i + 1], c = Math.atan2(p.z - q.z, q.x - p.x);
    for (const s of [-1, 1]) { const x = p.x + Math.sin(c) * s * 7, z = p.z + Math.cos(c) * s * 7; fanions.setMatrixAt(n++, pose.compose(pied.set(x, hauteur(x, z), z), giration.setFromAxisAngle(moule.up, c + (s < 0 ? Math.PI : 0)), grandeur.set(1, 1, 1))); }
  }
  fanions.count = n; fanions.instanceMatrix.needsUpdate = true;
}

// ---------- Voitures ----------
const peinture = () => grener(etage.reflets ? new THREE.MeshStandardMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }), { echelle: 0.5, force: 0.8, bosse: 0.004, tole: true });
const formeRoue = new THREE.Mesh(modele(pneu(0, false), true), peinture()), belleRoue = modele(pneu(1, false), true), roueSport = modele(pneu(1, true), true);
function rhabiller() { // les mêmes objets, dans la matière que permet la qualité du moment
  const m = decor[0].material; if (!!m.isMeshStandardMaterial !== etage.solRiche) { decor[0].material = terrain(m.map, carte, etage.solRiche); m.dispose(); }
  if (!!formeRoue.material.isMeshStandardMaterial === etage.reflets) return;
  formeRoue.material.dispose(); formeRoue.material = peinture();
  for (const v of troupe) {
    for (const r of v.roues) r.axe.material = formeRoue.material;
    for (const t of v.toles) { const a = t.material, { opacity, transparent, depthWrite } = a; t.material = Object.assign(peinture(), { opacity, transparent, depthWrite }); t.material.color.copy(a.color); t.material.froisse.value = a.froisse.value; a.dispose(); }
  }
}
for (const v of troupe) {
  v.auto = new THREE.Group(); v.toles = []; scene.add(v.auto);
  v.roues = Array.from({ length: 4 }, () => { const pivot = new THREE.Group(), axe = formeRoue.clone(); axe.castShadow = true; pivot.add(axe); v.auto.add(pivot); return { pivot, axe }; });
  vetir(v);
}
function vetir(v) { // les tôles et les roues du véhicule que les règles viennent de lui donner
  recoller(v);
  const p = v.profil, [l, , e] = p.caisse, [k1 = 1, k2 = 1, l1 = 1, l2 = 1] = GROSSEUR[p.modele] ?? [];
  for (const t of [...v.toles.splice(0), ...v.lueurs?.splice(0) ?? []]) { v.auto.remove(t); t.geometry.dispose(); t.material.dispose(); }
  const tole = pieces => { const t = new THREE.Mesh(modele(pieces, true), peinture()); t.castShadow = t.receiveShadow = true; v.auto.add(t); v.toles.push(t); return t; };
  tole(voiture(p, p.niveaux ?? { parechocs: 2, moteur: 2, blindage: 1 }, v === moi ? 1 : 0));
  v.marteau = p.modele === 'enclume' ? tole(marteau(p.couleur)) : null;
  const luire = (pieces, o) => { const t = new THREE.Mesh(modele(pieces), new THREE.MeshBasicMaterial(o)); v.auto.add(t); v.lueurs.push(t); return t; };
  v.lueurs = []; v.arcs = v === moi && p.modele === 'anguille' ? [1, 2, 3].map(i => { const a = luire(eclair(i * 20)); a.userData.k = i / 3; return a; }) : [];
  v.mobiles = {}; v.fougue = 0;
  for (const { nom, ou, a = 0, lueur, pieces } of mobiles(p, v === moi ? 1 : 0)) {
    const t = v.mobiles[nom] = lueur ? luire(pieces, { vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) : tole(pieces);
    t.position.set(...ou); t.rotation.set(0, 0, a, 'ZYX'); if (lueur) t.visible = false;
  }
  if (p.metal) for (const t of v.toles) if (t.material.isMeshStandardMaterial) { t.material.metalness = 0.55 * p.metal; t.material.roughness = 0.42 - 0.22 * p.metal; }
  for (const t of v.toles) { t.userData.neuf = t.geometry.attributes.position.array.slice(); t.userData.couleur = t.material.color.clone(); }
  v.roues.forEach((r, i) => {
    const x = (i < 2 ? 1 : -1) * (l / 2 - 0.68), z = (i % 2 ? 1 : -1) * (e / 2 - 0.02), k = r.taille = i < 2 ? k1 : k2, large = i < 2 ? l1 : l2;
    r.axe.geometry = v !== moi ? formeRoue.geometry : ['teigne', 'guillotine'].includes(p.modele) ? roueSport : belleRoue;
    r.axe.castShadow = v === moi; // l'ombre de la caisse couvre celle des roues
    r.pivot.position.set(x, -0.3, z - Math.sign(z) * (0.16 * large + 0.02)); r.axe.scale.set(k, k, -Math.sign(z) * large); r.axe.position.y = RAYON * (k - 1); // dessinée sous l'aile, jante dehors ; plus grande, elle reste posée au sol
    r.axe.visible = r.montee = p.modele !== 'bourrasque' && !(p.modele === 'toupie' && i === 1); if (p.modele === 'toupie' && i < 2) r.pivot.position.z = 0; // un trois-roues ; un hydroglisseur n'en a pas
    r.epaisse = large;
  });
}
const ARC = new THREE.Color('#25c4ff').multiplyScalar(1.5), ARC_VIF = new THREE.Color('#9cecff').multiplyScalar(1.5); // plus clairs que du blanc : ils débordent de lumière
function gresiller(dt) { // un arc grimpe entre les électrodes, se rompt, repart d'en bas ; pendant le court-circuit, les trois à la fois
  moi.arcs.forEach((a, i) => {
    const fort = pouvoirs.arc > 0, d = a.userData; a.visible = !moi.morte && (fort || !i) && (d.k += dt * (fort ? 3.2 : 1.3)) > 0;
    if (d.k > 1) d.k = fort ? 0.05 : -0.1 - Math.random() * 0.5; // entre deux grimpées, un répit
    if (!a.visible || (d.tic = (d.tic ?? 0) - dt) > 0) return;
    d.tic = 0.045; const [x, y, z] = ELECTRODE(d.k), h = (fort ? 0.085 : 0.06) * (0.7 + Math.random() * 0.6); // il change de forme vingt fois par seconde
    a.position.set(x, y, 0); a.scale.set(Math.random() < 0.5 ? h : -h, Math.random() < 0.5 ? h : -h, Math.random() < 0.5 ? z : -z); a.material.color.copy(Math.random() < (fort ? 0.5 : 0.25) ? ARC_VIF : ARC);
  });
}
let heure = 0;
function actionner(v, dt) { // les pièces qui bougent, plus encore tant que le pouvoir dure
  const m = v.mobiles, actif = !v.morte && (v === moi ? pouvoirs[v.profil.special] > 0 : v.actif > 0), f = v.fougue += ((actif ? 1 : 0) - v.fougue) * Math.min(1, dt * 7);
  if (m.haut) { // la mâchoire claque, les rouleaux s'emballent ; sinon ils tournent avec les roues
    const k = f * Math.abs(Math.sin(heure * 9)), w = v.morte ? 0 : dt * (v.corps.velocity.length() * 0.12 + 15 * f);
    m.haut.rotation.z = 0.5 * k; m.bas.rotation.z = -0.2 * k; m.rouleau0.rotation.z -= w; m.rouleau1.rotation.z += w;
  }
  if (m.jet) { // deux jets de feu, la citerne rougit
    m.jet.visible = actif; m.jet.scale.set(0.75 + Math.random() * 0.6, 0.85 + Math.random() * 0.35, 1);
    if (!v.morte) m.citerne.material.color.copy(m.citerne.userData.couleur).multiply(CHAUD.setRGB(1 + 1.6 * f, 1 + 1.1 * f, 1));
  }
  if (m.queue) { // la queue se balance ; pendant le dard, elle se tourne vers sa proie et se détend
    const t = m.queue, pique = v.pique > 0 ? Math.sin(Math.min(1, (0.34 - v.pique) / 0.34) * Math.PI) : 0, q = v.proie?.corps.position;
    if (q) { const d = cible3.copy(q).sub(v.lieu); v.visee = Math.atan2(-(d.x * v.droite.x + d.z * v.droite.z), d.x * v.avant.x + d.z * v.avant.z); }
    const cap = f > 0.05 && (q || v.pique > 0) ? v.visee : 0.12 * Math.sin(heure * 2.3) * (1 + f);
    t.rotation.order = 'YZX'; t.rotation.y += Math.atan2(Math.sin(cap - t.rotation.y), Math.cos(cap - t.rotation.y)) * Math.min(1, dt * 22);
    t.rotation.z = 0.05 * Math.sin(heure * 3.1) + 0.15 * f - 0.55 * pique; t.scale.setScalar(1 + 0.12 * f + 0.9 * pique);
  }
  if (m.couperet) m.couperet.position.y = -0.62 * f * Math.max(0, Math.sin(heure * 11)) - (v.tranche > 0 ? 0.1 : 0); // la lame tombe et remonte
  if (m.rabatteur) { m.rabatteur.rotation.z -= v.morte ? 0 : dt * (v.allure * 0.25 + 1.2 + 16 * f); m.rabatteur.scale.set(1 + 0.25 * f, 1 + 0.25 * f, 1); }
  if (m.trompe) m.trompe.rotation.z = 0.06 * Math.sin(heure * 2.1) + f * (1.25 + 0.12 * Math.sin(heure * 9)); // elle barrit
  if (m.scie) { v.toupille = f > 0.02 ? (v.toupille ?? 0) + dt * 19 * f : 0; m.scie.scale.set(1 + 0.3 * f, 1, 1 + 1.0 * f); m.scie.rotation.y = 0; } else v.toupille = 0;
  if (m.helice) {
    if (!v.morte) m.helice.rotation.x += dt * (9 + Math.abs(v.allure) * 0.6 + 30 * f); m.vent.visible = !v.morte; m.rafale.visible = f > 0.03 && !v.morte; m.rafale.rotation.x += dt * 13; m.rafale.scale.setScalar(0.4 + 0.6 * f); m.rafale.material.color.setScalar(0.75 * f); m.vent.material.color.setScalar(0.12 + Math.min(0.2, Math.abs(v.allure) * 0.006) + 0.6 * f);
    if (v.auSol && !v.morte && v.allure > 4 && Math.random() < dt * 45) { const c = Math.random() < 0.5 ? -1 : 1, u = v.corps.velocity; jeter(pied.copy(v.lieu).addScaledVector(v.droite, c * 1.1).addScaledVector(v.avant, Math.random() * 3 - 2).addScaledVector(v.haut, -0.6), [u.x * 0.4 + v.droite.x * c * 3, 0.8, u.z * 0.4 + v.droite.z * c * 3], '#cbb48a', 0.3, 0.5, 0.1, 2); } // la jupe chasse la poussière
  }
  if (m.trompe || v.gros) v.roues.forEach(r => { const k = r.taille * (1 + 0.5 * v.gros); r.axe.scale.set(k, k, Math.sign(r.axe.scale.z) * r.epaisse * (1 + 0.25 * v.gros)); r.axe.position.y = RAYON * (k - 1 - 1.6 * v.gros); });
  if (m.fleche) { // la flèche s'allonge et tourne, la boule s'écarte en grossissant ; puis tout revient se poser à l'arrière
    const h = v.pilon || 0, l = h < 1 ? h * h : 1 - (h - 1) ** 2 * (5 - 2 * h), b = Math.PI * 1.03 * l; // pilée net : elle passe par-dessus la cabine, et revient
    const e = Math.max(f, 0.8 * (v.balant || 0), h && Math.min(1, h * 4, (2 - h) * 3)), t = m.fleche.rotation, k = 1 + 1.3 * e; if (actif || v.balant > 0.02) t.y = v.ronde; else t.y += (Math.round(t.y / (2 * Math.PI)) * 2 * Math.PI - t.y) * Math.min(1, dt * 5);
    t.order = 'YZX'; t.z = -b; m.fleche.scale.set(k, 1, 1); m.boule.rotation.order = 'YZX'; m.boule.rotation.set(0, t.y, -(1.1 + 0.47 * Math.min(1, l * 3)) * e - b - 0.55 * l); m.boule.scale.setScalar(1 + e);
    const c = 1.55 * k * Math.cos(b); m.boule.position.set(-0.75 - c * Math.cos(t.y), 2.45 + 1.55 * k * Math.sin(b), c * Math.sin(t.y));
  }
  if (m.couvercle) { // le cercueil s'ouvre et bat ; entrouvert le reste du temps
    m.couvercle.rotation.x = -0.14 - f * (1.35 + 0.12 * Math.sin(heure * 13)); m.lueur.visible = f > 0.05; m.lueur.material.color.setScalar(f * (1.3 + 0.3 * Math.sin(heure * 17)));
  }
}
const CHAUD = new THREE.Color();
let frappe = 0; // secondes où le marteau reste planté au sol
function marteler(dt) { // l'onde de choc : il s'arme pendant le bond, passe par-dessus la benne et touche le sol avec la voiture
  const m = moi.marteau, p = moi.corps.position; if (!m) return;
  let but = 0, vite = 5;
  if (pouvoirs.onde && !moi.morte) { const tombe = moi.chute >= 0.6; but = tombe ? COUP * (1 - borne((p.y - sol(p.x, p.z, p.y) - 1.3) / 6, 0, 0.8)) : -0.3; vite = tombe ? 40 : 9; frappe = tombe ? 0.45 : 0; }
  else if (frappe > 0) { frappe -= dt; but = COUP; vite = 60; }
  const a = m.rotation.z += (but - m.rotation.z) * Math.min(1, dt * vite), k = 1 + 0.4 * borne(a / COUP, 0, 1); // il grandit en frappant : sinon il n'atteindrait pas le sol
  m.scale.setScalar(k); m.position.set(PIVOT[0] - k * (PIVOT[0] * Math.cos(a) - PIVOT[1] * Math.sin(a)), PIVOT[1] - k * (PIVOT[0] * Math.sin(a) + PIVOT[1] * Math.cos(a)), 0);
}
// ---------- Une voiture coupée en deux : chaque tôle donne ses triangles de devant à l'une, ceux de derrière à l'autre, et une cloison noire ferme la coupe ----------
const cloison = modele([pave([0.1, 0.55, 1.5, 0, 0.1, 0, '#14100f'], 0), pave([0.14, 0.12, 1.2, 0, -0.2, 0, '#5a5350'], 0)]), noircie = sec();
function couper(v) {
  recoller(v);
  const quart = v.profil.caisse[0] / 4, m = v.moitie = new THREE.Group(); scene.add(m);
  for (const t of v.toles) {
    const g = t.geometry, x = g.attributes.position, i = g.index.array, devant = [], derriere = [];
    for (let k = 0; k < i.length; k += 3) ((x.getX(i[k]) + x.getX(i[k + 1]) + x.getX(i[k + 2])) / 3 + t.position.x > 0 ? devant : derriere).push(i[k], i[k + 1], i[k + 2]);
    const suite = new THREE.BufferGeometry(); suite.attributes = g.attributes; suite.setIndex(derriere);
    const b = new THREE.Mesh(suite, t.material); b.position.copy(t.position); b.position.x += quart; b.quaternion.copy(t.quaternion); b.castShadow = true; m.add(b);
    t.userData.entiere = g.index; g.setIndex(devant);
  }
  const a = new THREE.Mesh(cloison, noircie), b = a.clone(); a.position.x = 0.04; b.position.x = quart - 0.04; v.auto.add(a); m.add(b); v.cloison = a;
}
function recoller(v) {
  if (!v.moitie) return;
  for (const b of v.moitie.children) if (b.geometry !== cloison) { b.geometry.attributes = {}; b.geometry.dispose(); }
  for (const t of v.toles) if (t.userData.entiere) { t.geometry.setIndex(t.userData.entiere); t.userData.entiere = null; }
  scene.remove(v.moitie); v.auto.remove(v.cloison); v.moitie = null;
}
function arracher(v, face) { // ce qui dépasse de ce côté a disparu, et la tôle est enfoncée
  const [l, , e] = v.profil.caisse, axe = face < 2 ? 'X' : 'Z', s = face % 2 ? -1 : 1, bord = face < 2 ? l / 2 - 0.06 : e / 2 - 0.03;
  for (const t of v.toles) { const p = t.geometry.attributes.position, u = t.position[axe.toLowerCase()]; for (let i = 0; i < p.count; i++) if (s * (p['get' + axe](i) + u) > bord) p['set' + axe](i, s * bord - u); p.needsUpdate = true; }
  bosseler(v, pied.set(face < 2 ? s * l / 2 : 0, 0.3, face < 2 ? 0 : s * e / 2).applyMatrix4(v.auto.matrixWorld).clone(), 22);
}
const CHARBON = new THREE.Color('#1b1817');
function noircir(v) { // plus elle est abîmée, plus elle est noire de suie ; la tienne reste lisible
  const k = v.morte ? -1 : Math.round(borne(0.7 - v.vie, 0, 0.7) / 0.7 * 8) / 8 * (v === moi ? 0.4 : 0.75); if (k === v.suie || k < 0) return;
  v.suie = k; for (const t of v.toles) t.material.color.copy(t.userData.couleur).lerp(CHARBON, k);
}
function calciner(v) { v.suie = 1; for (const t of v.toles) { t.material.color.set('#1b1817'); t.material.froisse.value = 1; } for (const r of v.roues) r.pivot.visible = false; }
function refaire(v) { v.suie = 0; recoller(v); for (const t of v.toles) t.material.color.copy(t.userData.couleur); for (const r of v.roues) r.pivot.visible = true; debosseler(v); }
let patine = 0; // de combien les roues arrière ont tourné pour rien, sur les chapeaux de roues
function rouler(dt) { // chaque voiture là où la physique l'a mise
  for (const v of troupe) v.auto.visible = !v.absente;
  if (moi.surPlace || partie.gaz) patine = (patine + dt * 45) % (2 * Math.PI);
  for (const v of voitures) {
    v.auto.position.copy(v.lieu); v.auto.quaternion.copy(v.tourne); v.auto.scale.y = v.plate ? 0.45 : 1;
    if (v.toupille) v.auto.rotateY(v.toupille);
    v.auto.updateMatrixWorld(); noircir(v);
    if (v.moitie && v.arriere) { v.moitie.position.copy(v.arriere.p); v.moitie.quaternion.copy(v.arriere.q); }
    v.vehicule.wheelInfos.forEach((r, i) => {
      v.roues[i].pivot.position.y = Math.min(-0.2, r.chassisConnectionPointLocal.y - r.suspensionLength); // jamais à travers le capot
      v.roues[i].pivot.rotation.y = r.steering; v.roues[i].axe.rotation.z = r.rotation - (i > 1 && v === moi ? patine : 0);
    });
  }
  for (const v of rivaux) { // une voiture entre la caméra et moi devient transparente
    const pres = v.auto.position.distanceTo(camera.position) < 45; for (const t of v.toles) t.castShadow = pres; // au loin, l'ombre ne se voit pas
    const gene = !partie.garage && camera.position.distanceTo(v.auto.position) < 5;
    if (gene === v.gene) continue;
    v.gene = gene;
    for (const t of v.toles) { t.material.transparent = gene; t.material.opacity = gene ? 0.2 : 1; t.material.depthWrite = !gene; t.material.needsUpdate = true; }
    for (const q of v.roues) q.axe.visible = q.montee && !gene;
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
const PROCHE = 20, chairs = { echelle: 0.9, force: 0.5, bosse: 0.03, translucide: 1, vivant: true }; // à moins de PROCHE mètres, le modèle détaillé
const foules = [1, 0].map(fin => troupeau(zombie(fin), TROUPE, sec(chairs), true)), HABITS = ['#c9c2b4', '#8fa3b5', '#b5806a', '#8f9a6b', '#a08fa8', '#d6c9a0', '#70757d'].map(c => new THREE.Color(c).multiplyScalar(1.7));
foules[0].customDepthMaterial = grener(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { vivant: true, ombre: true }); foules[1].castShadow = false;
for (const [g, k] of Object.entries(ZOMBIES)) if (g !== 'colosse') {
  peau[g] = new THREE.Color(...k.teinte);
  if (PLUS[g]) attributs[g] = g === 'traqueur' || g === 'enrage' ? troupeau(PLUS[g](1), 12, sec(chairs), true) : troupeau(PLUS[g](1), 12); // leurs membres bougent
}
const braises = troupeau(YEUX(), 24, grener(new THREE.MeshBasicMaterial({ fog: false, vertexColors: true }), { vivant: true, ombre: true }), true), ROUGE = new THREE.Color(5, 0.5, 0.1), AMBRE = new THREE.Color(4, 2, 0.3); braises.castShadow = false;
// Le cortège : mes revenants sont violets, ceux d'un chef rouges, avec sous eux le même cercle que sous la voiture de ce chef
const AMI = new THREE.Color(1.5, 1.1, 3.4), ENNEMI = new THREE.Color(3.4, 0.7, 0.5), ROND_AMI = new THREE.Color('#7a4dff'), ROND_ENNEMI = new THREE.Color('#ff2a12'), cercles = new THREE.InstancedMesh(new THREE.RingGeometry(0.72, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false, fog: false }), 40), suzerains = new Set();
cercles.frustumCulled = false; cercles.count = 0; cercles.setColorAt(0, ROND_AMI); scene.add(cercles);
function cercler(x, y, z, r, ami) { if (cercles.count > 39) return; const i = cercles.count++; moule.rotation.set(0, 0, 0); moule.position.set(x, y + 0.12, z); moule.scale.setScalar(r); moule.updateMatrix(); cercles.setMatrixAt(i, moule.matrix); cercles.setColorAt(i, ami ? ROND_AMI : ROND_ENNEMI); }
const CLAIR = new THREE.Color(3, 2.2, 1.6), BLANC = new THREE.Color(1, 1, 1);
const ondes = Array.from({ length: 4 }, () => { // le cri se voit : des cercles qui s'élargissent
  const o = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d9c8ff', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  o.t = 9; o.visible = false; scene.add(o); return o;
});
function onde(z, couleur = '#d9c8ff') { const o = ondes.reduce((a, b) => a.t > b.t ? a : b); o.t = 0; o.material.color.set(couleur); o.position.set(z.x, z.y + 2.2, z.z); }
function dessinerZombies(dt) {
  for (const g in attributs) attributs[g].count = 0;
  for (const f of foules) f.count = 0;
  braises.count = cercles.count = 0; suzerains.clear();
  zombies.forEach((z, rang) => {
    const d = Math.hypot(z.x - lieux.x, z.z - lieux.z);
    if (z.vol && !z.corps || d > 330 || !z.prise && !visible(z.x, z.y + 1, z.z, 2.5)) return;
    const foule = foules[d < PROCHE ? 0 : 1], i = foule.count++;
    const furieux = z.spectre && z.course > 0 || z.genre === 'enrage' || z.furie > monde.time;
    foule.setColorAt(i, z.spectre ? z.maitre === moi ? AMI : ENNEMI : peau[furieux ? 'enrage' : z.genre]);
    const patte = z.genre === 'enrage' && !z.corps, k = z.pousse * TAILLE * hausse(z); // le grimpeur court à quatre pattes
    moule.position.set(z.x, z.y, z.z); if (patte) { moule.position.x -= Math.cos(z.cap) * 1.1 * k; moule.position.z += Math.sin(z.cap) * 1.1 * k; moule.position.y += (0.5 + 0.07 * Math.sin(z.phase * 2)) * k; }
    moule.rotation.set(patte ? 0 : Math.sin(z.phase) * 0.16, z.cap, patte ? -1.35 + 0.12 * Math.cos(z.phase) : z.cible && z.course > 0 ? -0.5 : furieux || z.genre === 'kamikaze' ? -0.35 : z.genre === 'hurleur' ? 0.15 : -0.12, 'YXZ');
    moule.scale.setScalar(z.vol ? 0 : k); moule.updateMatrix();
    if (z.prise) { const q = lieuPrise(z.prise, z.monte), haut = Math.min(1, z.monte); moule.position.set(q[0], q[1], q[2]); moule.rotation.set(Math.sin(z.phase) * 0.12, q[3], -1.1 + 0.3 * haut - 0.12 * Math.abs(Math.sin(z.phase)), 'YXZ'); moule.updateMatrix(); moule.matrix.premultiply(moi.auto.matrixWorld); }
    if (z.corps) { // le modèle est posé sur ses pieds, le corps tourne autour de son milieu
      const m = z.corps, t = borne((R.dureeMorceaux - m.age) * 2, 0.001, 1) * TAILLE;
      pied.set(0, -MILIEU, 0).applyQuaternion(m.q).add(m.p);
      moule.matrix.compose(pied, m.q, grandeur.setScalar(t));
    }
    foule.setMatrixAt(i, moule.matrix); foule.vie.setXYZ(i, z.phase, z.corps ? 1.1 : z.prise ? 0.25 : furieux || z.genre === 'kamikaze' ? 0.85 : 0.5, z.corps ? 1 : z.prise ? 3 : patte ? 2 : 0); const h = HABITS[rang % HABITS.length]; foule.habit.setXYZ(i, h.r, h.g, h.b);
    if (!z.corps && !z.vol && (z.spectre || z.genre === 'enrage' || z.genre === 'traqueur') && braises.count < 24) { braises.setColorAt(braises.count, z.spectre ? z.maitre === moi ? AMI : ROUGE : z.genre === 'enrage' ? ROUGE : z.cible ? ROUGE : AMBRE); braises.vie.setXYZ(braises.count, foule.vie.getX(i), foule.vie.getY(i), foule.vie.getZ(i)); braises.setMatrixAt(braises.count++, moule.matrix); }
    if (z.spectre && !z.vol) { suzerains.add(z.maitre); cercler(z.x, z.y, z.z, 0.85, z.maitre === moi); moule.rotation.order = 'YXZ'; }
    const sac = attributs[z.genre];
    if (sac && !z.vol && !z.corps && sac.count < 12) {
      if (z.genre === 'kamikaze') sac.setColorAt(sac.count, Math.sin(monde.time * (z.bip < 0.4 ? 30 : 8)) > 0 ? CLAIR : BLANC); // elle clignote
      sac.vie?.setXYZ(sac.count, z.phase, foule.vie.getY(i), foule.vie.getZ(i));
      sac.setMatrixAt(sac.count++, moule.matrix);
    }
  });
  for (const v of suzerains) if (!v.morte && v !== moi) cercler(v.lieu.x, sol(v.lieu.x, v.lieu.z, v.lieu.y), v.lieu.z, v.profil.caisse[0] * 0.62, false);
  cercles.instanceMatrix.needsUpdate = cercles.instanceColor.needsUpdate = true;
  braises.instanceMatrix.needsUpdate = braises.vie.needsUpdate = true; if (braises.instanceColor) braises.instanceColor.needsUpdate = true;
  moule.rotation.order = 'XYZ';
  for (const f of foules) { f.instanceMatrix.needsUpdate = f.vie.needsUpdate = f.habit.needsUpdate = true; if (f.instanceColor) f.instanceColor.needsUpdate = true; }
  for (const g in attributs) { attributs[g].instanceMatrix.needsUpdate = true; if (attributs[g].vie) attributs[g].vie.needsUpdate = true; if (attributs[g].instanceColor) attributs[g].instanceColor.needsUpdate = true; }
  ondes.forEach(o => { o.t += dt; o.visible = o.t < 0.8; if (o.visible) { o.scale.setScalar(1 + o.t * 26); o.material.opacity = 0.55 * (1 - o.t / 0.8); } });
}

// ---------- Colosses ----------
const geants = troupeau(colosse(), 4, sec(chairs), true), brasGeants = troupeau(brasColosse(), 4, geants.material, true), zones = [];
for (let i = 0; i < colosses.length; i++) {
  const zone = new THREE.Mesh(new THREE.CircleGeometry(ECRASE, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, depthWrite: false }));
  zone.visible = false; scene.add(zone); zones.push(zone);
}
function dessinerColosses() {
  let n = 0;
  colosses.forEach((c, i) => {
    const la = c.etat !== 'absent', roulis = la && c.etat === 'marche' ? Math.sin((c.pas ?? 0)) * 0.07 : 0;
    moule.position.set(c.x, c.y, c.z); moule.rotation.set(roulis, c.cap, c.etat === 'arme' ? 0.12 : c.etat === 'frappe' ? -0.2 : 0, 'YXZ'); moule.scale.setScalar(la ? 1 : 0); moule.updateMatrix();
    if (la && visible(c.x, c.y + 2, c.z, 5)) {
      geants.setMatrixAt(n, moule.matrix); geants.vie.setXYZ(n, c.pas ?? 0, c.etat === 'marche' ? 0.4 : 0.05, 0);
      brasGeants.setMatrixAt(n++, pose.makeRotationZ(c.bras).setPosition(...GEANT.epaule, 0).premultiply(moule.matrix));
    }
    const z = zones[i]; z.visible = c.etat === 'arme' || (c.etat === 'frappe' && c.t < 0.15);
    if (z.visible) { z.position.set(c.x + Math.cos(c.cap) * PORTEE, 0, c.z - Math.sin(c.cap) * PORTEE); z.position.y = sol(z.position.x, z.position.z) + 0.3; const k = c.etat === 'arme' ? c.t / R.armeColosse : 1; z.scale.setScalar(0.3 + 0.7 * k); z.material.opacity = 0.2 + 0.4 * k; }
  });
  moule.rotation.order = 'XYZ';
  geants.count = brasGeants.count = n; geants.vie.needsUpdate = geants.instanceMatrix.needsUpdate = brasGeants.instanceMatrix.needsUpdate = true;
}

// ---------- Morceaux ----------
const pose = new THREE.Matrix4(), giration = new THREE.Quaternion(), grandeur = new THREE.Vector3(), pied = new THREE.Vector3();
const blanche = o => grener(new THREE.MeshLambertMaterial(), o), dur = troupeau([pave([1, 1, 1, 0, 0, 0, '#ffffff'], 0.07)], MORCEAUX, blanche({ echelle: 0.8 })), gomme = troupeau(pneu(0, false), 48), mou = troupeau(chair(), MORCEAUX, blanche({ echelle: 0.9, translucide: 0.6 }));
function dessinerMorceaux() { // la chair est ronde, le bois et la tôle ont des arêtes
  dur.count = mou.count = gomme.count = 0;
  for (const m of morceaux) {
    if (!visible(m.p.x, m.p.y, m.p.z, 2)) continue;
    const t = m.roue ? gomme : m.mou ? mou : dur, i = t.count++; if (m.roue && i > 47) { t.count--; continue; }
    grandeur.copy(m.dim).multiplyScalar(borne((R.dureeMorceaux - m.age) * 2, 0.001, 1));
    t.setMatrixAt(i, pose.compose(m.p, m.q, grandeur)); if (!m.roue) t.setColorAt(i, teinte(m.couleur));
  }
  for (const t of [dur, mou, gomme]) { t.instanceMatrix.needsUpdate = true; if (t.instanceColor) t.instanceColor.needsUpdate = true; }
}

// ---------- Objets ----------
const modeles = {}, NET = { immeuble: [36, 15], tour: [55, 26], boutique: [45, 15], garee: [30, 3], pavillon: [42, 9], feuillu: [30, 5], muret: [35, 3], rocher: [45, 3.5], conteneur: [40, 5.5], gradin: [70, 16], projecteur: [60, 18], hangar: [80, 17], bocage: [60, 16], falaise: [60, 20], palissade: [70, 16], digue: [60, 12], botte: [40, 2.5], rampe: [60, 14], camion: [45, 6] };
const FORMES = { ...OBJETS, tremplin: OBJETS.rampe, envol: OBJETS.rampe, bus: livreur, garee, arbre: PLANTES.cactus };
for (const [nom, t] of Object.entries(TYPES)) {
  const f = FORMES[nom] ?? (() => [[0, 0, 0, 0, 0, 0, '#000']]), [net, rayon] = NET[nom] ?? (nom === 'tremplin' || nom === 'envol' ? NET.rampe : nom === 'bus' ? NET.camion : nom === 'sablier' ? [25, 60] : [32, nom === 'arbre' ? 5 : 1.6]);
  modeles[nom] = deuxFinesses(fin => f(fin, t), 200, net, rayon, 420, nom === 'arbre' ? sec({ translucide: 0.9 }) : undefined);
}
const FACADES = ['#ffffff', '#d9a58c', '#c9c0a8', '#a9b7c4', '#e6d3b0', '#b9a3a0'].map(c => new THREE.Color(c)); for (const nom of ['immeuble', 'tour', 'boutique']) modeles[nom].teintes = FACADES;
modeles.pavillon.teintes = ['#f4efe2', '#b4cad6', '#ecca8c', '#b7c995', '#e0a68c', '#c3b2c9'].map(c => new THREE.Color(c)); modeles.conteneur.teintes = ['#a8492f', '#3f6a8c', '#5d7a4a', '#c0761f', '#d8b43a', '#7a4f74'].map(c => new THREE.Color(c));
modeles.garee.teintes = ['#b04a3a', '#4f7f9c', '#d8d2c4', '#5f7a55', '#c9a24f', '#55535c'].map(c => new THREE.Color(c));
for (const m of [modeles.pavillon, modeles.conteneur, modeles.gradin, modeles.rocher, modeles.immeuble, modeles.tour, modeles.boutique, modeles.hangar, modeles.tremplin, modeles.envol, modeles.bocage, modeles.falaise, modeles.palissade, modeles.digue, modeles.nid, modeles.barrage]) m.simple.castShadow = true;
const TEMPS = new THREE.Color('#fff'), SOIN = new THREE.Color(0.22, 1, 1.1); modeles.sablier.teintes = [TEMPS]; // l'or du sablier passe au vert en Survie, où il répare
modeles.sablier.pres.castShadow = modeles.caisson.pres.castShadow = false;

// ---------- Ce qui traîne par terre : pierres, touffes, crânes. Tiré une fois par circuit, montré seulement près de la caméra, sans choc ----------
const PAS = 6, COTE = Math.floor(2 * DEMI / PAS), traine = Object.entries(TRAINE).map(([nom, f]) => { const t = troupeau(f(), 420, sec({ translucide: nom === 'touffe' ? 0.8 : 0 })); t.castShadow = false; return t; }); let semis = [];
let vuX = 1e9, vuZ = 1e9;
function semer() {
  semis = []; vuX = 1e9;
  const a = k => { const s = Math.sin(k * 91.7 + carte.graine) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < COTE; i++) for (let j = 0; j < COTE; j++) {
    const k = i * COTE + j, x = (i + a(k)) * PAS - DEMI, z = (j + a(k + 0.3)) * PAS - DEMI, t = a(k + 0.6), ou = a(k + 0.9) < 0.75 ? nature(x, z) : 'route';
    semis.push(ou === 'route' || ou === 'piste' || ou === 'eau' ? null : { x, z, y: hauteur(x, z), sorte: t > 0.985 ? 2 : ou === 'sable' ? (t < 0.3 ? 0 : 1) : t < 0.55 ? 0 : 1, cap: t * 40, k: 0.55 + 0.9 * a(k + 0.1) });
  }
}
function trainer() {
  if (Math.hypot(lieux.x - vuX, lieux.z - vuZ) < 4) return;
  vuX = lieux.x; vuZ = lieux.z; for (const t of traine) t.count = 0;
  const ci = Math.floor((vuX + DEMI) / PAS), cj = Math.floor((vuZ + DEMI) / PAS), L = R.qualite ? 9 : 5;
  for (let i = Math.max(0, ci - L); i <= Math.min(COTE - 1, ci + L); i++) for (let j = Math.max(0, cj - L); j <= Math.min(COTE - 1, cj + L); j++) {
    const q = semis[i * COTE + j], d = q && Math.hypot(q.x - vuX, q.z - vuZ); if (!q || d > L * PAS) continue;
    const t = traine[q.sorte]; if (t.count < 420) t.setMatrixAt(t.count++, pose.compose(pied.set(q.x, q.y, q.z), giration.setFromAxisAngle(moule.up, q.cap), grandeur.setScalar(q.k * Math.min(1, (L * PAS - d) / 12)))); // ils poussent au loin, sans apparaître d'un coup
  }
  for (const t of traine) { t.instanceMatrix.needsUpdate = true; if (!t.instanceColor) { const c = new THREE.Color(); for (let i = 0; i < 420; i++) t.setColorAt(i, c); } }
  for (const [t, k] of [[traine[0], 0], [traine[1], 2]]) { const c = teinte(carte.sol[k]); for (let i = 0; i < 420; i++) t.setColorAt(i, c); t.instanceColor.needsUpdate = true; } // de la couleur du pays
}

function montrer(o) {
  const l = modeles[o.nom].rangs;
  if (o.casse) return l[o.rang] = null;
  if (o.corps) { pied.set(0, -o.type.milieu, 0).applyQuaternion(o.corps.quaternion).add(o.corps.position); giration.copy(o.corps.quaternion); }
  else { pied.set(o.x, o.y, o.z); giration.setFromAxisAngle(moule.up, monde.time * 2 + o.x); }
  (l[o.rang] ??= new THREE.Matrix4()).compose(pied, giration, grandeur.setScalar(1));
}
function garnir(compte) { for (const nom in modeles) modeles[nom].rangs.length = (compte[nom] ?? -1) + 1; }

const porte = new THREE.Vector3(); // le prochain check-point, pour la flèche du tableau de bord
function viserPorte() { const g = portes[partie.prochaine]; porte.set(g.x, hauteur(g.x, g.z), g.z); }

// ---------- L'éditeur : l'objet flotte devant la voiture ----------
const fantome = new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }));
fantome.visible = false; scene.add(fantome);
function formerFantome(nom) { const t = TYPES[nom]; fantome.geometry = t.fantome ? modele(t.fantome) : modeles[nom].pres.geometry; }
function placerFantome(a) { fantome.visible = !!a; if (a) { fantome.position.set(a.x, a.y, a.z); fantome.quaternion.copy(a.q); } }

// ---------- Caméra ----------
document.body.prepend(rendu.domElement);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 700);
const regard = new THREE.Vector3(1, 0, 0), voulu = new THREE.Vector3(), cible3 = new THREE.Vector3();
let camY = 3, champ = 60, horloge = 0, orbite = 0.7;
const ecartAngle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const regarder = cap => regard.set(Math.cos(cap), 0, -Math.sin(cap));
function degager(p) { // un mur entre la voiture et la caméra : on se rapproche
  for (let f = 0.2; f <= 1; f += 0.1) {
    coin.lerpVectors(p, camera.position, f);
    if (gene(coin.x, coin.y, coin.z, 0.4)) { camera.position.lerpVectors(p, camera.position, Math.max(0.25, f - 0.12)); camera.position.y += 0.6; break; }
  }
}
function cadrer(dt) {
  const p = moi.auto.position, v = moi.corps.velocity, avant = moi.avant, part = borne(v.length() / (R.vitesseMax / 3.6), 0, 1.2);
  if (partie.film) { // le ralenti final : de côté, au ras du sol, en tournant lentement
    const { centre: c, angle: a } = partie.film; horloge += dt;
    camera.position.set(c.x + Math.cos(a) * 8.5, 0, c.z + Math.sin(a) * 8.5); camera.position.y = Math.max(c.y + 1.7, hauteur(camera.position.x, camera.position.z) + 0.9);
    degager(c); camera.lookAt(cible3.set(c.x, c.y + 0.4, c.z)); camera.fov = camera.aspect < 1 ? 74 : 52; camera.updateProjectionMatrix(); return;
  }
  if (partie.garage) { // on tourne autour de la voiture, au-dessus du panneau
    const face = { parechocs: 0.45, moteur: 0.75, blindage: 1.25, special: 2.4 }[partie.vue]; // à l'atelier, elle présente la pièce que l'on regarde
    horloge += dt; orbite += face === undefined ? dt * 0.5 : ecartAngle(Math.atan2(avant.z, avant.x) + face + 0.3 * Math.sin(horloge * 0.8), orbite) * Math.min(1, dt * 4);
    const a = orbite, k = Math.max(1, moi.profil.caisse[0] / 4.2), loin = 7.6 * k * k * (partie.essai ? 1.5 : face === undefined ? 1 : 0.85);
    camera.position.set(p.x + Math.cos(a) * loin, 0, p.z + Math.sin(a) * loin);
    camera.position.y = Math.max(p.y + (partie.essai ? 4.5 : 1.9) * k, hauteur(camera.position.x, camera.position.z) + 0.8);
    const debout = camera.aspect < 1;
    camera.lookAt(cible3.set(p.x, p.y - (debout ? loin * (partie.vue ? 0.38 : 0.24) : 0), p.z)); camera.fov = debout ? 66 : 50;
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
  degager(p);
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
  lieux.copy(camera.position); camera.updateMatrixWorld(); champVu.setFromProjectionMatrix(vue.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); // ce que la caméra voyait à l'image d'avant : les marges suffisent
  modeles.sablier.teintes[0] = partie.survie ? SOIN : TEMPS;
  for (const nom in modeles) modeles[nom].trier(); trainer();
  heure += dt; marteler(dt); gresiller(dt); for (const v of voitures) actionner(v, dt); rouler(dt); onduler(heure, moi);
  dessinerZombies(dt); dessinerColosses(); dessinerBoss(dt, camera, { modele, troupeau, sec }); dessinerDedans(dt, camera, { modele, troupeau, sec }); dessinerMorceaux(); viserPorte(); cadrer(reel); eclairer(regard, reel, rhabiller); animerParticules(dt, camera);
}
const rendre = () => composer(camera);

brancher({ jeter, onde, regarder, vetir, bosseler, calciner, refaire, arracher, couper, paysage, montrer, garnir });
export { scene, rendu, regard, regarder, porte, eclats, debosseler, calciner, refaire, couper, formerFantome, placerFantome, dimensionner, dessiner, rendre };
