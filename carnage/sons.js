// Tous les sons : de vraies prises (sons/, libres de droits, voir sons/SOURCES.md), et quelques notes fabriquées sur place. Ils répondent à ce que les règles annoncent.
import { brancher, borne, R, moi, chef, rivaux, zombies, colosses, boss, partie, pouvoirs, carte, nature, dalle, tablier } from './regles.js';
import { BRUITS } from './bruits.js';

let son, prises = null; // prises : tous les bruits, dans un seul fichier
const RACCORD = 0.3; // chaque musique déborde un peu de sa boucle, aux deux bouts : le décalage du mp3 ne s'entend pas
const ouvrir = async nom => { const r = await fetch(`./sons/${nom}.mp3`); if (!r.ok) throw Error(nom); const d = await r.arrayBuffer(); return new Promise((oui, non) => son.ctx.decodeAudioData(d, oui, non)); };
function reveillerSon() {
  if (son) { if (son.ctx.state !== 'running') son.ctx.resume(); return; }
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  const ctx = new Audio();
  const souffle = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = souffle.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const sortie = ctx.createDynamicsCompressor(); sortie.connect(ctx.destination);
  const filtre = (type, f, vers) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.connect(vers); return n; };
  const gain = (v, vers) => { const n = ctx.createGain(); n.gain.value = v; n.connect(vers); return n; };
  const musique = gain(0, sortie);
  son = { ctx, souffle, sortie, filtre, gain, musique, voile: filtre('lowpass', 500, musique) };
  ctx.resume();
  ouvrir('bruits').then(b => { prises = b; tourner(); }).catch(() => {}); // sans eux, on joue quand même
}

