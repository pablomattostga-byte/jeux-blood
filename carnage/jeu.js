import * as THREE from 'three';
import * as C from 'cannon-es';
import { REGLAGES } from './reglages.js';

const $ = id => document.getElementById(id);
const borne = (x, a, b) => Math.min(b, Math.max(a, x));
const vers = (vitesse, dt) => 1 - Math.exp(-vitesse * dt); // rapprochement indépendant de la cadence

// ---------- Réglages : R contient les valeurs en cours ----------
const lignes = Object.values(REGLAGES).flatMap(g => Object.entries(g));
const origine = Object.fromEntries(lignes.map(([nom, l]) => [nom, l[0]]));
const base = JSON.stringify(origine);
const R = { ...origine };
try { // les essais du joueur survivent, sauf si reglages.js a changé
  const garde = JSON.parse(localStorage.getItem('carnage'));
  if (garde?.base === base) Object.assign(R, garde.valeurs);
} catch {}

// ---------- Monde ----------
const PAS = 1 / 120, CASE = 4, N = 120, DEMI = CASE * N / 2, MASSE = 1000;
const monde = new C.World();
monde.defaultContactMaterial.friction = 0.4;
monde.frictionGravity = new C.Vec3();
monde.defaultContactMaterial.restitution = 0.15;

function hauteur(x, z) {
  const colline = 17 * Math.exp(-((x - 120) ** 2 + (z + 75) ** 2) / 1100);
  const bord = Math.max(0, Math.abs(x) - 185) ** 2 + Math.max(0, Math.abs(z) - 185) ** 2;
  return colline + bord / 60; // les bords remontent et ramènent la voiture
}

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9b48f');
scene.fog = new THREE.Fog('#d9b48f', 90, 330);
scene.add(new THREE.HemisphereLight('#fff3e0', '#6b6460', 1.7));
const soleil = new THREE.DirectionalLight('#fff', 2.2);
soleil.castShadow = true;
soleil.shadow.mapSize.set(1024, 1024);
Object.assign(soleil.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 90 });
scene.add(soleil, soleil.target);

{ // le sol : mêmes triangles pour l'image et pour la physique
  const h = [], points = [], uv = [], faces = [];
  for (let i = 0; i <= N; i++) {
    h.push([]);
    for (let j = 0; j <= N; j++) {
      const x = i * CASE - DEMI, z = DEMI - j * CASE, y = hauteur(x, z), a = i * (N + 1) + j;
      h[i].push(y); points.push(x, y, z); uv.push(x / 16, z / 16);
      if (i < N && j < N) faces.push(a, a + N + 1, a + 1, a + N + 2, a + 1, a + N + 1);
    }
  }
  const corps = new C.Body({ mass: 0, shape: new C.Heightfield(h, { elementSize: CASE }) });
  corps.position.set(-DEMI, 0, DEMI);
  corps.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  monde.addBody(corps);

  const toile = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const d = toile.getContext('2d');
  d.fillStyle = '#8b8783'; d.fillRect(0, 0, 256, 256);
  d.fillStyle = '#7b7773'; d.fillRect(0, 0, 128, 128); d.fillRect(128, 128, 128, 128);
  d.strokeStyle = '#a5a09b'; d.lineWidth = 4; d.strokeRect(0, 0, 256, 256);
  const map = new THREE.CanvasTexture(toile);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(faces); geo.computeVertexNormals();
  const sol = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map }));
  sol.receiveShadow = true; scene.add(sol);
}

function cube(parent, [l, h, p], couleur, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), new THREE.MeshLambertMaterial({ color: couleur }));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m);
  return m;
}

