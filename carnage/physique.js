// La physique en Blood (blood/physique.blood), sous les mêmes noms que cannon-es : le jeu peut prendre l'une ou l'autre.
// Réécriture de ce dont le jeu se sert dans cannon-es 0.20.0 : sa licence est en bas de page. Aucune règle ici. Les corps vivent dans la mémoire de Blood ; `corps.position.x` les lit et les écrit sur place.
import { MODULE } from './pont.js';

// Sa mémoire à lui : il n'y réserve rien en route, elle ne déménage donc jamais
const B = (await WebAssembly.instantiate(MODULE)).exports;
B.__wasm_call_ctors?.();
const PLACES = 2048, PAR_CORPS = 9, CONTACTS = 2048, COTE = 161;
const essai = B.blood_alloc(64, 16) >>> 0;
B.carnage_monde_tailles(essai, 5);
const [TAILLE, CORPS, FORME, CONTACT, VEHICULE] = [...new Uint32Array(B.memory.buffer, essai, 5)];
const M = B.blood_alloc(TAILLE, 16) >>> 0; new Uint8Array(B.memory.buffer, M, TAILLE).fill(0);
const ORDRE = M + 8, LES_CORPS = ORDRE + PLACES * 4, FORMES = LES_CORPS + PLACES * CORPS, LES_CONTACTS = FORMES + PLACES * PAR_CORPS * FORME + 8, VEHICULES = LES_CONTACTS + CONTACTS * CONTACT, NIVEAUX = VEHICULES + 32 * VEHICULE;
const nombres = (adresse, n) => new Float64Array(B.memory.buffer, adresse, n), nbCorps = new Uint32Array(B.memory.buffer, M, 1), ordre = new Uint32Array(B.memory.buffer, ORDRE, PLACES);
const contacts = nombres(LES_CONTACTS, CONTACTS * CONTACT / 8);

// ---------- Vecteurs et rotations ----------
class Vecteur {
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  setZero() { return this.set(0, 0, 0); }
  copy(v) { return this.set(v.x, v.y, v.z); }
  clone() { return new Vec3(this.x, this.y, this.z); }
  vadd(v, r) { const x = this.x + v.x, y = this.y + v.y, z = this.z + v.z; return r ? void r.set(x, y, z) : new Vec3(x, y, z); }
  vsub(v, r) { const x = this.x - v.x, y = this.y - v.y, z = this.z - v.z; return r ? void r.set(x, y, z) : new Vec3(x, y, z); }
  scale(k, r = new Vec3()) { return r.set(k * this.x, k * this.y, k * this.z); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  cross(v, r = new Vec3()) { const { x, y, z } = this, a = v.x, b = v.y, c = v.z; return r.set(y * c - z * b, z * a - x * c, x * b - y * a); }
  length() { return Math.sqrt(this.dot(this)); }
  lengthSquared() { return this.dot(this); }
  normalize() { const n = this.length(), k = n > 0 ? 1 / n : 0; this.set(this.x * k, this.y * k, this.z * k); return n; }
  distanceTo(v) { const x = v.x - this.x, y = v.y - this.y, z = v.z - this.z; return Math.sqrt(x * x + y * y + z * z); }
  distanceSquared(v) { const x = v.x - this.x, y = v.y - this.y, z = v.z - this.z; return x * x + y * y + z * z; }
  lerp(v, t, r) { const { x, y, z } = this; r.set(x + (v.x - x) * t, y + (v.y - y) * t, z + (v.z - z) * t); }
}
export class Vec3 extends Vecteur {
  constructor(x = 0, y = 0, z = 0) { super(); this.x = x; this.y = y; this.z = z; }
}
Vec3.UNIT_X = new Vec3(1, 0, 0); Vec3.UNIT_Y = new Vec3(0, 1, 0); Vec3.UNIT_Z = new Vec3(0, 0, 1);
class Rotation {
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
  copy(q) { return this.set(q.x, q.y, q.z, q.w); }
  clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  setFromAxisAngle(v, angle) { const s = Math.sin(angle * 0.5); return this.set(v.x * s, v.y * s, v.z * s, Math.cos(angle * 0.5)); }
  setFromEuler(x, y, z) {
    const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2);
    return this.set(d * b * c + a * e * f, a * e * c - d * b * f, a * b * f + d * e * c, a * b * c - d * e * f);
  }
  mult(q, r = new Quaternion()) {
    const { x, y, z, w } = this, a = q.x, b = q.y, c = q.z, d = q.w;
    return r.set(x * d + w * a + y * c - z * b, y * d + w * b + z * a - x * c, z * d + w * c + x * b - y * a, w * d - x * a - y * b - z * c);
  }
  vmult(v, r = new Vec3()) {
    const { x, y, z, w } = this, a = v.x, b = v.y, c = v.z, ix = w * a + y * c - z * b, iy = w * b + z * a - x * c, iz = w * c + x * b - y * a, iw = -x * a - y * b - z * c;
    return r.set(ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x);
  }
  slerp(q, t, r = new Quaternion()) {
    const { x, y, z, w } = this; let { x: a, y: b, z: c, w: d } = q, cosinus = x * a + y * b + z * c + w * d, k = 1 - t, l = t;
    if (cosinus < 0) { cosinus = -cosinus; a = -a; b = -b; c = -c; d = -d; }
    if (1 - cosinus > 0.000001) { const angle = Math.acos(cosinus), s = Math.sin(angle); k = Math.sin((1 - t) * angle) / s; l = Math.sin(t * angle) / s; }
    return r.set(k * x + l * a, k * y + l * b, k * z + l * c, k * w + l * d);
  }
}
export class Quaternion extends Rotation {
  constructor(x = 0, y = 0, z = 0, w = 1) { super(); this.x = x; this.y = y; this.z = z; this.w = w; }
}
// Les mêmes, mais rangés dans `s`, les nombres d'un corps ou d'une roue, à partir du rang `i`
const coordonnees = (classe, noms) => noms.forEach((nom, k) => Object.defineProperty(classe.prototype, nom, { get() { return this.de.s[this.i + k]; }, set(x) { this.de.s[this.i + k] = x; } }));
class VueVecteur extends Vecteur { constructor(de, i) { super(); this.de = de; this.i = i; } }
class VueRotation extends Rotation { constructor(de, i) { super(); this.de = de; this.i = i; } }
coordonnees(VueVecteur, ['x', 'y', 'z']); coordonnees(VueRotation, ['x', 'y', 'z', 'w']);
const nommer = (classe, noms) => { for (const nom in noms) { const i = noms[nom]; Object.defineProperty(classe.prototype, nom, { get() { return this.s[i]; }, set(x) { this.s[i] = x; } }); } };

