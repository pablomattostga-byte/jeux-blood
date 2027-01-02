// Le méga-boss et son champ de blé, qui est là même sans lui, à l'image. Lit les règles (blood/megaboss.blood), ne décide de rien.
import * as THREE from 'three';
import { boss, ble, carte, hauteur, sol, R } from './regles.js';
import { ENGINS, bloc, epis, chaume } from './engins.js';
import { scene, etage } from './image.js';
import { grener } from './matieres.js';

const haut = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v = new THREE.Vector3(), k3 = new THREE.Vector3(), pose = new THREE.Matrix4();
const engins = new Map(); let engin = null, reflets = null; // par sorte : gardé une fois construit
const FROID = new THREE.Color('#1c100c'), CHAUD = new THREE.Color(3.2, 0.75, 0.12), ETEINT = new THREE.Color('#8a8270'), ALLUME = new THREE.Color(3.4, 3, 2.1);
const POIDS = [-4, 0, 4]; // les contrepoids de l'excavatrice, dans l'ordre où ils sont comptés

export const tole = () => Object.assign(grener(etage.reflets ? new THREE.MeshStandardMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }), { echelle: 0.16, force: 0.9, bosse: 0.012, tole: true }), { side: THREE.DoubleSide });
function construire(genre, modele) {
  const e = ENGINS[genre](), tout = new THREE.Group(), tourelle = new THREE.Group(), toles = []; tout.add(tourelle);
  const ajouter = (pieces, dans = tout, ou = [0, 0, 0]) => { const m = new THREE.Mesh(modele(pieces.flat(9), true), undefined); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.set(...ou); dans.add(m); toles.push(m); return m; };
  for (const { pieces } of e.fixes) ajouter(pieces);
  for (const { pieces } of e.tourelle ?? []) ajouter(pieces, tourelle);
  const o = { genre, tout, tourelle, toles, mobiles: e.mobiles.map(m => ({ ...m, forme: ajouter(m.pieces, m.tourelle ? tourelle : tout, m.ou) })) };
  if (e.poids) o.poids = POIDS.map(z => ajouter(e.poids, tourelle, [-16, 5.9, z]));
  if (e.braise) { o.braise = new THREE.Mesh(modele(e.braise.flat(9)), new THREE.MeshBasicMaterial()); tout.add(o.braise); }
  if (e.feux) { o.feux = new THREE.Mesh(modele(e.feux.flat(9)), new THREE.MeshBasicMaterial()); tout.add(o.feux); }
  if (e.benne) { o.benne = new THREE.Group(); o.benne.position.set(-5.5, 4.6, 0); ajouter(e.benne, o.benne); tout.add(o.benne); }
  if (e.godet) {
    o.godet = ajouter(e.godet); o.leviers = [1.55, -1.55].map(z => ajouter(e.levier, tout, [0, 0, z])); o.verins = [1.9, -1.9].map(z => ajouter(e.verin, tout, [0, 0, z]));
    o.pelle = new THREE.Group(); o.pelle.position.set(-6.9, 3.4, 0); ajouter(e.pelle, o.pelle); tout.add(o.pelle);
  }
  scene.add(tout); return o;
}
function tendre(m, de, a, long = 1) { // une pièce couchée le long de x, tendue d'un point à l'autre
  const dx = a[0] - de[0], dy = a[1] - de[1]; m.position.x = de[0]; m.position.y = de[1]; m.rotation.z = Math.atan2(dy, dx); m.scale.x = Math.hypot(dx, dy) / long;
}

// ---------- Ce qu'il jette : des rochers, et l'ombre rouge de ce qui va tomber ----------
const rocs = [], cibles = []; let cible = null, rocher = null, botte = null;
function preparerRocs() {
  const forme = new THREE.DodecahedronGeometry(1.7, 1), p = forme.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.3 * Math.abs(Math.sin(Math.round(p.getX(i) * 7) * 3.1 + Math.round(p.getY(i) * 7) * 5.7 + Math.round(p.getZ(i) * 7) * 1.3)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  forme.computeVertexNormals();
  const pierre = grener(new THREE.MeshLambertMaterial({ color: '#a08c72' }), { echelle: 0.5, force: 0.8 }), disque = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), rouge = () => new THREE.Mesh(disque, new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, depthWrite: false }));
  rocher = { forme, matiere: pierre };
  botte = { forme: new THREE.CylinderGeometry(1.25, 1.25, 2, 14).rotateX(Math.PI / 2), matiere: grener(new THREE.MeshLambertMaterial({ color: '#d9b860' }), { echelle: 0.4, force: 0.9 }) };
  for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(forme, pierre), c = rouge(); r.castShadow = true; r.visible = c.visible = false; scene.add(r, c); rocs.push(r); cibles.push(c); }
  cible = rouge(); cible.visible = false; scene.add(cible);
}
export function viserSol(c, x, z, rayon, part) { c.position.set(x, sol(x, z) + 0.25, z); c.scale.setScalar(rayon * (0.3 + 0.7 * part)); c.material.opacity = 0.18 + 0.4 * part; }