// ---------- Les prises ----------
let voix = 0; const derniere = {};
function cote(x, z) { // d'où ça vient, de gauche (-1) à droite (1)
  const p = moi.corps.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  return d < 3 ? 0 : borne((dx * moi.droite.x + dz * moi.droite.z) / d, -1, 1) * 0.8;
}
function jouer(nom, volume, { vite = 1, ou = 0, sourd = 0 } = {}) { // une des prises de ce bruit, jamais deux fois la même de suite
  if (!prises || volume < 0.015 || voix > (volume > 0.4 ? 22 : 14)) return;
  const { ctx } = son, l = BRUITS[nom]; let k = Math.floor(Math.random() * l.length); if (k === derniere[nom]) k = (k + 1) % l.length; derniere[nom] = k;
  const s = ctx.createBufferSource(), [debut, duree] = l[k]; s.buffer = prises; s.playbackRate.value = vite * (0.93 + Math.random() * 0.14);
  let vers = son.sortie;
  if (ou && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = ou; p.connect(vers); vers = p; }
  if (sourd > 0) vers = son.filtre('lowpass', 9000 / (1 + sourd), vers);
  s.connect(son.gain(volume, vers)); voix++; s.onended = () => { voix--; };
  s.start(0, debut, duree);
}
function bruitDeChoc(f, longueur = 0, metal = false) { // du frôlement (0,1) au carambolage (1)
  if (!R.sonChocs) return;
  const v = f * R.sonChocs;
  if (f < 0.4) return jouer(metal ? 'tole' : 'sourd', v * 1.2);
  jouer('choc', v * 1.1, { vite: 1.15 - 0.2 * f }); if (metal) jouer('tole', v * 0.7);
}
function exploser(taille, loin) {
  const pres = 1 / (1 + loin / 45);
  jouer('boum', Math.min(1.3, 0.6 + 0.6 * taille) * pres * R.sonChocs, { vite: 1.15 - 0.2 * taille, sourd: loin / 25 });
  if (pres > 0.6 && taille > 0.5) { jouer('choc', 0.4 * R.sonChocs, { vite: 0.8 }); baisse = 1; } // de près, la tôle retombe et la musique s'efface
}
const CRIS = ['traqueur', 'grimpeur', 'hurleur', 'colosse'], PORTEES = [40, 20, 25, 30];
function crier(qui, loin) { jouer(CRIS[qui], 1.1 * R.sonZombies / (1 + loin / PORTEES[qui]), { sourd: loin / 40 }); }
function bouffee(volume, grave, duree) { // un souffle de bruit filtré, qui retombe
  if (!son || !R.sonChocs) return;
  const { ctx } = son, t = ctx.currentTime, g = son.gain(0, son.sortie), src = ctx.createBufferSource(), passe = son.filtre('lowpass', grave * 7, g);
  passe.frequency.exponentialRampToValueAtTime(grave, t + duree);
  g.gain.setValueAtTime(volume * R.sonChocs, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  src.buffer = son.souffle; src.connect(passe); src.start(t, Math.random() * 0.6); src.stop(t + duree);
}
function plouf(x, z, force) { // elle entre dans l'eau
  const p = moi.corps.position, v = (0.5 + 0.7 * force) / (1 + Math.hypot(x - p.x, z - p.z) / 15); if (v < 0.05) return;
  bouffee(v, 500, 0.5 + 0.4 * force); bouffee(v * 0.6, 1600, 0.25);
}
let dernierMou = 0;
function bruitMou(f) { // un corps contre la calandre : un coup sourd, ça gicle, et parfois un dernier cri
  if (!son || !R.sonChocs || son.ctx.currentTime - dernierMou < 0.05) return;
  dernierMou = son.ctx.currentTime;
  const v = Math.min(1, f) * R.sonChocs;
  jouer('sourd', v, { vite: 0.8 }); jouer('mou', v * 0.9, { vite: 1.1 - 0.25 * Math.min(1, f) });
  if (Math.random() < 0.45) jouer('cri', Math.min(1, 0.4 + f) * 0.7 * R.sonZombies);
}
let dernierSec = 0;
function bruitSec(f) { // un morceau rebondit sur la tôle
  if (!son || !R.sonChocs || son.ctx.currentTime - dernierSec < 0.04) return;
  dernierSec = son.ctx.currentTime;
  jouer('tole', f * 0.35 * R.sonChocs, { vite: 1.3 });
}
function note(hz, duree, volume, forme = 'triangle', attente = 0) {
  if (!son || !R.sonBonus) return;
  const t = son.ctx.currentTime + attente, g = son.gain(0, son.sortie), o = son.ctx.createOscillator();
  o.type = forme; o.frequency.value = hz; o.connect(g);
  g.gain.setValueAtTime(volume * R.sonBonus * 2, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  o.start(t); o.stop(t + duree);
}

// ---------- La foule : les plus proches râlent, ceux qui te veulent grognent ----------
const DANGEREUX = new Set(['enrage', 'traqueur', 'grimpeur', 'kamikaze', 'hurleur']);
let prochainRale = 0;
function raler(t) {
  if (t < prochainRale || !R.sonZombies || partie.garage || partie.finie || partie.edition || partie.pause) return;
  const p = moi.corps.position; let choisi = null, mieux = 38, foule = 0;
  for (const z of zombies) {
    if (z.vol || z.spectre) continue;
    const d = Math.hypot(z.x - p.x, z.z - p.z); if (d > 38) continue;
    foule++; const s = d * (0.4 + Math.random()); if (s < mieux) { mieux = s; choisi = z; }
  }
  prochainRale = t + (0.25 + Math.random() * 1.1) / (1 + foule / 8) + 0.12;
  if (!choisi) return;
  const d = Math.hypot(choisi.x - p.x, choisi.z - p.z), mauvais = choisi.prise || choisi.cible === moi || DANGEREUX.has(choisi.genre);
  jouer(mauvais ? 'grogne' : 'rale', (mauvais ? 0.8 : 0.6) * R.sonZombies / (1 + d / 12), { ou: cote(choisi.x, choisi.z), sourd: d / 25 });
}

// ---------- Ce qui tourne sans arrêt : mon moteur, celui du rival le plus proche, mes pneus ----------
let rondes = null;
function tourner() {
  const { ctx } = son, ronde = (nom, vers, clair = 12000) => {
    const s = ctx.createBufferSource(), [debut, duree] = BRUITS[nom][0], volume = son.gain(0, vers), passe = son.filtre('lowpass', clair, volume);
    Object.assign(s, { buffer: prises, loop: true, loopStart: debut, loopEnd: debut + duree }); s.connect(passe); s.start(0, debut + Math.random() * duree); return { s, volume, passe };
  };
  const loin = ctx.createStereoPanner?.() ?? son.gain(1, son.sortie); loin.connect(son.sortie);
  rondes = { ralenti: ronde('ralenti', son.sortie), moteur: ronde('moteur', son.sortie), lui: ronde('moteur', loin, 1800), crissement: ronde('crissement', son.sortie), terre: ronde('terre', son.sortie), loin };
}
const regler = ({ s, volume, passe }, t, v, vite, clair) => { volume.gain.setTargetAtTime(v, t, 0.05); s.playbackRate.setTargetAtTime(vite, t, 0.05); if (clair) passe.frequency.setTargetAtTime(clair, t, 0.05); };
const regimeDe = (v, gaz) => { const r = Math.abs(v.allure) / (R.vitesseMax * v.profil.vitesse / 3.6) * 5; return v.auSol ? 0.15 + 0.85 * (r < 1 ? r : 0.45 + 0.55 * (r % 1)) : 0.6 + 0.4 * gaz; }; // cinq rapports ; en l'air, il s'emballe
function rouler(t) {
  const { allure, auSol, glisse, cmd } = moi, patiner = moi.surPlace || partie.gaz, gaz = patiner ? 1 : cmd.gaz, p = moi.corps.position, calme = partie.garage || partie.finie, muet = partie.pause || moi.morte ? 0 : R.sonMoteur;
  const regime = patiner ? 0.8 + 0.12 * Math.sin(t * 9) : regimeDe(moi, gaz), grave = moi.profil.masse ** -0.3, plein = borne((regime - 0.15) * 1.6, 0, 1); // les lourdes grondent
  regler(rondes.ralenti, t, muet * (calme ? 0.45 : 1.1) * (1 - 0.7 * plein), (0.8 + regime * 1.3) * grave);
  regler(rondes.moteur, t, muet * plein * (0.75 + 0.6 * gaz), (0.55 + regime * 1.05) * grave, 900 + regime * 1600 + gaz * 3500);
  const sol = nature(p.x, p.z), dur = sol === 'route' || carte.ville && dalle(p.x, p.z) || !!tablier(p.x, p.z, p.y), vif = Math.min(1, Math.abs(allure) / 30);
  const patine = auSol && !calme ? Math.max(borne((glisse - 2.5) / 9, 0, 1), cmd.frein && allure > 10 ? 0.45 : 0, moi.surPlace ? 0.7 : 0) : 0;
  regler(rondes.crissement, t, dur ? muet * patine * 1.3 : 0, 0.85 + 0.3 * vif);
  regler(rondes.terre, t, auSol && !calme && !dur ? muet * (0.25 * vif + 1.1 * patine) : 0, (sol === 'eau' ? 1.7 : 0.8) + 0.4 * vif); // dans l'eau, ça file plus clair
  let lui = null, d = 45; // un rival tout près s'entend aussi
  if (!calme) for (const v of rivaux) if (!v.morte && !v.absente) { const q = v.corps.position, e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d) { d = e; lui = v; } }
  if (boss.debout && !calme) { // un gros diesel, qu'on entend de loin et qui s'emballe avant de charger
    const e = Math.hypot(boss.lieu.x - p.x, boss.lieu.z - p.z), force = borne(boss.elan / 20 + Math.abs(boss.allure) / 50, 0, 1);
    regler(rondes.lui, t, muet * 1.7 / (1 + e / 35), 0.3 + 0.35 * force, 500 + 1600 * force);
    if (rondes.loin.pan) rondes.loin.pan.setTargetAtTime(cote(boss.lieu.x, boss.lieu.z), t, 0.1); return;
  }
  regler(rondes.lui, t, lui ? muet * 1.1 / (1 + d / 8) * (1 - d / 45) : 0, lui ? (0.55 + regimeDe(lui, 1) * 1.05) * lui.profil.masse ** -0.3 : 1);
  if (lui && rondes.loin.pan) rondes.loin.pan.setTargetAtTime(cote(lui.corps.position.x, lui.corps.position.z), t, 0.1);
}

// ---------- La musique : une par circuit ; étouffée au garage, elle s'ouvre et monte quand on te traque ----------
let morceau = null, voulu = null, depuis = 0, baisse = 0, tension = 0;
function pression() { // de 0 à 1 ; négatif : au calme, au garage ou à la fin
  if (partie.garage || partie.finie || partie.pause) return -1;
  const p = moi.corps.position, pres = (b, l) => Math.hypot(b.x - p.x, b.z - p.z) < l;
  let k = partie.lancee ? 0.2 + 0.25 * Math.min(1, Math.abs(moi.allure) / 30) : 0.1;
  if (chef && !chef.absente && !chef.morte && !chef.vaincu && pres(chef.corps.position, 45)) k += 0.4;
  if (rivaux.some(v => v !== chef && v.attaque && !v.morte && pres(v.corps.position, 45))) k += 0.3;
  if (moi.mordue || zombies.some(z => z.cible === moi) || colosses.some(c => c.etat !== 'absent' && pres(c, 30))) k += 0.35;
  if (boss.debout) k += pres(boss.lieu, 45) ? 0.45 : 0.2;
  if (!partie.survie && R.depart && partie.chrono < 20 || moi.vie < 0.3) k += 0.3;
  if (pouvoirs[moi.profil.special]) k += 0.5;
  return Math.min(1, k);
}
function enchainer(t) { // le morceau du circuit montré, chargé seulement s'il le reste un instant
  if (voulu !== carte.musique) { voulu = carte.musique; depuis = t; }
  if (!R.sonMusique || morceau?.nom === voulu || t - depuis < 0.5) return;
  const nom = voulu, avant = morceau; morceau = { nom };
  if (avant?.volume) { avant.volume.gain.setTargetAtTime(0, t, 0.25); avant.s.stop(t + 1.5); }
  ouvrir(nom).then(buffer => {
    if (morceau.nom !== nom) return; // on a déjà changé de circuit
    const s = son.ctx.createBufferSource(), volume = son.gain(1, son.voile); Object.assign(s, { buffer, loop: true, loopStart: RACCORD, loopEnd: buffer.duration - RACCORD });
    s.connect(volume); s.start(0, RACCORD); Object.assign(morceau, { s, volume });
  }).catch(() => {}); // pas de réseau : sans musique
}
function sonContinu() {
  if (!son) return;
  const t = son.ctx.currentTime, but = pression(); tension = but < 0 || tension < 0 ? but : tension + (but - tension) * (but > tension ? 0.06 : 0.006); // elle monte vite, retombe lentement
  enchainer(t); baisse *= 0.97;
  const k = Math.max(0, tension);
  son.musique.gain.setTargetAtTime(R.sonMusique * (tension < 0 ? 0.8 : 0.65 + 0.35 * k) * (1 - 0.7 * baisse), t, 0.08);
  son.voile.frequency.setTargetAtTime(tension < 0 ? 650 : 2200 * 8 ** k, t, 0.3);
  if (rondes) { rouler(t); raler(t); }
}
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, reveillerSon, true);
document.addEventListener('visibilitychange', () => document.hidden ? son?.ctx.suspend() : son?.ctx.resume());

brancher({ note, bouffee, bruitDeChoc, bruitMou, bruitSec, exploser, crier, plouf });
export { note, bruitDeChoc, exploser, sonContinu };