{ // le tremplin : des blocs enterrés, de plus en plus penchés, pour que la voiture monte sans buter
  const L = 2, H = 6, P = 10;
  for (let k = 0, x = 65, y = 0; k < 7; k++) {
    const a = (k + 0.5) * 0.043, c = Math.cos(a), s = Math.sin(a);
    const corps = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(L / 2, H / 2, P / 2)) });
    corps.position.set(x + c * L / 2 + s * H / 2, y + s * L / 2 - c * H / 2, 0);
    corps.quaternion.setFromEuler(0, 0, a);
    corps.aabbNeedsUpdate = true; // sinon les roues ne voient pas le bloc
    monde.addBody(corps);
    const m = cube(scene, [L, H, P], k % 2 ? '#d6d1ca' : '#bdb8b1');
    m.position.copy(corps.position); m.quaternion.copy(corps.quaternion);
    x += c * L; y += s * L;
  }
}

// ---------- Voiture : l'avant est +x, la droite +z ----------
const RAYON = 0.42, REPOS = 0.47;
const corps = new C.Body({ mass: MASSE, angularDamping: 0.25, linearDamping: 0.01 });
corps.addShape(new C.Box(new C.Vec3(2, 0.32, 0.9)), new C.Vec3(0, 0.12, 0));
corps.addShape(new C.Box(new C.Vec3(0.95, 0.28, 0.72)), new C.Vec3(-0.25, 0.7, 0));
const vehicule = new C.RaycastVehicle({ chassisBody: corps });
const auto = new THREE.Group();
scene.add(auto);
cube(auto, [4, 0.64, 1.8], '#e0451f', 0, 0.12);
cube(auto, [1.9, 0.56, 1.44], '#2b2827', -0.25, 0.7);
const roues = [[1.32, -0.88], [1.32, 0.88], [-1.32, -0.88], [-1.32, 0.88]].map(([x, z]) => {
  vehicule.addWheel({
    radius: RAYON, suspensionRestLength: REPOS, maxSuspensionTravel: 0.4,
    chassisConnectionPointLocal: new C.Vec3(x, 0.07, z),
    directionLocal: new C.Vec3(0, -1, 0), axleLocal: new C.Vec3(0, 0, 1),
  });
  const pivot = new THREE.Group(), axe = new THREE.Group();
  const geo = new THREE.CylinderGeometry(RAYON, RAYON, 0.34, 14).rotateX(Math.PI / 2);
  const pneu = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#1d1b1a' }));
  pneu.castShadow = true; axe.add(pneu);
  cube(axe, [0.5, 0.14, 0.36], '#b9b4ae'); // on voit la roue tourner
  pivot.position.set(x, 0, z); pivot.add(axe); auto.add(pivot);
  return { pivot, axe };
});
vehicule.addToWorld(monde);

const AVANT = new C.Vec3(1, 0, 0), HAUT = new C.Vec3(0, 1, 0), DROITE = new C.Vec3(0, 0, 1);
const avant = new C.Vec3(), haut = new C.Vec3(), droite = new C.Vec3(), avantDV = new C.Vec3();
const cmd = { volant: 0, gaz: 0, frein: 0, main: 0 };
let volant = 0, auSol = 0, tempsAir = 0, tempsDos = 0, glisse = 0, allure = 0;

function remettre(depart) {
  corps.vectorToWorldFrame(AVANT, avant);
  if (depart) corps.position.set(0, 0, 0);
  const p = corps.position;
  corps.quaternion.setFromEuler(0, depart ? 0 : Math.atan2(-avant.z, avant.x), 0);
  p.y = Math.max(depart ? 0 : p.y, hauteur(p.x, p.z)) + 1.3;
  corps.velocity.setZero(); corps.angularVelocity.setZero();
  avantDV.setZero(); tempsAir = tempsDos = 0;
}