// ---------- Le blé ----------
const COTE = 100, PAS = 3, MILIEU = 49.5, PRES = 27, LOIN = 150; let champ = null, su = '', vuX = 0, vuZ = 0, vuCap = 0;
function preparerChamp(troupeau, sec) {
  const paille = o => Object.assign(sec({ echelle: 0.6, force: 0.5, ...o }), { side: THREE.DoubleSide });
  champ = { bloc: troupeau(bloc(), 6400, paille()), epis: troupeau(epis(), 420, paille({ translucide: 0.9 })), chaume: troupeau(chaume(), 900, paille()) };
  for (const n in champ) champ[n].castShadow = false;
}
function pousser(camera) { // seulement devant la caméra, et seulement quand quelque chose a changé
  const { x, z } = camera.position, d = camera.getWorldDirection(v), cap = Math.atan2(d.z, d.x), cle = `${carte.nom} ${boss.coupe}`;
  if (cle === su && Math.hypot(x - vuX, z - vuZ) < 1.5 && Math.abs(Math.sin(cap - vuCap)) < 0.06) return;
  su = cle; vuX = x; vuZ = z; vuCap = cap;
  const l = Math.hypot(d.x, d.z) || 1, dx = d.x / l, dz = d.z / l, n = { bloc: 0, epis: 0, chaume: 0 }, mettre = (nom, px, pz, i, h) => { if (n[nom] < champ[nom].instanceMatrix.count) champ[nom].setMatrixAt(n[nom]++, pose.compose(v.set(px, y, pz), q.setFromAxisAngle(haut, Math.PI / 2 * (i * 7 % 4)), k3.set(1, h, 1))); };
  const pres = R.qualite ? PRES : PRES * 0.6, { lieu } = carte, y = hauteur(lieu.x, lieu.z); // le champ est tout plat
  for (let i = 0; i < COTE * COTE; i++) {
    const etat = ble[i]; if (!etat) continue;
    const px = lieu.x + ((i / COTE | 0) - MILIEU) * PAS, pz = lieu.z + (i % COTE - MILIEU) * PAS, ex = px - x, ez = pz - z, loin = Math.hypot(ex, ez), face = ex * dx + ez * dz;
    if (face < loin * 0.35 && loin > 9) continue;
    if (loin > LOIN) continue;
    const h = (0.88 + 0.24 * Math.abs(Math.sin(i * 12.9898))) * Math.min(1, (LOIN - loin) / 25); // il monte en douceur de loin
    if (etat === 2) { if (loin < 60) mettre('chaume', px, pz, i, Math.min(1, (60 - loin) / 10)); continue; }
    mettre('bloc', px, pz, i, h); if (loin < pres) mettre('epis', px, pz, i, h * Math.min(1, 0.55 + (pres - loin) / 14)); // les épis s'enfoncent au loin, sans disparaître d'un coup
  }
  for (const nom in champ) { champ[nom].count = n[nom]; champ[nom].instanceMatrix.needsUpdate = true; }
}