// ---------- Les corps ----------
export class AABB {
  constructor(bas = new Vec3(), haut = new Vec3()) { this.lowerBound = bas; this.upperBound = haut; }
  overlaps({ lowerBound: l, upperBound: u }) {
    const a = this.lowerBound, b = this.upperBound;
    return l.x <= b.x && a.x <= u.x && l.y <= b.y && a.y <= u.y && l.z <= b.z && a.z <= u.z;
  }
}
class Forme {
  constructor() { this.body = null; this.groupe = 1; this.masque = -1; }
  prevenir() { if (this.body?.place >= 0) this.body.decrire(this.body.place); }
  get collisionFilterGroup() { return this.groupe; }
  set collisionFilterGroup(n) { this.groupe = n; this.prevenir(); }
  get collisionFilterMask() { return this.masque; }
  set collisionFilterMask(n) { this.masque = n; this.prevenir(); }
}
export class Box extends Forme { constructor(demi) { super(); this.halfExtents = demi; } }
export class Heightfield extends Forme {
  constructor(data, { elementSize }) {
    super(); this.data = data; const tout = data.flat();
    this.minValue = tout.reduce((a, b) => Math.min(a, b)); this.maxValue = tout.reduce((a, b) => Math.max(a, b));
    this.boundingSphereRadius = new Vec3(data.length * elementSize, data[0].length * elementSize, Math.max(Math.abs(this.maxValue), Math.abs(this.minValue))).length();
  }
}
// Le rang de chaque nombre, comme dans `Corps`
const LIEU = 0, POSE = 3, VITESSE = 7, ROTATION = 10, LIEU_AVANT = 13, POSE_AVANT = 16, LIEU_VU = 20, POSE_VUE = 23, MASSE = 27, GENRE = 41, PEUT_DORMIR = 43, LIM_VITESSE = 44, LIM_TEMPS = 45, DEPUIS = 46, GARDE_V = 47, GARDE_W = 48, BAS = 49, HAUT = 52, GROUPE = 57, MASQUE = 58, NOM = 62, NB_FORMES = 63, RELIEF = 64, ETABLI = 0;
const libres = Array.from({ length: PLACES - 1 }, (_, i) => PLACES - 1 - i), occupants = []; // la place 0 sert d'établi aux corps hors du monde
let noms = 0;
export class Body {
  constructor({ mass = 0, type, shape, allowSleep = true, sleepSpeedLimit = 0.1, sleepTimeLimit = 1, linearDamping = 0.01, angularDamping = 0.01 } = {}) {
    const s = this.s = new Float64Array(CORPS / 8);
    this.id = noms++; this.index = -1; this.place = -1; this.world = null; this.ecoutes = [];
    this.shapes = []; this.shapeOffsets = []; this.shapeOrientations = [];
    this.linearDamping = linearDamping; this.angularDamping = angularDamping;
    this.position = new VueVecteur(this, LIEU); this.quaternion = new VueRotation(this, POSE); this.velocity = new VueVecteur(this, VITESSE); this.angularVelocity = new VueVecteur(this, ROTATION);
    this.previousPosition = new VueVecteur(this, LIEU_AVANT); this.previousQuaternion = new VueRotation(this, POSE_AVANT);
    this.interpolatedPosition = new VueVecteur(this, LIEU_VU); this.interpolatedQuaternion = new VueRotation(this, POSE_VUE);
    this.aabb = new AABB(new VueVecteur(this, BAS), new VueVecteur(this, HAUT));
    s[POSE + 3] = s[POSE_AVANT + 3] = s[POSE_VUE + 3] = 1;
    s[MASSE] = mass; s[GENRE] = type ?? (mass > 0 ? Body.DYNAMIC : Body.STATIC);
    s[PEUT_DORMIR] = +allowSleep; s[LIM_VITESSE] = sleepSpeedLimit; s[LIM_TEMPS] = sleepTimeLimit; s[GROUPE] = 1; s[MASQUE] = -1; s[NOM] = this.id;
    this.aabbNeedsUpdate = true;
    if (shape) this.addShape(shape); else this.updateMassProperties();
  }
  get dalle() { return this.s[60] === 1; } set dalle(oui) { this.s[60] = +oui; }
  get pres() { return this.s[59] === 1; } set pres(oui) { this.s[59] = +oui; }
  get aabbNeedsUpdate() { return this.s[55] === 1; } set aabbNeedsUpdate(oui) { this.s[55] = +oui; }
  decrire(i) { // ses formes, à la place i
    this.shapes.forEach((f, k) => {
      const o = this.shapeOffsets[k], q = this.shapeOrientations[k], d = f.halfExtents ?? Vec3.UNIT_X;
      nombres(FORMES + (i * PAR_CORPS + k) * FORME, 13).set([d.x, d.y, d.z, o.x, o.y, o.z, q.x, q.y, q.z, q.w, f.boundingSphereRadius ?? 0, f.groupe, f.masque]);
    });
    B.carnage_former(M, i);
  }
  confier(faire) { // à Blood ; hors du monde, il passe par l'établi
    if (this.place >= 0) return faire(M, this.place);
    const etabli = nombres(LES_CORPS, CORPS / 8);
    etabli.set(this.s); this.decrire(ETABLI); faire(M, ETABLI); this.s.set(etabli);
  }
  refaire() {
    this.s[NB_FORMES] = this.shapes.length; this.s[RELIEF] = +(this.shapes[0] instanceof Heightfield);
    if (this.place >= 0) this.decrire(this.place);
    this.confier(B.carnage_peser); this.aabbNeedsUpdate = true;
  }
  updateMassProperties() { this.confier(B.carnage_peser); }
  updateAABB() { this.confier(B.carnage_encadrer); }
  addShape(f, lieu = new Vec3(), pose = new Quaternion()) {
    if (this.shapes.length === PAR_CORPS) throw new Error('trop de formes pour un corps');
    this.shapes.push(f); this.shapeOffsets.push(lieu.clone()); this.shapeOrientations.push(pose.clone()); f.body = this; this.refaire(); return this;
  }
  removeShape(f) {
    const k = this.shapes.indexOf(f); if (k < 0) return this;
    for (const l of [this.shapes, this.shapeOffsets, this.shapeOrientations]) l.splice(k, 1);
    f.body = null; this.refaire(); return this;
  }
  wakeUp() { this.sleepState = Body.AWAKE; this.s[61] = 0; }
  sleep() { this.sleepState = Body.SLEEPING; this.velocity.setZero(); this.angularVelocity.setZero(); this.s[61] = 0; }
  vectorToWorldFrame(v, r) { return this.quaternion.vmult(v, r); }
  getVelocityAtWorldPoint(p, r = new Vec3()) { this.angularVelocity.cross(p.vsub(this.position), r); return r.set(this.velocity.x + r.x, this.velocity.y + r.y, this.velocity.z + r.z); }
  applyImpulse(coup, ou) {
    if (this.type !== Body.DYNAMIC) return;
    if (this.sleepState === Body.SLEEPING) this.wakeUp();
    const { s } = this, t = ou.cross(coup); let { x, y, z } = coup;
    x *= s[28]; y *= s[28]; z *= s[28]; s[VITESSE] += x; s[VITESSE + 1] += y; s[VITESSE + 2] += z;
    for (let l = 0; l < 3; l++) s[ROTATION + l] += s[32 + l * 3] * t.x + s[33 + l * 3] * t.y + s[34 + l * 3] * t.z;
  }
  addEventListener(nom, f) { if (nom === 'collide') this.ecoutes.push(f); }
}
Object.assign(Body, { DYNAMIC: 1, STATIC: 2, KINEMATIC: 4, AWAKE: 0, SLEEPY: 1, SLEEPING: 2 });
nommer(Body, { mass: MASSE, invMass: 28, type: GENRE, sleepState: 42, sleepSpeedLimit: LIM_VITESSE, collisionFilterGroup: GROUPE, collisionFilterMask: MASQUE, boundingRadius: 56 });