function piloter(dt) { // avant chaque pas de physique
  corps.vectorToWorldFrame(AVANT, avant);
  corps.vectorToWorldFrame(HAUT, haut);
  allure = corps.velocity.dot(avant);
  const vmax = R.vitesseMax / 3.6, part = borne(Math.abs(allure) / vmax, 0, 1);
  volant += (cmd.volant - volant) * vers(R.vivacite, dt);
  const angle = -volant * THREE.MathUtils.degToRad(R.braquage + (R.braquageVite - R.braquage) * Math.sqrt(part));

  let pousse = 0, frein = 1.5; // sans gaz, le moteur retient un peu
  if (cmd.frein) { if (allure > 1) frein = R.freinage; else { frein = 0; pousse = -R.acceleration * 0.6 * (1 - borne(-allure / 12, 0, 1)); } }
  else if (cmd.gaz) { frein = 0; pousse = R.acceleration * (1 - part * part); if (allure < -1) frein = R.freinage; }

  vehicule.wheelInfos.forEach((r, i) => {
    const arriere = i > 1;
    r.steering = arriere ? 0 : angle;
    r.engineForce = pousse * MASSE / 4;
    r.brake = frein * MASSE * dt / 4;
    r.frictionSlip = R.adherence * (arriere ? R.arriere * (cmd.main ? R.derapage : 1) : 1);
    r.rollInfluence = R.roulis;
    r.suspensionStiffness = R.raideur;
    r.dampingCompression = R.amorti * Math.sqrt(R.raideur);
    r.dampingRelaxation = r.dampingCompression * 1.2;
  });
  if (cmd.main && !cmd.gaz) for (const i of [2, 3]) vehicule.wheelInfos[i].brake = R.freinage * MASSE * dt / 4;

  if (auSol > 2 && allure > 5) { // le dérapage s'ouvre jusqu'à l'angle voulu, sans tête-à-queue
    corps.vectorToWorldFrame(DROITE, droite);
    const a = Math.atan2(corps.velocity.dot(droite), allure), trop = Math.abs(a) - THREE.MathUtils.degToRad(R.angleDerapage);
    if (trop > 0) corps.angularVelocity.y -= (Math.sign(a) * trop * 40 + corps.angularVelocity.y * 6) * dt;
  }
  if (auSol && cmd.main && cmd.gaz && glisse > 2) { // déraper ne doit pas tuer la vitesse
    const v = corps.velocity, k = R.elan * dt * (1 - part) / (Math.hypot(v.x, v.z) + 1);
    v.x += v.x * k; v.z += v.z * k;
  }
  if (!auSol && haut.y > 0.2) { // en l'air
    const w = corps.angularVelocity, k = R.stabiliteAir * dt;
    w.x += -haut.z * k - w.x * k * 0.5; // axe = haut × verticale
    w.z += haut.x * k - w.z * k * 0.5;
    w.y -= volant * R.controleAir * dt;
  }
}

function constater() { // après chaque pas : chocs et réceptions
  const v = corps.velocity, contacts = vehicule.wheelInfos.filter(r => r.raycastResult.body);
  // un choc de carrosserie change la vitesse d'un seul coup ; les suspensions, non
  const dv = Math.hypot(v.x - avantDV.x, v.y - avantDV.y + R.gravite * PAS, v.z - avantDV.z);
  if (dv > 1.3) choc(dv * 1.6);
  if (contacts.length && tempsAir > 0.25) choc(Math.abs(avantDV.dot(contacts[0].raycastResult.hitNormalWorld)) * 0.8);
  avantDV.copy(v);
  auSol = contacts.length;
  tempsAir = auSol ? 0 : tempsAir + PAS;
  tempsDos = haut.y < 0.3 && v.length() < 2 ? tempsDos + PAS : 0;
  if (tempsDos > 1.5) remettre();
  const p = corps.position;
  for (const axe of ['x', 'z']) if (Math.abs(p[axe]) > DEMI - 12 && p[axe] * v[axe] > 0) v[axe] *= -0.3; // mur invisible
  if (p.y < -10 || Math.max(Math.abs(p.x), Math.abs(p.z)) > DEMI - 3) remettre(true);
}
monde.addEventListener('preStep', () => piloter(PAS));
monde.addEventListener('postStep', constater);

