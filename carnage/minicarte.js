// La minicarte : les routes et les adversaires autour de moi, le haut de la carte dans le sens où l'on regarde.
import { R, carte, route, pistes, moi, rivaux, boss, convoi, objets, partie } from './regles.js';
import { regard } from './dessin.js';

const toile = document.getElementById('minicarte'), t = toile.getContext('2d');
const PAR_METRE = 0.75, fond = document.createElement('canvas'), f = fond.getContext('2d'); // le circuit, dessiné une seule fois
let dessinee = null, milieu = 0, tard = 0;

function tracer(points, large, couleur, boucle) {
  f.beginPath(); for (const p of points) f.lineTo(p.x, p.z);
  if (boucle) f.closePath();
  f.lineWidth = large; f.strokeStyle = couleur; f.stroke();
}
function preparer() {
  dessinee = carte; milieu = (Math.max(...route.map(p => Math.hypot(p.x, p.z)), carte.arene ?? 0) + 60);
  fond.width = fond.height = Math.ceil(milieu * 2 * PAR_METRE); f.setTransform(PAR_METRE, 0, 0, PAR_METRE, milieu * PAR_METRE, milieu * PAR_METRE); f.lineJoin = f.lineCap = 'round';
  for (const b of carte.bassins) { f.beginPath(); f.arc(b.x, b.z, b.r, 0, 7); f.fillStyle = '#3fb4e6b0'; f.fill(); }
  const { lieu } = carte; if (lieu) { f.beginPath(); f.arc(lieu.x, lieu.z, lieu.r, 0, 7); f.fillStyle = lieu.carte; f.fill(); }
  if (carte.arene) { f.beginPath(); f.arc(0, 0, carte.arene, 0, 7); f.lineWidth = 7; f.strokeStyle = '#fff'; f.stroke(); return; }
  for (const p of pistes) if (p.chemin || carte.ville) tracer(p.points, 7, '#ffffff80');
  tracer(route, 20, '#1c1a19', true); tracer(route, 13, '#fff', true);
}
let reperes = [], relus = 0;
const nids = () => { const t = performance.now(); if (t > relus) { relus = t + 1000; reperes = objets.filter(o => o.nom === 'nid'); } return reperes.filter(o => !o.casse); };
export function situer() { // une vingtaine de fois par seconde suffit
  const maintenant = performance.now(); if (toile.hidden !== !R.minicarte) toile.hidden = !R.minicarte;
  if (!R.minicarte || maintenant < tard) return;
  tard = maintenant + 45; if (dessinee !== carte) preparer();
  const cote = Math.round(toile.clientWidth * Math.min(2, devicePixelRatio)); if (!cote) return;
  if (toile.width !== cote) toile.width = toile.height = cote;
  const r = cote / 2, k = r / R.porteeCarte, { x, z } = moi.lieu, tour = -Math.PI / 2 - Math.atan2(regard.z, regard.x), c = Math.cos(tour), s = Math.sin(tour);
  t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, cote, cote); t.save();
  t.beginPath(); t.arc(r, r, r, 0, 7); t.fillStyle = '#1c1a1959'; t.fill(); t.clip();
  t.translate(r, r); t.rotate(tour); t.scale(k / PAR_METRE, k / PAR_METRE); t.drawImage(fond, -(x + milieu) * PAR_METRE, -(z + milieu) * PAR_METRE); t.restore();
  if (partie.mission?.type === 'boss') { const { lieu } = carte, dx = lieu.x - x, dz = lieu.z - z; t.beginPath(); t.arc(r + (dx * c - dz * s) * k, r + (dx * s + dz * c) * k, lieu.r * k, 0, 7); t.lineWidth = cote * 0.03; t.strokeStyle = '#fff'; t.stroke(); } // la clôture
  for (const v of rivaux) {
    if (v.vaincu || v.absente) continue;
    const dx = v.lieu.x - x, dz = v.lieu.z - z, tete = v === partie.meneur, loin = Math.hypot(dx, dz) * k, bord = r - cote * 0.05;
    if (loin > bord && !tete) continue;
    const m = tete ? Math.min(1, bord / loin) * k : k; // celui qui mène la course reste au bord de la carte, même loin
    t.beginPath(); t.arc(r + (dx * c - dz * s) * m, r + (dx * s + dz * c) * m, cote * (tete ? 0.05 : 0.04), 0, 7);
    t.fillStyle = v.type.couleur; t.fill(); t.lineWidth = cote * (tete ? 0.028 : 0.016); t.strokeStyle = tete ? '#ffd23e' : '#1c1a19'; t.stroke();
  }
  if (boss.debout) { // énorme, et toujours montré
    const dx = boss.lieu.x - x, dz = boss.lieu.z - z, loin = Math.hypot(dx, dz) * k, m = Math.min(1, r * 0.88 / loin) * k;
    t.beginPath(); t.arc(r + (dx * c - dz * s) * m, r + (dx * s + dz * c) * m, cote * 0.085, 0, 7); t.fillStyle = '#e0301e'; t.fill(); t.lineWidth = cote * 0.025; t.strokeStyle = '#1c1a19'; t.stroke();
  }
  const poser = (px, pz, toujours, trace) => { const dx = px - x, dz = pz - z, loin = Math.hypot(dx, dz) * k; if (loin > r * 0.9 && !toujours) return; const m = Math.min(1, r * 0.88 / loin) * k; t.beginPath(); trace(r + (dx * c - dz * s) * m, r + (dx * s + dz * c) * m); t.fill(); t.lineWidth = cote * 0.018; t.strokeStyle = '#1c1a19'; t.stroke(); };
  const e = cote * 0.05, losange = (u, v) => { t.moveTo(u, v - e * 1.3); t.lineTo(u + e * 1.3, v); t.lineTo(u, v + e * 1.3); t.lineTo(u - e * 1.3, v); t.closePath(); }, carre = (u, v) => t.rect(u - e, v - e, 2 * e, 2 * e);
  t.fillStyle = '#7fc23a'; for (const o of nids()) poser(o.x, o.z, false, (u, v) => t.arc(u, v, e * 0.8, 0, 7)); // l'intérieur de la carte : nids en vert ; convoi en carré jaune et caisse larguée en losange rose, montrés même de loin
  if (convoi.roule) { t.fillStyle = '#ffc21f'; poser(convoi.lieu.x, convoi.lieu.z, true, carre); }
  if (convoi.largue) { t.fillStyle = '#ff4fd8'; poser(convoi.cx, convoi.cz, true, losange); }
  const a = cote * 0.075; t.beginPath(); t.moveTo(r, r - a * 1.3); t.lineTo(r + a, r + a); t.lineTo(r, r + a * 0.5); t.lineTo(r - a, r + a); t.closePath();
  t.fillStyle = '#ff5a2b'; t.fill(); t.lineWidth = cote * 0.016; t.strokeStyle = '#1c1a19'; t.stroke();
}
