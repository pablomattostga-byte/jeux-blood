// Ce qui se passe au milieu de la carte, à l'image : le convoi, ses motos, les obus, la caisse larguée. Lit les règles (blood/interieur.blood), ne décide de rien.
import * as THREE from 'three';
import { convoi, troupe, sol } from './regles.js';
import { camion, roueCamion, moto } from './engins.js';
import { tole, viserSol } from './megaboss.js';
import { scene, etage } from './image.js';

const haut = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), pose = new THREE.Matrix4(), AXE = new THREE.Vector3(0, 0, 1), LONG = new THREE.Vector3(1, 0, 0);
const ESSIEUX = [-4.6, -3.1, 1.6, 5.2], LOIN = 380, ROSE = '#ff4fd8';
let la = null, reflets = null, roule = 0, avant = null;

function preparer(modele, troupeau) {
  const corps = new THREE.Mesh(modele(camion().flat(9).filter(Boolean), true)); corps.castShadow = corps.receiveShadow = true; scene.add(corps);
  const roues = troupeau(roueCamion().flat(9), ESSIEUX.length * 2), motos = troupeau(moto().flat(9), 2); motos.castShadow = true;
  const disque = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), rouge = (couleur, opacity = 0.5) => { const m = new THREE.Mesh(disque, new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity, depthWrite: false })); m.visible = false; m.renderOrder = 1; scene.add(m); return m; };
  const forme = new THREE.ConeGeometry(0.45, 2.6, 12).rotateX(Math.PI), fer = new THREE.MeshBasicMaterial({ color: '#ff8a3c' });
  const obus = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(forme, fer); m.visible = false; scene.add(m); return { m, c: rouge('#ff2a12') }; });
  const caisse = new THREE.Group(), boite = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshLambertMaterial({ color: '#b02a8c', emissive: '#4a0f3a' })), toile = new THREE.Group();
  boite.position.y = 1.1; boite.castShadow = true;
  for (const [x, z, l, e] of [[1.02, 0, 0.12, 2.1], [-1.02, 0, 0.12, 2.1], [0, 1.02, 2.1, 0.12], [0, -1.02, 2.1, 0.12]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(l, 0.3, e), new THREE.MeshBasicMaterial({ color: '#ffd23e' })); b.position.set(x, 1.1, z); caisse.add(b); }
  const voile = new THREE.Mesh(new THREE.SphereGeometry(3.6, 18, 6, 0, 7, 0, 1.25), new THREE.MeshLambertMaterial({ color: ROSE, side: THREE.DoubleSide })); voile.position.y = 5.2; toile.add(voile); // le parachute, et ses suspentes
  toile.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 8 }, (_, i) => [new THREE.Vector3(0, 2.1, 0), new THREE.Vector3(Math.cos(i * 0.785) * 3.4, 6.3, Math.sin(i * 0.785) * 3.4)]).flat()), new THREE.LineBasicMaterial({ color: '#f2ece0' })));
  caisse.add(boite, toile); caisse.visible = false; scene.add(caisse);
  const anneaux = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, opacity: 0.7, depthWrite: false })); m.visible = false; scene.add(m); return m; }); // sous un rival seulement
  la = { corps, roues, motos, obus, caisse, toile, halo: rouge(ROSE, 0.3), escorte: anneaux[0], aimant: anneaux[1] };
}

export function dessinerDedans(dt, camera, { modele, troupeau }) {
  if (!la) { if (!convoi.roule && !convoi.largue && !convoi.escorte && !convoi.obus.some(o => o.t > 0)) return; preparer(modele, troupeau); }
  if (reflets !== `${etage.reflets}`) { reflets = `${etage.reflets}`; la.corps.material = tole(); la.corps.material.froisse.value = 0; }
  const pres = (x, z, d = LOIN) => Math.hypot(camera.position.x - x, camera.position.z - z) < d, { lieu, tourne } = convoi;
  // le camion et ses roues
  const vu = convoi.roule && pres(lieu.x, lieu.z); la.corps.visible = vu; la.roues.count = 0;
  if (vu) {
    la.corps.position.copy(lieu); la.corps.quaternion.copy(tourne); la.corps.material.froisse.value = 0.4 * (1 - convoi.vie);
    if (avant) roule -= Math.min(1, Math.hypot(lieu.x - avant.x, lieu.z - avant.z)) / 0.66;
    avant ??= new THREE.Vector3(); avant.copy(lieu); t.setFromAxisAngle(AXE, roule);
    for (const x of ESSIEUX) for (const z of [-1.25, 1.25]) la.roues.setMatrixAt(la.roues.count++, pose.compose(p.set(x, 0.66, z).applyQuaternion(tourne).add(lieu), q.copy(tourne).multiply(t), un));
    la.roues.instanceMatrix.needsUpdate = true;
  }
  // les motos, placées par rapport à la voiture qu'elles escortent : aucune saccade entre deux pas
  const maitre = convoi.escorte; la.motos.count = 0; la.escorte.visible = !!maitre && maitre !== troupe[0];
  if (maitre) {
    const vrai = maitre.corps.p, ici = maitre.lieu;
    for (const m of convoi.motos) la.motos.setMatrixAt(la.motos.count++, pose.compose(p.set(m.x - vrai.x + ici.x, m.y, m.z - vrai.z + ici.z), q.setFromAxisAngle(haut, m.cap).multiply(t.setFromAxisAngle(LONG, -m.penche)), un));
    la.motos.instanceMatrix.needsUpdate = true;
  }
  const cerner = (anneau, v, r) => { anneau.position.set(v.lieu.x, sol(v.lieu.x, v.lieu.z, v.lieu.y) + 0.2, v.lieu.z); anneau.scale.setScalar(r); };
  if (maitre) cerner(la.escorte, maitre, 4.2);
  const tient = convoi.aimant; la.aimant.visible = !!tient && tient !== troupe[0]; if (tient) cerner(la.aimant, tient, 5.6);
  // les obus : un cercle qui se remplit, puis l'obus
  la.obus.forEach(({ m, c }, i) => {
    const o = convoi.obus[i], va = o.t > 0; c.visible = va; m.visible = va && o.t < 1.2; if (!va) return;
    viserSol(c, o.but.x, o.but.z, 8, 1 - o.t / o.vol); m.position.set(o.but.x, o.but.y + 1 + o.t * 70, o.but.z);
  });
  // la caisse : sous son parachute, puis posée dans sa fumée
  const tombe = convoi.caisse === 1; la.caisse.visible = la.halo.visible = convoi.largue && pres(convoi.cx, convoi.cz, 600);
  if (la.caisse.visible) {
    la.caisse.position.set(convoi.cx, convoi.cy, convoi.cz); la.caisse.rotation.y += dt * 0.8; la.toile.visible = tombe;
    la.halo.position.set(convoi.cx, sol(convoi.cx, convoi.cz) + 0.2, convoi.cz); la.halo.scale.setScalar(4.2);
  }
}
