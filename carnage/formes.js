// Les formes du jeu, calculées : tubes, tours, pavés aux arêtes adoucies, surfaces. Du calcul pur : ni Three.js, ni page, ni image.
// Une pièce : { p: points, n: normales, c: couleurs } par triangle, trois nombres par sommet ; couleur : '#rrggbb' ou (x, y, z) => '#rrggbb'.
const { sin, cos, PI, hypot, abs, min, max, sqrt, round } = Math;
export const mele = (a, b, k) => a + (b - a) * k, pas = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const deux = f => [f(1), f(-1)].flat();
const suite = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const alea = k => { const s = sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; // toujours pareil pour un même k

// ---------- Une grille de points devient une surface lisse ----------
// rangs[i][j] = [x, y, z] ; tourne : chaque rang se referme sur lui-même ; l'extérieur est à gauche de j quand i avance
export function nappe(rangs, c, { tourne = false, envers = false, teint } = {}) { // teint(i, j) : une couleur par point plutôt qu'une pour toutes
  const R = rangs.length, C = rangs[0].length, nor = rangs.map(l => l.map(() => [0, 0, 0])), faces = [];
  const ajoute = (A, B, D) => {
    const a = rangs[A[0]][A[1]], b = rangs[B[0]][B[1]], d = rangs[D[0]][D[1]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (hypot(...n) < 1e-9) return;
    faces.push([A, B, D]); for (const [i, j] of [A, B, D]) for (let k = 0; k < 3; k++) nor[i][j][k] += n[k];
  };
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < (tourne ? C : C - 1); j++) {
    const q = (j + 1) % C, A = [i, j], B = [i + 1, j], D = [i + 1, q], E = [i, q];
    if (envers) { ajoute(A, D, B); ajoute(A, E, D); } else { ajoute(A, B, D); ajoute(A, D, E); }
  }
  const cle = p => p.map(v => round(v * 2e3)).join(); // les points confondus (pôles) partagent leur normale
  rangs.forEach((l, i) => { const s = l.every(p => cle(p) === cle(l[0])); if (s) { const t = [0, 0, 0]; nor[i].forEach(n => n.forEach((v, k) => t[k] += v)); nor[i] = l.map(() => t); } });
  const o = { p: [], n: [], c }; if (teint) o.cs = [];
  for (const f of faces) for (const [i, j] of f) { const n = nor[i][j], l = hypot(...n) || 1; o.p.push(...rangs[i][j]); o.n.push(n[0] / l, n[1] / l, n[2] / l); if (teint) o.cs.push(teint(i, j)); }
  return o;
}
// un tube le long d'un chemin : [x, y, z, rayon, rayon2] ; creux(angle, i, t) retouche le rayon ; bouts : arrondis
export function tube(chemin, c, { n = 10, creux, bouts = 1, lisse = 1, teint } = {}) {
  let l = chemin.map(p => [p[0], p[1], p[2], p[3], p[4] ?? p[3]]);
  if (lisse > 1) l = courbe(l, lisse);
  const T = l.map((p, i) => { const a = l[max(0, i - 1)], b = l[min(l.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = hypot(...d) || 1; return d.map(v => v / m); });
  let u = abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const rangs = [], anneau = (p, t, k, r, s) => {
    const q = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = u.map((v, i) => v - q * t[i]); const m = hypot(...u); u = u.map(v => v / m);
    const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    rangs.push(suite(n, j => { const a = j / n * 2 * PI, e = r * (creux ? creux(a, k, k / (l.length - 1)) : 1), C = cos(a) * p[4] * e, S = sin(a) * p[3] * e; return [0, 1, 2].map(i => p[i] + t[i] * s + u[i] * C + w[i] * S); }));
  };
  const rond = bouts ? (n > 9 ? [0, 0.45, 0.85] : n > 5 ? [0, 0.75] : [0]) : [0];
  l.forEach((p, k) => {
    const t = T[k], bord = min(p[3], p[4]) * (typeof bouts === 'number' ? bouts : 1);
    if (!k) for (const r of rond) anneau(p, t, k, r, -bord * sqrt(1 - r * r));
    anneau(p, t, k, 1, 0);
    if (k === l.length - 1) for (const r of [...rond].reverse()) anneau(p, t, k, r, bord * sqrt(1 - r * r));
  });
  return nappe(rangs, c, { tourne: true, envers: true, teint });
}
export function courbe(l, n) { // des points de plus entre ceux donnés, en douceur
  const o = [];
  l.forEach((p, i) => {
    if (i === l.length - 1) return o.push(p);
    const a = l[max(0, i - 1)], b = l[i + 1], d = l[min(l.length - 1, i + 2)];
    for (let k = 0; k < n; k++) { const t = k / n; o.push(p.map((v, q) => 0.5 * (2 * v + (b[q] - a[q]) * t + (2 * a[q] - 5 * v + 4 * b[q] - d[q]) * t * t + (3 * v - a[q] - 3 * b[q] + d[q]) * t ** 3))); }
  });
  return o;
}
// une pièce de tour : profil [rayon, hauteur] de bas en haut ; un point répété fait une arête vive
export function tour(profil, c, { n = 16, x = 0, y = 0, z = 0, axe = 'y', creux } = {}) {
  const bouts = [], o = { p: [], n: [], c };
  let bande = [];
  for (const q of profil) { if (bande.length && hypot(q[0] - bande.at(-1)[0], q[1] - bande.at(-1)[1]) < 1e-6) { bouts.push(bande); bande = []; } bande.push(q); }
  bouts.push(bande);
  const mets = (r, h, a) => { const A = r * cos(a), B = r * sin(a); return axe === 'y' ? [x + A, y + h, z - B] : axe === 'x' ? [x + h, y + A, z + B] : [x + A, y + B, z + h]; };
  for (const b of bouts) if (b.length > 1) { const q = nappe(b.map(([r, h]) => suite(n, j => { const a = j / n * 2 * PI; return mets(r * (creux ? creux(a, h) : 1), h, a); })), c, { tourne: true, envers: true }); o.p.push(...q.p); o.n.push(...q.n); }
  return o;
}
export const boule = (x, y, z, rx, ry, rz, c, { n = 10, m = 6, creux } = {}) => nappe(suite(m + 1, i => { const a = -PI / 2 + PI * i / m; return suite(n, j => { const b = j / n * 2 * PI, k = creux ? creux(b, a) : 1; return [x + cos(a) * cos(b) * rx * k, y + sin(a) * ry * k, z - cos(a) * sin(b) * rz * k]; }); }), c, { tourne: true, envers: true });
// un pavé aux arêtes adoucies, au même format que les blocs de monde.js : longueur, hauteur, épaisseur, x, y, z, couleur, angle, cap ; r : le rayon des arêtes
export function pave([l, h, e, x, y, z, c, a = 0, cap = 0], r = min(0.06, min(l, h, e) * 0.22)) { // r = 0 : arêtes vives, quatre fois moins de triangles
  const d = [l / 2, h / 2, e / 2], o = { p: [], n: [], c }, ca = cos(a), sa = sin(a), cc = cos(cap), sc = sin(cap);
  const coin = (s, k) => [s.map((v, i) => v * (i === k ? d[i] : d[i] - r)), [0, 1, 2].map(i => i === k ? s[i] : 0)];
  const poser = (...t) => {
    const [A, B, C] = t.map(q => q[0]), u = [0, 1, 2].map(i => B[i] - A[i]), v = [0, 1, 2].map(i => C[i] - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * (A[0] + B[0] + C[0]) + n[1] * (A[1] + B[1] + C[1]) + n[2] * (A[2] + B[2] + C[2]) < 0) t = [t[0], t[2], t[1]];
    for (const [p, m] of t) for (const [q, L, X, Y, Z] of [[p, o.p, x, y, z], [m, o.n, 0, 0, 0]]) { const X1 = q[0] * cc + q[2] * sc, Z1 = -q[0] * sc + q[2] * cc; L.push(X1 * ca - q[1] * sa + X, X1 * sa + q[1] * ca + Y, Z1 + Z); }
  };
  const S = [1, -1];
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3, j = (k + 2) % 3, s = (a, b, c) => { const t = []; t[k] = a; t[i] = b; t[j] = c; return t; };
    for (const q of S) { const P = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([b, c]) => coin(s(q, b, c), k)); poser(P[0], P[1], P[2]); poser(P[0], P[2], P[3]); }
    if (r) for (const b of S) for (const c of S) { const A = coin(s(1, b, c), i), B = coin(s(-1, b, c), i), C = coin(s(-1, b, c), j), D = coin(s(1, b, c), j); poser(A, B, C); poser(A, C, D); } // l'arête le long de k
  }
  if (r) for (const b of S) for (const c of S) for (const q of S) { const t = [b, c, q]; poser(coin(t, 0), coin(t, 1), coin(t, 2)); }
  return o;
}
// un contour plat (x, y), épaissi de z0 à z1 ; le contour doit être convexe ou presque (éventail depuis son milieu)
export function decoupe(points, z0, z1, c, { plier = (x, y, z) => [x, y, z], centre } = {}) {
  const n = points.length, M = centre ?? [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n], o = { p: [], n: [], c };
  const aire = points.reduce((s, p, i) => { const q = points[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), P = aire < 0 ? [...points].reverse() : points;
  const mets = (A, B, C) => { const u = A.map((v, i) => B[i] - v), v = A.map((w, i) => C[i] - w), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...m) || 1; o.p.push(...A, ...B, ...C); for (let i = 0; i < 3; i++) o.n.push(m[0] / l, m[1] / l, m[2] / l); };
  const s = plier(0, 0, 1)[2] < plier(0, 0, 0)[2], t = (A, B, C) => s ? mets(A, C, B) : mets(A, B, C); // un côté en miroir se retourne
  P.forEach((p, i) => { const q = P[(i + 1) % n], f = (a, z) => plier(a[0], a[1], z); t(f(M, z1), f(p, z1), f(q, z1)); t(f(M, z0), f(q, z0), f(p, z0)); t(f(p, z0), f(q, z0), f(q, z1)); t(f(p, z0), f(q, z1), f(p, z1)); });
  return o;
}
// déplace une pièce : rot autour de z (a), de y (cap), de x (r), puis échelle et décalage
export function place(piece, { x = 0, y = 0, z = 0, a = 0, cap = 0, r = 0, k = 1, c } = {}) {
  const f = ([X, Y, Z]) => { let t = Y * cos(r) - Z * sin(r); Z = Y * sin(r) + Z * cos(r); Y = t; t = X * cos(a) - Y * sin(a); Y = X * sin(a) + Y * cos(a); X = t; return [X * cos(cap) + Z * sin(cap), Y, -X * sin(cap) + Z * cos(cap)]; };
  const o = { ...piece, p: [], n: [], c: c ?? piece.c };
  for (let i = 0; i < piece.p.length; i += 3) { const p = f(piece.p.slice(i, i + 3)), n = f(piece.n.slice(i, i + 3)); o.p.push(p[0] * k + x, p[1] * k + y, p[2] * k + z); o.n.push(...n); }
  return o;
}
// une plaque posée sur une surface S(u, v) => [x, y, z], décollée de « saillie » vers l'extérieur
export function plaque(S, u0, u1, v0, v1, c, { nu = 4, nv = 2, saillie = 0.012, envers = false } = {}) {
  const rangs = suite(nu + 1, i => suite(nv + 1, j => S(mele(u0, u1, i / nu), mele(v0, v1, j / nv))));
  const q = nappe(rangs, c, { envers }); for (let i = 0; i < q.p.length; i++) q.p[i] += q.n[i] * saillie;
  return q;
}

// ---------- Fondre des pièces en un seul modèle, sommets partagés ----------
// attribut(x, y, z, piece) => nombres ajoutés à chaque sommet (rangés dans « plus »)
export function fondre(pieces, attribut) {
  const pos = [], nor = [], col = [], plus = [], index = [], vus = new Map(), teintes = new Map();
  const teinte = c => teintes.get(c) ?? (teintes.set(c, [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })), teintes.get(c));
  for (const b of pieces.flat(9).length ? aplatir(pieces) : []) for (let i = 0; i < b.p.length; i += 3) {
    const x = b.p[i], y = b.p[i + 1], z = b.p[i + 2], c = b.cs ? b.cs[i / 3] : typeof b.c === 'function' ? b.c(x, y, z) : b.c, e = attribut ? attribut(x, y, z, b, c) : [];
    const cle = `${round(x * 2e3)},${round(y * 2e3)},${round(z * 2e3)},${round(b.n[i] * 40)},${round(b.n[i + 1] * 40)},${round(b.n[i + 2] * 40)},${c},${e}`;
    let k = vus.get(cle);
    if (k === undefined) { vus.set(cle, k = vus.size); pos.push(x, y, z); nor.push(b.n[i], b.n[i + 1], b.n[i + 2]); col.push(...teinte(c)); plus.push(...e); }
    index.push(k);
  }
  return { pos, nor, col, plus, index };
}
const aplatir = l => l.flatMap(b => !b ? [] : b.p ? [b] : typeof b[6] === 'string' ? [pave(b)] : aplatir(b)); // listes de pièces et blocs de monde.js mêlés