// ---------- Chocs : secousse et bruit ----------
let secousse = 0, dernierChoc = 0, chocs = 0;
function choc(force) { // force en m/s environ : 2 = frôlement, 15 = énorme
  if (force < 1.5) return;
  secousse = Math.min(1, Math.max(secousse, 0.2 + force / 14));
  chocs++;
  if (monde.time - dernierChoc < 0.09) return;
  dernierChoc = monde.time;
  bruitDeChoc(borne(force / 12, 0.1, 1));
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
function bruitDeChoc(f) {
  if (!son || !R.sonChocs) return;
  const { ctx } = son, t = ctx.currentTime, fin = t + 0.15 + f * 0.45;
  const tole = son.gain(0, son.sortie), src = ctx.createBufferSource();
  tole.gain.setValueAtTime(f * R.sonChocs, t); tole.gain.exponentialRampToValueAtTime(0.001, fin);
  src.buffer = son.bruit; src.connect(son.filtre('lowpass', 500 + f * 3500, tole));
  src.start(t, Math.random() * 0.4); src.stop(fin);
  const coup = son.gain(0, son.sortie), o = ctx.createOscillator();
  coup.gain.setValueAtTime(f * 1.4 * R.sonChocs, t); coup.gain.exponentialRampToValueAtTime(0.001, fin);
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(35, fin);
  o.connect(coup); o.start(t); o.stop(fin);
}
function sonContinu() {
  if (!son) return;
  const t = son.ctx.currentTime, rapport = Math.abs(allure) / (R.vitesseMax / 3.6) * 5;
  const regime = auSol ? 0.25 + 0.75 * (rapport < 1 ? rapport : 0.45 + 0.55 * (rapport % 1)) : 0.6 + 0.4 * cmd.gaz;
  for (const [o, m] of son.oscs) o.frequency.setTargetAtTime((40 + regime * 120) * m, t, 0.05);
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
const regard = new THREE.Vector3(1, 0, 0), voulu = new THREE.Vector3(), cible = new THREE.Vector3();
let camY = 3, champ = 60, horloge = 0;

function cadrer(dt) {
  const p = auto.position, v = corps.velocity, part = borne(v.length() / (R.vitesseMax / 3.6), 0, 1.2);
  // on regarde surtout là où la voiture va : le dérapage se voit de profil
  voulu.set(avant.x, 0, avant.z);
  if (allure > 3) voulu.normalize().multiplyScalar(0.45).add(cible.set(v.x, 0, v.z).normalize());
  if (voulu.lengthSq() > 0.01) regard.lerp(voulu.normalize(), vers(R.suivi, dt));
  if (regard.lengthSq() < 0.01) regard.copy(voulu);
  regard.normalize();
  camY += (p.y - camY) * vers(R.suivi * 2, dt);
  camera.position.copy(p).addScaledVector(regard, -R.distance);
  camera.position.y = Math.max(camY + R.hauteur, hauteur(camera.position.x, camera.position.z) + 1);
  cible.copy(p).addScaledVector(regard, 3); cible.y += 1;
  camera.lookAt(cible);

  horloge += dt; secousse = Math.max(0, secousse - dt * 1.8);
  const s = secousse ** 2 * R.secousse, onde = (a, b) => Math.sin(horloge * a) + Math.sin(horloge * b);
  camera.position.y += onde(71, 47) * 0.22 * s;
  camera.rotateX(onde(67, 43) * 0.025 * s); camera.rotateY(onde(59, 83) * 0.02 * s); camera.rotateZ(onde(53, 37) * 0.04 * s);

  champ += (R.champ + R.champVitesse * part * part - champ) * vers(6, dt);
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
let doigtVolant = null, x0 = 0, volantDoigt = 0;
function lireCommandes() {
  const pads = new Set(doigts.values());
  for (const id of ['gaz', 'frein', 'derapage']) $(id).classList.toggle('actif', pads.has(id));
  const t = (...noms) => noms.some(n => touches.has(n)) ? 1 : 0;
  cmd.volant = borne(volantDoigt + t('ArrowRight', 'KeyD') - t('ArrowLeft', 'KeyA'), -1, 1);
  cmd.gaz = +(pads.has('gaz') || pads.has('derapage') || t('ArrowUp', 'KeyW'));
  cmd.frein = +(pads.has('frein') || t('ArrowDown', 'KeyS'));
  cmd.main = +(pads.has('derapage') || t('Space'));
  $('pouce').style.transform = `translateX(${volantDoigt * 50}px)`;
}
$('direction').addEventListener('pointerdown', e => {
  if (doigtVolant !== null) return;
  doigtVolant = e.pointerId; x0 = e.clientX; e.currentTarget.setPointerCapture(e.pointerId);
});
$('direction').addEventListener('pointermove', e => {
  if (e.pointerId !== doigtVolant) return;
  volantDoigt = borne((e.clientX - x0) / R.courseDoigt, -1, 1); lireCommandes();
});
function pedale(e) { // le pouce peut glisser d'une pédale à l'autre
  if (e.type !== 'pointerdown' && !doigts.has(e.pointerId)) return;
  const id = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pad')?.id;
  doigts.set(e.pointerId, id || doigts.get(e.pointerId)); lireCommandes();
}
$('droite').addEventListener('pointerdown', e => { e.currentTarget.setPointerCapture(e.pointerId); pedale(e); });
$('droite').addEventListener('pointermove', pedale);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
  if (e.pointerId === doigtVolant) { doigtVolant = null; volantDoigt = 0; }
  doigts.delete(e.pointerId); lireCommandes();
});
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,button')) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.code === 'KeyR') remettre();
  touches.add(e.code); lireCommandes();
});
addEventListener('keyup', e => { touches.delete(e.code); lireCommandes(); });
addEventListener('blur', () => { touches.clear(); doigts.clear(); doigtVolant = null; volantDoigt = 0; lireCommandes(); });
addEventListener('contextmenu', e => e.preventDefault());
$('remettre').onclick = e => { remettre(); e.currentTarget.blur(); };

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
$('ouvrir').onclick = e => { $('panneau').hidden = !$('panneau').hidden; e.currentTarget.textContent = $('panneau').hidden ? 'Réglages' : 'Fermer'; e.currentTarget.blur(); };
$('defaut').onclick = () => { Object.assign(R, origine); Object.values(curseurs).forEach(f => f()); noter(); };
$('copier').onclick = async () => {
  const texte = 'Réglages Carnage ' + JSON.stringify(R), b = $('copier');
  try { await navigator.clipboard.writeText(texte); b.textContent = 'Copié'; }
  catch { $('texte').hidden = false; $('texte').value = texte; $('texte').select(); b.textContent = 'À copier ci-dessous'; }
  setTimeout(() => { b.textContent = 'Copier les valeurs'; }, 2000);
};

