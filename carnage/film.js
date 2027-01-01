// Le ralenti de fin de partie : on garde en mémoire où étaient les voitures, et on rejoue le plus beau crash. Les règles disent ce qui mérite d'être retenu (« filmer »), ici on note et on remontre.
import * as C from 'cannon-es';
import { brancher, borne, flamber, hasard, R, moi, monde, murs, partie, repousser, sol, voitures } from './regles.js';
import { calciner, refaire, couper } from './dessin.js';
import { jeter } from './particules.js';
import { bruitDeChoc } from './sons.js';

const AVANT = 1.1, APRES = 1.3, TOUR = 420, PAR = 8, TROUPE = 16; // secondes gardées de part et d'autre du choc ; images gardées ; nombres par voiture ; voitures au plus
const bobine = []; // les dernières images : { t, v: place, rotation et vie de chaque voiture, arrieres }
const vise = new C.Vec3();
let prise = null, film = null, cadre = 0; // le plus beau crash jusqu'ici ; ce qui passe à l'écran
function filmer(v, force) {
  if (partie.garage || !R.film || force < 16 || v.lieu.distanceTo(moi.lieu) > 45 || prise && force <= prise.force) return;
  prise = { force, v, t: monde.time, cap: Math.atan2(moi.corps.velocity.z, moi.corps.velocity.x), images: null };
}
function noter() { // à chaque image du jeu
  if (partie.garage || !partie.lancee) { bobine.length = 0; prise = null; return; }
  if (!R.film) return;
  if (!prise?.images) {
    const i = bobine.length >= TOUR || bobine[0]?.t < monde.time - AVANT - APRES - 0.3 ? bobine.shift() : { v: new Float32Array(TROUPE * PAR) };
    i.t = monde.time; i.n = voitures.length; i.arrieres = voitures.filter(v => v.arriere).map(v => [v, v.arriere.p.clone(), v.arriere.q.clone()]);
    voitures.forEach((v, k) => i.v.set([v.lieu.x, v.lieu.y, v.lieu.z, v.tourne.x, v.tourne.y, v.tourne.z, v.tourne.w, v.vie], k * PAR)); bobine.push(i);
    if (prise && monde.time > prise.t + APRES) garder();
  }
}
function garder() { prise.images = bobine.filter(i => i.t > prise.t - AVANT && i.t < prise.t + APRES); bobine.length = 0; }
function gene(angle) { // ce qui boucherait la vue, de ce côté-là, du début à la fin : un toit, une rampe, une passerelle, un mur
  const n = voitures.indexOf(prise.v) * PAR, { images } = prise; let total = 0;
  for (const i of [images[0], images[images.length >> 1], images.at(-1)]) for (let d = 1.5; d <= 8.5; d += 1) {
    const x = i.v[n] + Math.cos(angle) * d, z = i.v[n + 2] + Math.sin(angle) * d, y = i.v[n + 1] + 0.3 + 0.17 * d, p = new C.Vec3(x, y, z);
    for (const o of murs) repousser(o, p, 0.5, false);
    if (sol(x, z, Infinity) > y || Math.hypot(p.x - x, p.y - y, p.z - z) > 0.01) total++;
  }
  return total;
}
function projeter() { // rend vrai s'il y a quelque chose à montrer
  if (!prise || film) return false;
  if (!prise.images) garder();
  const { images } = prise; if (images.length < 12) return false;
  film = { images, t: images[0].t, fin: images.at(-1).t, i: 0, vies: voitures.map(v => [v.vie, v.morte, v.arriere]), eclat: false };
  partie.film = { centre: new C.Vec3(), angle: [1, -1, 0.7, -0.7, 1.3, -1.3, 0.4, -0.4, 1.7].map(k => prise.cap + k * Math.PI / 2 - 0.4).sort((a, b) => gene(a + 0.4) - gene(b + 0.4))[0] };
  for (const v of voitures) { v.morte = 0; v.arriere = null; refaire(v); }
  cadre = 0; passer(0); return true;
}
function passer(reel) { // avance le film ; rend le temps écoulé à l'image
  const ecart = film.t - prise.t, dt = reel * (Math.abs(ecart - 0.1) < 0.28 ? 0.16 : ecart < 0 ? 0.75 : 0.5);
  film.t += dt; if (film.t >= film.fin) { couperFilm(); return 0; }
  while (film.i < film.images.length - 2 && film.images[film.i + 1].t <= film.t) film.i++;
  const a = film.images[film.i], b = film.images[film.i + 1], k = borne((film.t - a.t) / (b.t - a.t || 1), 0, 1), q = new C.Quaternion();
  voitures.forEach((v, n) => {
    if (n >= a.n) { v.lieu.y = -60; return; } // elle n'était pas encore entrée en course
    const d = n * PAR, [x, y, z, qx, qy, qz, qw] = a.v.subarray(d, d + PAR), B = b.v.subarray(d, d + PAR), loin = Math.hypot(B[0] - x, B[2] - z) > 6; // replacée ailleurs : on ne la fait pas glisser
    v.lieu.set(x, y, z); v.tourne.set(qx, qy, qz, qw);
    if (!loin) { v.lieu.lerp(new C.Vec3(B[0], B[1], B[2]), k, v.lieu); v.tourne.slerp(q.set(B[3], B[4], B[5], B[6]), k, v.tourne); }
    v.tourne.vmult(C.Vec3.UNIT_X, v.avant); v.tourne.vmult(C.Vec3.UNIT_Y, v.haut); v.tourne.vmult(C.Vec3.UNIT_Z, v.droite);
    v.vie = a.v[d + 7];
    const arriere = a.arrieres.find(r => r[0] === v);
    if (v.vie <= 0 && !v.morte) { v.morte = 1; if (film.i) { flamber(v.lieu, 0.55); bruitDeChoc(0.9, 1.4); } calciner(v); if (arriere) couper(v); }
    if (arriere) { const suite = b.arrieres.find(r => r[0] === v) ?? arriere; v.arriere = { p: arriere[1].clone().lerp(suite[1], k), q: arriere[2].clone().slerp(suite[2], k) }; }
  });
  if (!film.eclat && film.t >= prise.t) { film.eclat = true; bruitDeChoc(1, 0.4, true); for (let i = 0; i < 30; i++) jeter(moi.lieu.vadd(prise.v.lieu).scale(0.5), [hasard(8), 3 + hasard(4), hasard(8)], i % 3 ? '#ffb02e' : prise.v.profil.couleur, i % 3 ? 0.1 : 0.22, 0.8); }
  const { centre } = partie.film, pres = moi.lieu.distanceTo(prise.v.lieu) < 9 ? 0.35 : 0; // la victime au centre, et moi dans l'image si je suis tout près
  prise.v.lieu.lerp(moi.lieu, pres, vise); centre.lerp(vise, cadre ? Math.min(1, reel * 6) : 1, centre); cadre++;
  partie.film.angle += reel * 0.22;
  return dt;
}
function couperFilm() { // fini, ou passé d'un toucher
  if (!film) return;
  film.vies.forEach(([vie, morte, arriere], n) => { const v = voitures[n]; if (morte && !v.morte) calciner(v); if (arriere && !v.moitie) couper(v); Object.assign(v, { vie, morte, arriere }); });
  film = prise = partie.film = null;
}
const enFilm = () => !!film;
brancher({ filmer });
export { noter, projeter, passer, couperFilm, enFilm };
