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
try { // les essais du joueur survivent, sauf ceux dont la valeur d'origine a changé depuis
  const garde = JSON.parse(localStorage.getItem('carnage')), avant = JSON.parse(garde.base);
  for (const nom in R) if (nom in garde.valeurs && avant[nom] === origine[nom]) R[nom] = garde.valeurs[nom];
} catch {}

// ---------- Monde ----------
const PAS = 1 / 120, CASE = 4, N = 120, DEMI = CASE * N / 2;
const monde = new C.World();
monde.defaultContactMaterial.friction = 0.2;
monde.frictionGravity = new C.Vec3();
monde.defaultContactMaterial.restitution = 0.15;

function hauteur(x, z) {
  const colline = 17 * Math.exp(-((x - 120) ** 2 + (z + 75) ** 2) / 1100);
  const bord = Math.max(0, Math.abs(x) - 185) ** 2 + Math.max(0, Math.abs(z) - 185) ** 2;
  return colline + bord / 60; // les bords remontent et ramènent la voiture
}

function sol(x, z) { // le relief, tremplin compris
  const d = x - 65;
  return Math.max(hauteur(x, z), d > 0 && d < 13.8 && Math.abs(z) < 5 ? 0.0108 * d * d : -Infinity);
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

function cube(parent, [l, h, p], couleur, x = 0, y = 0, z = 0, decoupe = []) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p, ...decoupe), new THREE.MeshLambertMaterial({ color: couleur, flatShading: true }));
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

// ---------- Voitures : l'avant est +x, la droite +z ----------
const RAYON = 0.42, REPOS = 0.47;
const AVANT = new C.Vec3(1, 0, 0), HAUT = new C.Vec3(0, 1, 0), DROITE = new C.Vec3(0, 0, 1);