// ---------- À chaque image ----------
export function dessinerBoss(dt, camera, { modele, troupeau, sec }) {
  const genre = boss.genre;
  if (engin && engin.genre !== genre) { engin.tout.visible = false; engin = null; }
  const { lieu } = carte, la = lieu?.boss === 1 && Math.hypot(camera.position.x - lieu.x, camera.position.z - lieu.z) < lieu.r + LOIN;
  if (la && !champ) { preparerChamp(troupeau, sec); su = ''; }
  if (champ) for (const n in champ) champ[n].visible = la;
  if (la) pousser(camera);
  if (!genre) { if (cible) { cible.visible = false; rocs.forEach((r, i) => { r.visible = cibles[i].visible = false; }); } return; }
  if (!engins.has(genre)) engins.set(genre, construire(genre, modele));
  if (!cible) preparerRocs();
  engin = engins.get(genre); const e = engin; e.tout.visible = true;
  const cle = `${etage.reflets}`; if (e.fini !== cle || reflets !== cle) { e.fini = reflets = cle; const t = tole(); for (const m of e.toles) { m.material?.dispose?.(); m.material = t; } e.tole = t; }
  e.tole.color.set('#ffffff').lerp(NOIRCI, boss.etat === 9 ? Math.min(1, boss.t / 3) * 0.82 : 0); e.tole.froisse.value = boss.etat === 9 ? Math.min(1, boss.t / 2) : 0.35 * (1 - boss.vie);
  e.tout.position.set(boss.lieu.x, boss.y, boss.lieu.z); e.tout.quaternion.set(boss.tourne.x, boss.tourne.y, boss.tourne.z, boss.tourne.w);
  const secoue = boss.etat === 9 ? 0 : 0.012 * Math.min(1, boss.elan / 12) + (boss.etat === 1 ? 0.03 : 0); e.tout.position.y += Math.sin(boss.rouleau * 9) * secoue; // le moteur fait vibrer toute la masse
  e.tourelle.quaternion.copy(e.tout.quaternion).invert().multiply(q.set(boss.tourelle.x, boss.tourelle.y, boss.tourelle.z, boss.tourelle.w));
  for (const m of e.mobiles) {
    if (m.nom === 'roue') m.forme.rotation.z -= boss.allure * dt / m.r;
    else m.forme.rotation.z = m.nom === 'godets' ? -boss.rouleau : m.nom === 'vis' ? -boss.rouleau * 2 : -boss.rouleau;
  }
  if (e.braise) e.braise.material.color.copy(FROID).lerp(CHAUD, Math.max(0, boss.chaleur - 0.25) / 0.75 * (0.85 + 0.15 * Math.sin(boss.t * 17)) * (boss.etat === 9 ? 0.5 : 1));
  if (e.benne) { e.benne.rotation.z = 0.85 * boss.outil; e.feux.material.color.copy(ETEINT).lerp(ALLUME, boss.etat === 1 ? (boss.t * 6 % 1 < 0.6 ? 1 : 0.2) : boss.etat === 2 ? 1 : 0.12); }
  if (e.poids) e.poids.forEach((m, i) => { m.visible = i < Math.ceil(boss.vie * 3 - 0.001); m.rotation.x = Math.sin(boss.rouleau + i) * 0.03 - boss.vire * 0.09; m.rotation.z = Math.sin(boss.rouleau * 2 + i * 2) * 0.015; });
  if (e.godet) {
    const o = boss.outil, x = 6.6 - 0.8 * o, y = 1.7 + 6 * o, pied = [0.6, 4.3], bout = [x - 1.3, y + 0.1];
    e.godet.position.set(x, y, 0); e.godet.rotation.z = boss.etat === 5 ? -0.5 * (1 - o) : 0.5 * o;
    for (const m of e.leviers) { m.position.set(...bout, m.position.z); tendre(m, bout, pied, 3.9); m.rotation.z += Math.PI; }
    for (const m of e.verins) tendre(m, [2.6, 2], [(pied[0] + bout[0] * 2) / 3, (pied[1] + bout[1] * 2) / 3]);
    e.pelle.rotation.z = 0.35 - 0.9 * boss.bras; e.pelle.rotation.y = Math.sin(boss.bras * 3) * 0.3;
  }
  boss.rocs.forEach((r, i) => {
    const la = r.t > 0; rocs[i].visible = cibles[i].visible = la; if (!la) return;
    const quoi = genre === 1 ? botte : rocher; rocs[i].geometry = quoi.forme; rocs[i].material = quoi.matiere; // la Moissonneuse crache ses bottes de paille
    rocs[i].position.set(r.p.x, r.p.y, r.p.z); rocs[i].rotation.set(r.t * 3, r.t * 2 + i, 0); viserSol(cibles[i], r.but.x, r.but.z, 5, 1 - r.t / r.vol);
  });
  cible.visible = genre === 3 && (boss.etat === 4 || boss.etat === 5);
  if (cible.visible) { v.set(7.5, 0, 0).applyQuaternion(e.tout.quaternion); viserSol(cible, boss.lieu.x + v.x, boss.lieu.z + v.z, 7.5, boss.outil); }
}
const NOIRCI = new THREE.Color('#2a2523');