// ---------- Les contacts, tels que le jeu les lit ----------
class Contact {
  constructor(k) { const c = contacts.subarray(k * CONTACT / 8); this.bi = occupants[c[0]]; this.bj = occupants[c[1]]; this.ri = new Vec3(c[2], c[3], c[4]); this.rj = new Vec3(c[5], c[6], c[7]); this.ni = new Vec3(c[8], c[9], c[10]); }
  getImpactVelocityAlongNormal() {
    const { bi, bj } = this;
    return this.ni.dot(bi.getVelocityAtWorldPoint(bi.position.vadd(this.ri)).vsub(bj.getVelocityAtWorldPoint(bj.position.vadd(this.rj))));
  }
}

// ---------- Le monde : il n'y en a qu'un ----------
export class ObjectCollisionMatrix {} // celle de Blood suffit
export class World {
  constructor() {
    Object.assign(this, { time: 0, dt: -1, accumulator: 0, allowSleep: false, gravity: new Vec3(), frictionGravity: null, defaultContactMaterial: { friction: 0.3, restitution: 0 }, bodies: [], broadphase: {}, avant: [], apres: [], nbContacts: 0, lus: null });
  }
  get contacts() { return this.lus ??= Array.from({ length: this.nbContacts }, (_, k) => new Contact(k)); }
  addEventListener(nom, f) { (nom === 'preStep' ? this.avant : this.apres).push(f); }
  removeEventListener(nom, f) { const l = nom === 'preStep' ? this.avant : this.apres, k = l.indexOf(f); if (k >= 0) l.splice(k, 1); }
  addBody(b) {
    if (b.world) return;
    if (!libres.length) throw new Error('trop de corps');
    const prive = b.s, i = b.place = libres.pop(); occupants[i] = b;
    b.s = nombres(LES_CORPS + i * CORPS, CORPS / 8); b.s.set(prive); b.decrire(i);
    b.s[DEPUIS] = this.time; b.world = this; b.index = this.bodies.length; this.bodies.push(b); ordre[b.index] = i; nbCorps[0] = this.bodies.length;
    b.regle = 0;
    const sol = b.shapes[0];
    if (sol instanceof Heightfield) { const n = nombres(NIVEAUX, COTE * COTE + 1); sol.data.forEach((l, k) => n.set(l, k * COTE)); n[COTE * COTE] = sol.minValue; B.carnage_oublier(M); }
  }
  removeBody(b) {
    if (b.world !== this) return;
    void this.contacts; // ceux du dernier pas le nomment peut-être encore
    b.s = b.s.slice(); occupants[b.place] = undefined; libres.push(b.place); b.place = -1; b.world = null; b.pres = false;
    this.bodies.splice(b.index, 1); this.bodies.forEach((a, k) => { a.index = k; ordre[k] = a.place; }); nbCorps[0] = this.bodies.length; b.index = -1;
  }
  step(dt, ecoule, maxi) {
    this.accumulator += ecoule; const debut = performance.now();
    for (let n = 0; this.accumulator >= dt && n < maxi; n++) {
      this.pas(dt); this.accumulator -= dt;
      if (performance.now() - debut > dt * 1000) break;
    }
    this.accumulator %= dt;
    B.carnage_situer(M, this.accumulator / dt); this.time += ecoule;
  }
  pas(dt) {
    if (dt !== this.dt) { this.dt = dt; for (const b of this.bodies) b.regle = 0; }
    for (const b of this.bodies) if (!b.regle) { b.s[GARDE_V] = Math.pow(1 - b.linearDamping, dt); b.s[GARDE_W] = Math.pow(1 - b.angularDamping, dt); b.regle = 1; }
    const poids = this.gravity.y;
    const n = this.nbContacts = B.carnage_chercher(M); this.lus = null;
    for (let k = 0; k < n; k++) {
      if (!contacts[k * CONTACT / 8 + 11]) continue;
      const a = occupants[contacts[k * CONTACT / 8]], b = occupants[contacts[k * CONTACT / 8 + 1]]; if (!a.ecoutes.length && !b.ecoutes.length) continue;
      const contact = new Contact(k);
      for (const f of a.ecoutes) f({ body: b, contact });
      for (const f of b.ecoutes) f({ body: a, contact });
    }
    B.carnage_repondre(M, poids, this.defaultContactMaterial.friction * (this.frictionGravity ?? this.gravity).length(), this.defaultContactMaterial.restitution, dt);
    for (const f of this.avant) f();
    B.carnage_avancer(M, poids, dt);
    for (const f of this.apres) f();
    if (this.allowSleep) B.carnage_bercer(M, this.time);
  }
}