// ---------- Boucle ----------
function avancer(dt) {
  monde.gravity.set(0, -R.gravite, 0);
  // cannon-es applique le frottement par pas et non par seconde : sans ce PAS, tout colle au moindre contact
  monde.frictionGravity.set(0, -R.gravite * PAS, 0);
  monde.step(PAS, dt, 12);
  const v = corps.velocity;
  glisse = Math.hypot(v.x - avant.x * allure, v.z - avant.z * allure);
  auto.position.copy(corps.interpolatedPosition); auto.quaternion.copy(corps.interpolatedQuaternion);
  vehicule.wheelInfos.forEach((r, i) => {
    roues[i].pivot.position.y = r.chassisConnectionPointLocal.y - r.suspensionLength;
    roues[i].pivot.rotation.y = r.steering; roues[i].axe.rotation.z = r.rotation;
  });
  soleil.target.position.copy(auto.position);
  soleil.position.copy(auto.position).add(cible.set(-14, 40, 12));
  cadrer(dt); sonContinu();
  $('vitesse').textContent = Math.round(v.length() * 3.6);
}
let avantT = 0;
function image(t) {
  avancer(borne((t - avantT) / 1000, 0.001, 0.1)); avantT = t;
  rendu.render(scene, camera);
  requestAnimationFrame(image);
}
remettre(true);
$('message').hidden = true;
requestAnimationFrame(t => { avantT = t; image(t + 1); });
window.carnage = { avancer, remettre, cmd, corps, R, etat: () => ({ allure, auSol, tempsAir, glisse, chocs, secousse, hautY: haut.y }) }; // pour le contrôle