function creerVoiture(couleur) {
  const corps = new C.Body({ mass: 1000, angularDamping: 0.25, linearDamping: 0.01 });
  corps.addShape(new C.Box(new C.Vec3(2, 0.32, 0.9)), new C.Vec3(0, 0.12, 0));
  corps.addShape(new C.Box(new C.Vec3(0.95, 0.28, 0.72)), new C.Vec3(-0.25, 0.7, 0));
  const vehicule = new C.RaycastVehicle({ chassisBody: corps });
  const auto = new THREE.Group();
  scene.add(auto);
  const toles = [
    cube(auto, [4, 0.64, 1.8], couleur, 0, 0.12, 0, [10, 2, 5]),
    cube(auto, [1.9, 0.56, 1.44], '#2b2827', -0.25, 0.7, 0, [5, 2, 4]),
  ];
  for (const t of toles) { t.userData.neuf = t.geometry.attributes.position.array.slice(); t.userData.couleur = t.material.color.clone(); }
  const roues = [[1.32, -0.88], [1.32, 0.88], [-1.32, -0.88], [-1.32, 0.88]].map(([x, z]) => {
    vehicule.addWheel({
      radius: RAYON, suspensionRestLength: REPOS, maxSuspensionTravel: 0.4,
      chassisConnectionPointLocal: new C.Vec3(x, 0.07, z),
      directionLocal: new C.Vec3(0, -1, 0), axleLocal: new C.Vec3(0, 0, 1),
      useCustomSlidingRotationalSpeed: true, customSlidingRotationalSpeed: -35, // les roues tournent dans le vide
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
  const v = {
    corps, vehicule, auto, toles, roues, avant: new C.Vec3(), haut: new C.Vec3(), droite: new C.Vec3(), avantDV: new C.Vec3(),
    cmd: { volant: 0, gaz: 0, frein: 0, main: 0 }, volant: 0, auSol: 0, tempsAir: 0, tempsDos: 0, glisse: 0, allure: 0, vie: 1, morte: 0,
  };
  corps.addEventListener('collide', e => { // premier contact, avant que la physique ne réponde
    const k = e.contact, force = Math.abs(k.getImpactVelocityAlongNormal());
    if (force > 4) bosses.push([v, k.bi.position.vadd(k.ri), force]);
    if (v === cible && e.body === moi.corps) heurt = { point: k.bi.position.vadd(k.ri), moi: moi.corps.velocity.clone(), elle: corps.velocity.clone() };
  });
  return v;
}
const bosses = []; // tôles à enfoncer à la fin du pas
let heurt = null;
const moi = creerVoiture('#e0451f'), cible = creerVoiture('#2f7fd1');
const { corps, auto, cmd, avant } = moi;

function placer(v, x, z, cap, y = -Infinity) {
  v.corps.position.set(x, Math.max(y, hauteur(x, z)) + 1.3, z);
  v.corps.quaternion.setFromEuler(0, cap, 0);
  v.corps.velocity.setZero(); v.corps.angularVelocity.setZero();
  v.avantDV.setZero(); v.tempsAir = v.tempsDos = 0;
}
function remettre(v = moi) {
  const p = v.corps.position;
  v.corps.vectorToWorldFrame(AVANT, v.avant);
  placer(v, p.x, p.z, Math.atan2(-v.avant.z, v.avant.x), p.y);
}

function piloter(v, dt) { // avant chaque pas de physique
  const { corps, avant, haut, droite, cmd } = v;
  corps.vectorToWorldFrame(AVANT, avant);
  corps.vectorToWorldFrame(HAUT, haut);
  corps.vectorToWorldFrame(DROITE, droite);
  const allure = v.allure = corps.velocity.dot(avant), masse = corps.mass;
  v.glisse = Math.hypot(corps.velocity.x - avant.x * allure, corps.velocity.z - avant.z * allure);
  const vmax = R.vitesseMax / 3.6, part = borne(Math.abs(allure) / vmax, 0, 1);
  v.volant += (cmd.volant - v.volant) * vers(R.vivacite, dt);
  const angle = -v.volant * THREE.MathUtils.degToRad(R.braquage + (R.braquageVite - R.braquage) * Math.sqrt(part));

  let pousse = 0, frein = 1.5; // sans gaz, le moteur retient un peu
  if (v.morte) frein = 0;
  else if (cmd.frein) { if (allure > 1) frein = R.freinage; else { frein = 0; pousse = -R.acceleration * 0.6 * (1 - borne(-allure / 12, 0, 1)); } }
  else if (cmd.gaz) { frein = 0; pousse = R.acceleration * (1 - part * part); if (allure < -1) frein = R.freinage; }

  v.vehicule.wheelInfos.forEach((r, i) => {
    const arriere = i > 1;
    r.steering = arriere ? 0 : angle;
    r.engineForce = pousse * masse / 4;
    r.brake = frein * masse * dt / 4;
    r.frictionSlip = R.adherence * (arriere ? R.arriere * (cmd.main ? R.derapage : 1) : 1);
    r.rollInfluence = R.roulis;
    r.suspensionStiffness = v.morte ? 0 : R.raideur; // une épave n'a plus de roues
    r.dampingCompression = v.morte ? 0 : R.amorti * Math.sqrt(R.raideur);
    r.dampingRelaxation = r.dampingCompression * 1.2;
  });
  if (cmd.main && !cmd.gaz) for (const i of [2, 3]) v.vehicule.wheelInfos[i].brake = R.freinage * masse * dt / 4;

  if (v.auSol > 2 && allure > 5) { // le dérapage s'ouvre jusqu'à l'angle voulu, sans tête-à-queue
    const a = Math.atan2(corps.velocity.dot(droite), allure), trop = Math.abs(a) - THREE.MathUtils.degToRad(R.angleDerapage);
    if (trop > 0) corps.angularVelocity.y -= (Math.sign(a) * trop * 40 + corps.angularVelocity.y * 6) * dt;
  }
  if (v.auSol && cmd.main && cmd.gaz && v.glisse > 2) { // déraper ne doit pas tuer la vitesse
    const u = corps.velocity, k = R.elan * dt * (1 - part) / (Math.hypot(u.x, u.z) + 1);
    u.x += u.x * k; u.z += u.z * k;
  }
  if (v === moi && !v.auSol && haut.y > 0.2) { // en l'air ; la cible, elle, culbute librement
    const w = corps.angularVelocity, k = R.stabiliteAir * dt;
    w.x += -haut.z * k - w.x * k * 0.5; // axe = haut × verticale
    w.z += haut.x * k - w.z * k * 0.5;
    w.y -= v.volant * R.controleAir * dt;
  }
}

function constater(v) { // après chaque pas : chocs et réceptions
  const u = v.corps.velocity, p = v.corps.position, contacts = v.vehicule.wheelInfos.filter(r => r.raycastResult.body);
  const loin = v === moi ? 0 : p.distanceTo(corps.position);
  // un choc de carrosserie change la vitesse d'un seul coup ; les suspensions, non
  const dv = Math.hypot(u.x - v.avantDV.x, u.y - v.avantDV.y + R.gravite * PAS, u.z - v.avantDV.z);
  if (dv > 1.3 && monde.time - dernierHeurt > 0.15 && !heurt) { choc(dv * 1.6, loin); if (v === cible) blesser(dv); }
  if (contacts.length && v.tempsAir > 0.25 && !v.morte) choc(Math.abs(v.avantDV.dot(contacts[0].raycastResult.hitNormalWorld)) * 0.8, loin);
  v.auSol = contacts.length;
  v.tempsAir = v.auSol ? 0 : v.tempsAir + PAS;
  if (v === cible && v.haut.y < 0.3 && !v.surToit) { v.surToit = true; if (parMoi() && !v.morte) gagner('toit'); }
  if (v.haut.y > 0.6) v.surToit = false;
  v.tempsDos = v.haut.y < 0.3 && u.length() < 2 ? v.tempsDos + PAS : 0;
  if (v.tempsDos > (v === moi ? 1.5 : R.tempsToit) && !v.morte) remettre(v);
  for (const axe of ['x', 'z']) if (Math.abs(p[axe]) > DEMI - 12 && p[axe] * u[axe] > 0) u[axe] *= -0.3; // mur invisible
  if (p.y < -10 || Math.max(Math.abs(p.x), Math.abs(p.z)) > DEMI - 3) placer(v, 0, 0, 0);
  v.avantDV.copy(u);
}
monde.addEventListener('preStep', () => { conduireCible(PAS); piloter(moi, PAS); piloter(cible, PAS); });
monde.addEventListener('postStep', () => {
  constater(moi); constater(cible);
  if (heurt) heurter(heurt);
  heurt = null;
  for (const [v, point, force] of bosses.splice(0)) bosseler(v, point, force);
});

// ---------- La cible : elle suit un circuit, encaisse, puis explose ----------
const CIRCUIT = [[-50, 0], [100, 0], [150, -40], [120, -75], [20, -130], [-130, -90], [-150, 60], [-80, 110]];
let etape = 1, bloquee = 0, recule = 0, dernierHeurt = -1, lenteur = 0;

function conduireCible(dt) {
  const c = cible.cmd, p = cible.corps.position, [x, z] = CIRCUIT[etape], dx = x - p.x, dz = z - p.z;
  c.gaz = c.frein = c.volant = 0;
  if (cible.morte || !R.allureCible) return;
  if (Math.hypot(dx, dz) < 14) etape = (etape + 1) % CIRCUIT.length;
  const a = Math.atan2(dx * cible.droite.x + dz * cible.droite.z, dx * cible.avant.x + dz * cible.avant.z);
  if ((recule -= dt) > 0) { c.frein = 1; c.volant = -Math.sign(a); return; }
  c.volant = borne(a * 1.8, -1, 1);
  c.frein = +(Math.abs(a) > 0.7 && cible.allure > 12);
  c.gaz = +(cible.allure < R.allureCible / 3.6 * (0.5 + 0.5 * cible.vie));
  bloquee = c.gaz && Math.abs(cible.allure) < 1 && cible.haut.y > 0.3 ? bloquee + dt : 0;
  if (bloquee > 1.5) { recule = 1.2; bloquee = 0; }
}

function heurter(h) { // le joueur percute la cible : la physique a répondu, on en rajoute
  const a = corps.position, b = cible.corps.position, dist = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const vers = [(b.x - a.x) / dist, (b.z - a.z) / dist], rel = [h.moi.x - h.elle.x, h.moi.z - h.elle.z];
  const force = Math.min(45, rel[0] * vers[0] + rel[1] * vers[1]);
  if (force < 3 || monde.time - dernierHeurt < 0.25) return;
  dernierHeurt = monde.time;
  const n = Math.hypot(...rel), d = [vers[0] + rel[0] / n, vers[1] + rel[1] / n], l = Math.hypot(...d), x = d[0] / l, z = d[1] / l;
  const u = cible.corps.velocity, w = cible.corps.angularVelocity;
  u.x += x * force * R.projection; u.z += z * force * R.projection; u.y += force * R.soulevement;
  w.x += z * force * R.culbute; w.z -= x * force * R.culbute; // le toit part dans le sens du coup
  corps.velocity.lerp(h.moi, R.percee, corps.velocity);
  moi.avantDV.copy(corps.velocity); cible.avantDV.copy(u);
  choc(force * 0.7, 0, true);
  if (force > 10 && !cible.morte) gagner('coup');
  if (force > 10) lenteur = Math.max(lenteur, force * 0.008 * R.ralenti);
  for (let i = 0; i < force; i++) jeter(h.point, [u.x * 0.5 + hasard(7), hasard(4) + 5, u.z * 0.5 + hasard(7)], i % 3 ? '#ffb02e' : '#2f7fd1', i % 3 ? 0.1 : 0.22, 0.7);
  blesser(force);
}
const parMoi = () => monde.time - dernierHeurt < 4; // ce qui lui arrive après mon coup est à mon crédit
function blesser(degats) {
  if (cible.morte) return;
  cible.vie -= degats / R.solidite * (cible.haut.y < 0.3 ? R.acharnement : 1);
  if (cible.vie <= 0) exploser();
}
function exploser() {
  const p = cible.corps.position, loin = p.distanceTo(corps.position);
  cible.vie = 0; cible.morte = PAS;
  cible.corps.velocity.y += 9;
  cible.corps.angularVelocity.set(hasard(7), hasard(3), hasard(7));
  cible.avantDV.copy(cible.corps.velocity);
  for (const t of cible.toles) t.material.color.set('#1b1817');
  for (const r of cible.roues) r.pivot.visible = false;
  for (let i = 0; i < 6; i++) bosseler(cible, p.vadd(new C.Vec3(hasard(2), hasard(1), hasard(2))), 20);
  for (let i = 0; i < 40; i++) jeter(p, [hasard(9), 3 + hasard(5), hasard(9)], ['#ff5a1f', '#ffb02e', '#fff0b0'][i % 3], 0.8, 0.7, 0, 2);
  for (let i = 0; i < 24; i++) jeter(p, [hasard(13), 9 + hasard(7), hasard(13)], i % 2 ? '#1d1b1a' : '#2f7fd1', i < 4 ? 0.7 : 0.3, 3);
  secousse = Math.max(secousse, 1 / (1 + loin / 40));
  bruitDeChoc(1 / (1 + loin / 60), 1.7);
  lenteur = Math.max(lenteur, 0.6 * R.ralenti);
  if (parMoi()) gagner('explosion');
  for (const z of zombies) { // plus ils sont près, plus ça souffle
    const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz) || 1, k = (32 - 2.6 * d) / d;
    if (!z.vol && d < 10) faucher(z, { x: dx * k, z: dz * k }, parMoi());
  }
}
function renaitre(ou) { // une neuve, sur le circuit, à bonne distance
  const ecart = ([x, z]) => Math.abs(Math.hypot(x - corps.position.x, z - corps.position.z) - 90);
  const i = ou ?? CIRCUIT.reduce((m, c, k) => ecart(c) < ecart(CIRCUIT[m]) ? k : m, 0), [x, z] = CIRCUIT[i];
  etape = (i + 1) % CIRCUIT.length;
  placer(cible, x, z, Math.atan2(-(CIRCUIT[etape][1] - z), CIRCUIT[etape][0] - x));
  cible.vie = 1; cible.morte = 0;
  for (const r of cible.roues) r.pivot.visible = true;
  for (const t of cible.toles) t.material.color.copy(t.userData.couleur);
  debosseler(cible);
}

// ---------- Tôle froissée ----------
const coin = new THREE.Vector3();
function bosseler(v, point, force) {
  for (const t of v.toles) {
    const ici = t.worldToLocal(coin.copy(point)), pos = t.geometry.attributes.position, neuf = t.userData.neuf;
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = neuf.slice(i * 3, i * 3 + 3), pres = 1 - Math.hypot(x - ici.x, y - ici.y, z - ici.z) / 1.5;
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
const MAX = 420, eclats = [], moule = new THREE.Object3D(), teinte = new THREE.Color();
const nuee = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MAX);
nuee.frustumCulled = false; scene.add(nuee);
function jeter(p, v, couleur, taille, duree, poids = 1, gonfle = 0) {
  if (eclats.length >= MAX) eclats.shift();
  eclats.push({ p: [p.x, p.y, p.z], v, couleur, taille, duree: duree * (0.7 + Math.random() * 0.6), poids, gonfle, age: 0, tour: hasard(9) });
}
function animerEclats(dt) {
  if (cible.vie < 0.65 && Math.random() < dt * 45 * (1 - cible.vie)) { // elle fume, puis elle brûle
    const feu = cible.vie < 0.3 && Math.random() < 0.5;
    jeter(cible.auto.position, [hasard(1), 3, hasard(1)], feu ? '#ff7a1f' : cible.vie < 0.4 ? '#2a2624' : '#77706b', 0.4, feu ? 0.5 : 1.3, 0, 1.6);
  }
  for (let i = eclats.length - 1; i >= 0; i--) {
    const e = eclats[i];
    if ((e.age += dt) > e.duree) { eclats.splice(i, 1); continue; }
    e.v[1] -= R.gravite * e.poids * dt;
    for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt;
    const bas = sol(e.p[0], e.p[2]) + e.taille / 2;
    if (e.p[1] < bas) { e.p[1] = bas; e.v[1] *= -0.45; e.v[0] *= 0.7; e.v[2] *= 0.7; e.tour *= 0.6; }
  }
  eclats.forEach((e, i) => {
    moule.position.set(...e.p); moule.rotation.set(e.age * e.tour, e.tour, e.age * e.tour * 0.7);
    moule.scale.setScalar(e.taille * (1 + e.gonfle * e.age) * Math.min(1, 3 * (1 - e.age / e.duree))); moule.updateMatrix();
    nuee.setMatrixAt(i, moule.matrix); nuee.setColorAt(i, teinte.set(e.couleur));
  });
  nuee.count = eclats.length; nuee.instanceMatrix.needsUpdate = true;
  if (nuee.instanceColor) nuee.instanceColor.needsUpdate = true;
}

// ---------- Zombies : des hordes de corps solides, faits de six membres ----------
const MEMBRES = [ // longueur, hauteur, épaisseur, position, couleur
  [0.3, 0.8, 0.26, 0, 0.4, -0.17, '#3b3a4a'], [0.3, 0.8, 0.26, 0, 0.4, 0.17, '#3b3a4a'], [0.38, 0.75, 0.7, 0, 1.15, 0, '#8a5a78'],
  [0.42, 0.42, 0.42, 0.05, 1.75, 0, '#8fd14a'], [0.75, 0.17, 0.17, 0.45, 1.4, -0.28, '#8fd14a'], [0.75, 0.17, 0.17, 0.45, 1.3, 0.28, '#8fd14a'],
];
const YEUX = [[0.04, 0.09, 0.09, 0.27, 1.8, -0.1, '#c8102e'], [0.04, 0.09, 0.09, 0.27, 1.8, 0.1, '#c8102e']];
const TAILLE = 1.15, MILIEU = 1.05, TROUPE = 150, zombies = [], horde = { x: 0, z: 0, reste: 0 };
const foule = (() => { // un seul modèle, répété
  const pos = [], nor = [], col = [];
  for (const [l, h, p, x, y, z, c] of [...MEMBRES, ...YEUX]) {
    const g = new THREE.BoxGeometry(l, h, p).translate(x, y, z).toNonIndexed(), k = new THREE.Color(c);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < 36; i++) col.push(k.r, k.g, k.b);
  }
  const geo = new THREE.BufferGeometry();
  for (const [nom, a] of [['position', pos], ['normal', nor], ['color', col]]) geo.setAttribute(nom, new THREE.Float32BufferAttribute(a, 3));
  const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), TROUPE);
  m.castShadow = true; m.frustumCulled = false; scene.add(m);
  return m;
})();

// Une boule de rayon r à la place p touche-t-elle la voiture v ? Rend la sortie la plus courte, ou null.
const CAISSES = [[0, -0.05, 0, 2, 0.5, 1], [-0.25, 0.7, 0, 0.95, 0.28, 0.72]]; // centre puis demi-tailles : avant, haut, droite
function toucher(v, p, r, debout) {
  const c = v.auto.position, x = p.x - c.x, y = p.y - c.y, z = p.z - c.z;
  if (Math.abs(x) + Math.abs(z) > 5 || Math.abs(y) > 3.5) return null;
  const axes = [v.avant, v.haut, v.droite], ici = axes.map(a => x * a.x + y * a.y + z * a.z);
  for (const b of CAISSES) {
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
  if (horde.reste-- <= 0) {
    const p = corps.position;
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * 7, d = 55 + Math.random() * 70;
      horde.x = borne(p.x + Math.cos(a) * d, -165, 165); horde.z = borne(p.z + Math.sin(a) * d, -165, 165);
      if (Math.hypot(horde.x - p.x, horde.z - p.z) > 45) break;
    }
    horde.reste = 9;
  }
  Object.assign(z, { x: horde.x + hasard(8), z: horde.z + hasard(8), y: 0, chezX: horde.x, chezZ: horde.z, cap: Math.random() * 7, phase: Math.random() * 7, vol: 0, pousse: 0, corps: null });
}
// Trois effets selon la vitesse du coup : renversé d'un bloc, disloqué, ou pulvérisé.
function faucher(z, u, mien) {
  const loin = Math.hypot(z.x - corps.position.x, z.z - corps.position.z), vite = Math.hypot(u.x, u.z), kmh = vite * 3.6;
  const entier = kmh < R.vitesseEclat && !z.corps;
  const f = entier ? 0.25 : borne(0.35 + (kmh - R.vitesseEclat) / 70, 0.35, 1.3); // violence : 1 vers 95 km/h
  if (mien && !z.corps) gagner('zombie');
  bruitMou(f / (1 + loin / 15));
  z.vol = 0.001;
  if (entier) {
    z.corps = {
      p: new THREE.Vector3(z.x, z.y + MILIEU, z.z), v: new THREE.Vector3(u.x * 1.1 + hasard(0.6), 1 + vite * 0.12, u.z * 1.1 + hasard(0.6)),
      q: new THREE.Quaternion().setFromAxisAngle(HAUT, z.cap), axe: new THREE.Vector3(-u.z, 0, u.x).normalize(), tour: 3 + vite * 0.25, // bascule vers le capot
      r: 0.42, plat: 0.24, couche: null, age: 0,
    };
    return;
  }
  const c = Math.cos(z.cap), s = Math.sin(z.cap), dresse = z.corps ? 0.3 : 1; // déjà à terre : les morceaux partent du sol
  z.corps = null;
  for (const [l, h, p, x, y, d, couleur] of MEMBRES) {
    if (morceaux.length >= MORCEAUX) morceaux.shift();
    const elan = 1 + (R.ejection - 1) * f + hasard(0.3) * f, ecart = 1 + 3 * f;
    morceaux.push({
      p: new THREE.Vector3(z.x + (x * c + d * s) * TAILLE, z.y + y * TAILLE * dresse, z.z + (d * c - x * s) * TAILLE),
      v: new THREE.Vector3(u.x * elan + hasard(ecart), (1 + y / 1.8 * 4 + Math.random() * 3) * f, u.z * elan + hasard(ecart)), // le haut du corps part plus haut
      q: new THREE.Quaternion().setFromAxisAngle(HAUT, z.cap), axe: new THREE.Vector3(hasard(1), hasard(1), hasard(1)).normalize(), tour: (5 + Math.random() * 12) * f,
      dim: new THREE.Vector3(l, h, p).multiplyScalar(TAILLE), r: (l + h + p) / 6 * TAILLE, plat: Math.min(l, h, p) / 2 * TAILLE,
      couche: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 7, h > l ? Math.PI / 2 : 0)), couleur, age: 0,
    });
  }
  for (let i = 0; i < 8 * f; i++) jeter({ x: z.x, y: z.y + 1.2 * dresse, z: z.z }, [u.x * 0.6 + hasard(5 * f), 3 * f + hasard(2), u.z * 0.6 + hasard(5 * f)], '#4c7a20', 0.16, 0.9);
  if (mien && f > 0.8) lenteur = Math.max(lenteur, 0.04 * R.ralenti);
}
function animerZombies(dt) {
  while (zombies.length < R.nombre) { const z = {}; lever(z); zombies.push(z); }
  zombies.length = Math.min(zombies.length, R.nombre);
  const p = corps.position, n = zombies.length;
  let pres = Infinity, vu = null;
  for (let i = 0; i < n; i++) { // ils se bousculent au lieu de se superposer
    const a = zombies[i];
    if (!a.vol) for (let j = i + 1; j < n; j++) {
      const b = zombies[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (b.vol || d2 > 0.8 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), k = (0.9 - d) / d / 2;
      a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
    }
  }
  zombies.forEach((z, i) => {
    if (z.corps) { // renversé : un seul bloc, qu'on peut encore éclater en repassant dessus
      const m = z.corps, u = corps.velocity;
      z.vol += dt;
      if (m.age > 0.6 && u.length() * 3.6 > R.vitesseEclat && toucher(moi, m.p, m.r)) { z.x = m.p.x; z.z = m.p.z; z.y = sol(z.x, z.z); faucher(z, u, true); }
      else { bouger(m, dt); if (m.age > R.dureeMorceaux) lever(z); }
    } else if (z.vol) { if ((z.vol += dt) > 3) lever(z); }
    else {
      const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz);
      if (d < pres) { pres = d; vu = z; }
      if (d > 190) lever(z);
      // sans toi ils flânent autour de leur coin ; selon « reaction », ils te fuient ou t'attaquent
      let vise = Math.sin(monde.time * 0.25 + z.phase * 0.1 + i * 2.4) * 3 + i, allure = 1, vif = 1;
      if (Math.hypot(z.chezX - z.x, z.chezZ - z.z) > 12) vise = Math.atan2(z.z - z.chezZ, z.chezX - z.x);
      if (R.reaction < 0 && d < -R.reaction * 35) { vise = Math.atan2(dz, -dx); allure = 2.6; vif = 8; }
      if (R.reaction > 0 && d < R.reaction * 70) { vise = Math.atan2(-dz, dx); vif = 2; }
      z.cap += Math.atan2(Math.sin(vise - z.cap), Math.cos(vise - z.cap)) * vers(vif, dt);
      const pas = R.vitesseZombies * allure * dt;
      z.x = borne(z.x + Math.cos(z.cap) * pas, -185, 185); z.z = borne(z.z - Math.sin(z.cap) * pas, -185, 185); z.y = sol(z.x, z.z);
      z.pousse = Math.min(1, z.pousse + dt); z.phase += dt * (2 + R.vitesseZombies * allure * 2.5);
      for (const v of [moi, cible]) {
        const h = toucher(v, { x: z.x, y: borne(v.auto.position.y, z.y, z.y + 1.9), z: z.z }, 0.32, true);
        if (!h) continue;
        const u = v.corps.velocity, vite = u.length();
        if (vite > R.vitesseRenverse / 3.6) {
          faucher(z, u, v === moi || parMoi());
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
    moule.position.set(z.x, z.y, z.z); moule.rotation.set(Math.sin(z.phase) * 0.16, z.cap, -0.12, 'YXZ');
    moule.scale.setScalar(z.vol ? 0 : z.pousse * TAILLE); moule.updateMatrix();
    if (z.corps) { // le modèle est posé sur ses pieds, le corps tourne autour de son milieu
      const m = z.corps, t = borne((R.dureeMorceaux - m.age) * 2, 0.001, 1) * TAILLE;
      pied.set(0, -MILIEU, 0).applyQuaternion(m.q).add(m.p);
      moule.matrix.compose(pied, m.q, grandeur.setScalar(t));
    }
    foule.setMatrixAt(i, moule.matrix);
  });
  moule.rotation.order = 'XYZ';
  foule.count = n; foule.instanceMatrix.needsUpdate = true;
  viser('zombies', vu);
}

// ---------- Morceaux : ils cognent le sol et les voitures, puis restent par terre ----------
const MORCEAUX = 480, morceaux = [], pose = new THREE.Matrix4(), giration = new THREE.Quaternion(), grandeur = new THREE.Vector3(), pied = new THREE.Vector3();
const tas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), MORCEAUX);
tas.castShadow = tas.receiveShadow = true; tas.frustumCulled = false; scene.add(tas);
function bouger(m, dt) {
  const { p, v } = m;
  m.age += dt;
  v.y -= R.gravite * dt; p.addScaledVector(v, dt);
  for (const a of [moi, cible]) {
    const h = toucher(a, p, m.r);
    if (!h) continue;
    p.x += h.x * h.fond; p.y += h.y * h.fond; p.z += h.z * h.fond;
    const u = a.corps.velocity, choque = (v.x - u.x) * h.x + (v.y - u.y) * h.y + (v.z - u.z) * h.z;
    if (choque < 0) {
      v.x -= 1.35 * choque * h.x; v.y -= 1.35 * choque * h.y; v.z -= 1.35 * choque * h.z;
      if (choque < -3) { v.y += -choque * 0.2 * Math.random(); m.tour = Math.min(18, -choque * 0.7); if (a === moi) bruitSec(borne(-choque / 25, 0.1, 1)); }
    }
  }
  const pose = m.tour < 1.5, bas = sol(p.x, p.z) + (pose ? m.plat : Math.max(m.plat, m.r * 0.8));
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
    tas.setMatrixAt(i, pose.compose(m.p, m.q, grandeur)); tas.setColorAt(i, teinte.set(m.couleur));
  });
  tas.count = morceaux.length; tas.instanceMatrix.needsUpdate = true;
  if (tas.instanceColor) tas.instanceColor.needsUpdate = true;
}

