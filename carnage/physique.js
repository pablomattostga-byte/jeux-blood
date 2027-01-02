// Les vecteurs et les rotations que le dessin partage avec les règles, comme dans cannon-es 0.20.0.
// La physique elle-même est dans blood/physique.blood, réécrite d'après cannon-es : sa licence, en bas de page, vaut pour les deux.

// ---------- Vecteurs et rotations ----------
export class Vecteur {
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
  lerp(v, t, r = this) { const { x, y, z } = this; return r.set(x + (v.x - x) * t, y + (v.y - y) * t, z + (v.z - z) * t); }
}
export class Vec3 extends Vecteur {
  constructor(x = 0, y = 0, z = 0) { super(); this.x = x; this.y = y; this.z = z; }
}
Vec3.UNIT_X = new Vec3(1, 0, 0); Vec3.UNIT_Y = new Vec3(0, 1, 0); Vec3.UNIT_Z = new Vec3(0, 0, 1);
export class Rotation {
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