// ---------- Les voitures ----------
const PAR_ROUE = (VEHICULE / 8 - 1) / 4, LIBRE = PAR_ROUE - 1; // la vitesse à vide est le dernier nombre de `Roue`
class Roue {
  constructor(s, o) {
    this.s = s;
    this.chassisConnectionPointLocal = new VueVecteur(this, 0).copy(o.chassisConnectionPointLocal);
    const normale = new VueVecteur(this, 18); this.raycastResult = { get body() { return s[17] < 0 ? null : occupants[s[17]]; }, hitNormalWorld: normale, hitPointWorld: new VueVecteur(this, 21) };
    this.worldTransform = { position: new VueVecteur(this, 24), quaternion: new VueRotation(this, 27) };
    Object.assign(this, { frictionSlip: 10.5, rollInfluence: 0.01, suspensionStiffness: 100, dampingCompression: 10, dampingRelaxation: 10, radius: o.radius });
    s[12] = o.suspensionRestLength; s[13] = o.maxSuspensionTravel; s[17] = -1; s[30] = 1;
    s[LIBRE] = o.customSlidingRotationalSpeed;
  }
}
nommer(Roue, { steering: 3, engineForce: 4, brake: 5, frictionSlip: 6, rollInfluence: 7, suspensionStiffness: 8, dampingCompression: 9, dampingRelaxation: 10, radius: 11, rotation: 14, suspensionLength: 16 });
let vehicules = 0;
export class RaycastVehicle {
  constructor({ chassisBody }) { this.chassisBody = chassisBody; this.rang = vehicules++; if (this.rang > 31) throw new Error('trop de voitures'); this.s = nombres(VEHICULES + this.rang * VEHICULE, VEHICULE / 8); this.wheelInfos = []; this.rouler = () => B.carnage_rouler(M, this.rang, this.world.dt); }
  addWheel(o) { const i = 1 + this.wheelInfos.length * PAR_ROUE; this.wheelInfos.push(new Roue(this.s.subarray(i, i + PAR_ROUE), o)); }
  addToWorld(monde) { monde.addBody(this.chassisBody); this.s[0] = this.chassisBody.place; monde.addEventListener('preStep', this.rouler); this.world = monde; }
  removeFromWorld(monde) { monde.removeBody(this.chassisBody); monde.removeEventListener('preStep', this.rouler); this.world = null; }
}

/*
 * Copyright (c) 2015 cannon.js Authors
 *
 * Permission is hereby granted, free of charge, to any person
 * obtaining a copy of this software and associated documentation
 * files (the "Software"), to deal in the Software without
 * restriction, including without limitation the rights to use, copy,
 * modify, merge, publish, distribute, sublicense, and/or sell copies
 * of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 * LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
 * OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
 * WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