// ---------- Partie : le chrono, que le chaos recharge ----------
const PRIMES = { zombie: ['gainZombie', 10], coup: ['gainCoup', 25], toit: ['gainToit', 50], explosion: ['gainExplosion', 200] };
const partie = {};
function commencer() {
  Object.assign(partie, { chrono: R.depart, duree: 0, score: 0, combo: 0, meilleur: 0, dernier: -99, lancee: false, finie: 0, zombie: 0, coup: 0, toit: 0, explosion: 0 });
  placer(moi, 0, 0, 0); debosseler(moi);
  renaitre(1);
  zombies.length = morceaux.length = 0; Object.assign(horde, { x: 42, z: 0, reste: 10 }); // la première horde attend devant le tremplin
  $('fin').hidden = true;
}
function gagner(type) {
  if (partie.finie) return;
  const [cle, points] = PRIMES[type], p = partie;
  p.lancee = true; p[type]++;
  p.combo = p.duree - p.dernier < R.tempsCombo ? p.combo + 1 : 1;
  p.dernier = p.duree; p.meilleur = Math.max(p.meilleur, p.combo);
  p.score += points * p.combo;
  const s = R[cle] / (1 + p.duree / 100 * R.durcissement); // la partie se corse peu à peu
  p.chrono += s;
  $('gain').textContent = (R.depart ? `+${s.toFixed(1).replace('.', ',')} s` : `+${points * p.combo}`) + (p.combo > 1 ? `  ×${p.combo}` : '');
  $('gain').animate([{ opacity: 1, transform: `scale(${1.2 + Math.min(p.combo, 20) * 0.04})` }, { opacity: 1, transform: 'scale(1)', offset: 0.3 }, { opacity: 0, transform: 'translateY(-8px)' }], 1100);
  note(440 * 2 ** ([0, 2, 4, 7, 9][p.combo % 5] / 12 + Math.min(2, Math.floor(p.combo / 5))), 0.12, 0.12);
}
function compter(dt) {
  const p = partie;
  if (p.finie) { // moteur coupé ; le bilan arrive un peu après, pour ne pas le toucher par erreur
    Object.assign(cmd, { volant: 0, gaz: 0, frein: 0, main: 0 });
    if ((p.finie += dt) > 1.2 && $('fin').hidden) bilan();
    return;
  }
  p.lancee ||= !!(cmd.gaz || cmd.frein);
  if (p.lancee && $('panneau').hidden) { // régler met le chrono en pause
    const avant = Math.ceil(p.chrono);
    p.duree += dt;
    if (R.depart) {
      p.chrono -= dt;
      if (p.chrono < 6 && Math.ceil(p.chrono) < avant) note(880, 0.08, 0.15, 'square');
      if (p.chrono <= 0) { p.chrono = 0; p.finie = dt; lenteur = 0.8; note(220, 0.5, 0.25, 'square'); note(147, 1, 0.25, 'square', 0.35); }
    }
  }
  $('chrono').textContent = R.depart ? Math.ceil(p.chrono) : '∞';
  $('chrono').classList.toggle('urgent', !!R.depart && p.chrono < 10);
  $('score').textContent = p.score;
}
function bilan() {
  let record = 0;
  try { record = +localStorage.getItem('carnage-record') || 0; if (partie.score > record) localStorage.setItem('carnage-record', partie.score); } catch {}
  const p = partie, bat = p.score > record && p.score > 0, min = Math.floor(p.duree / 60), sec = String(Math.floor(p.duree % 60)).padStart(2, '0');
  $('bilan-titre').textContent = bat ? 'Nouveau record !' : 'Temps écoulé';
  $('bilan-score').textContent = p.score;
  $('bilan-record').textContent = bat ? `Ancien record : ${record}` : `Record : ${record}`;
  $('bilan-detail').textContent = `${p.zombie} zombie${p.zombie > 1 ? 's' : ''}, ${p.explosion} voiture${p.explosion > 1 ? 's' : ''}, enchaînement ×${p.meilleur}, tenu ${min}:${sec}`;
  $('fin').hidden = false;
}
$('rejouer').onclick = e => { commencer(); lireCommandes(); e.currentTarget.blur(); };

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
function bruitMou(f) { // un corps contre la calandre : un coup sourd, puis ça craque
  if (!son || !R.sonChocs) return;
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
const regard = new THREE.Vector3(1, 0, 0), voulu = new THREE.Vector3(), cible3 = new THREE.Vector3();
let camY = 3, champ = 60, horloge = 0;

function cadrer(dt) {
  const p = auto.position, v = corps.velocity, part = borne(v.length() / (R.vitesseMax / 3.6), 0, 1.2);
  // on regarde surtout là où la voiture va : le dérapage se voit de profil
  voulu.set(avant.x, 0, avant.z);
  if (moi.allure > 3) voulu.normalize().multiplyScalar(0.45).add(cible3.set(v.x, 0, v.z).normalize());
  if (voulu.lengthSq() > 0.01) regard.lerp(voulu.normalize(), vers(R.suivi, dt));
  if (regard.lengthSq() < 0.01) regard.copy(voulu);
  regard.normalize();
  camY += (p.y - camY) * vers(R.suivi * 2, dt);
  camera.position.copy(p).addScaledVector(regard, -R.distance);
  camera.position.y = Math.max(camY + R.hauteur, hauteur(camera.position.x, camera.position.z) + 1);
  cible3.copy(p).addScaledVector(regard, 3); cible3.y += 1;
  camera.lookAt(cible3);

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
  if (e.code === 'KeyR') { remettre(); debosseler(moi); }
  touches.add(e.code); lireCommandes();
});
addEventListener('keyup', e => { touches.delete(e.code); lireCommandes(); });
addEventListener('blur', () => { touches.clear(); doigts.clear(); doigtVolant = null; volantDoigt = 0; lireCommandes(); });
addEventListener('contextmenu', e => e.preventDefault());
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
$('ouvrir').onclick = e => { $('panneau').hidden = !$('panneau').hidden; e.currentTarget.textContent = $('panneau').hidden ? 'Réglages' : 'Fermer'; e.currentTarget.blur(); };
$('defaut').onclick = () => { Object.assign(R, origine); Object.values(curseurs).forEach(f => f()); noter(); };
$('copier').onclick = async () => {
  const texte = 'Réglages Carnage ' + JSON.stringify(R), b = $('copier');
  try { await navigator.clipboard.writeText(texte); b.textContent = 'Copié'; }
  catch { $('texte').hidden = false; $('texte').value = texte; $('texte').select(); b.textContent = 'À copier ci-dessous'; }
  setTimeout(() => { b.textContent = 'Copier les valeurs'; }, 2000);
};

// ---------- Boucle ----------
function viser(id, p) { // flèche et distance vers un point
  const dx = p ? p.x - auto.position.x : 0, dz = p ? p.z - auto.position.z : 0;
  $(id).style.visibility = p ? '' : 'hidden';
  $(id).firstElementChild.style.transform = `rotate(${Math.atan2(dz * regard.x - dx * regard.z, dx * regard.x + dz * regard.z)}rad)`;
  $(id).lastElementChild.textContent = Math.round(Math.hypot(dx, dz)) + ' m';
}
function avancer(reel) {
  const dt = lenteur > 0 ? reel * 0.2 : reel; // les gros chocs ralentissent le temps
  lenteur -= reel;
  monde.gravity.set(0, -R.gravite, 0);
  // cannon-es applique le frottement par pas et non par seconde : sans ce PAS, tout colle au moindre contact
  monde.frictionGravity.set(0, -R.gravite * PAS, 0);
  if (cible.corps.mass !== R.masseCible) { cible.corps.mass = R.masseCible; cible.corps.updateMassProperties(); }
  monde.step(PAS, dt, 12);
  if (cible.morte && (cible.morte += dt) > 4) renaitre();
  for (const v of [moi, cible]) {
    v.auto.position.copy(v.corps.interpolatedPosition); v.auto.quaternion.copy(v.corps.interpolatedQuaternion);
    v.auto.updateMatrixWorld();
    v.vehicule.wheelInfos.forEach((r, i) => {
      v.roues[i].pivot.position.y = r.chassisConnectionPointLocal.y - r.suspensionLength;
      v.roues[i].pivot.rotation.y = r.steering; v.roues[i].axe.rotation.z = r.rotation;
    });
  }
  soleil.target.position.copy(auto.position);
  soleil.position.copy(auto.position).add(cible3.set(-14, 40, 12));
  compter(dt); animerZombies(dt); animerMorceaux(dt); animerEclats(dt); cadrer(reel); sonContinu();
  $('vitesse').textContent = Math.round(corps.velocity.length() * 3.6);
  viser('cible', cible.auto.position);
  $('jauge').style.width = cible.vie * 100 + '%';
}
let avantT = 0;
function image(t) {
  avancer(borne((t - avantT) / 1000, 0.001, 0.1)); avantT = t;
  rendu.render(scene, camera);
  requestAnimationFrame(image);
}
commencer();
$('message').hidden = true;
requestAnimationFrame(t => { avantT = t; image(t + 1); });
window.carnage = { avancer, placer, moi, cible, R, eclats, zombies, morceaux, toucher, partie, commencer, etat: () => ({ chocs, secousse, lenteur, etape }) }; // pour le contrôle
