// Tous les sons, fabriqués sur place : chocs, notes, moteur, pneus. Ils répondent à ce que les règles annoncent.
import { brancher, borne, R, moi, chef, rivaux, zombies, colosses, partie, pouvoirs, carte } from './regles.js';
import { creerMusique } from './musique.js';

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
  son = { musique: creerMusique(ctx, sortie), ctx, bruit, sortie, filtre, gain, volMoteur, ouverture, oscs, volPneus };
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
  if (!son || !R.sonChocs) return;
  const { ctx } = son, t = ctx.currentTime, g = son.gain(0, son.sortie), src = ctx.createBufferSource(), passe = son.filtre('lowpass', grave * 7, g);
  passe.frequency.exponentialRampToValueAtTime(grave, t + duree);
  g.gain.setValueAtTime(volume * R.sonChocs, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  src.buffer = son.bruit; src.connect(passe); src.start(t, Math.random() * 0.6); src.stop(t + duree);
}
let dernierMou = 0;
function bruitMou(f) { // un corps contre la calandre : un coup sourd, puis ça craque
  if (!son || !R.sonChocs || son.ctx.currentTime - dernierMou < 0.05) return;
  dernierMou = son.ctx.currentTime;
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
let tension = 0;
function pression() { // ce qui fait monter la musique, de 0 à 1 ; négatif : au calme, au garage ou à la fin
  if (partie.garage || partie.finie) return -1;
  const p = moi.corps.position, pres = (b, l) => Math.hypot(b.x - p.x, b.z - p.z) < l;
  let k = partie.lancee ? 0.2 + 0.25 * Math.min(1, Math.abs(moi.allure) / 30) : 0.1;
  if (chef && !chef.absente && !chef.morte && !chef.vaincu && pres(chef.corps.position, 45)) k += 0.4;
  if (rivaux.some(v => v !== chef && v.attaque && !v.morte && pres(v.corps.position, 45))) k += 0.3;
  if (moi.mordue || zombies.some(z => z.cible === moi) || colosses.some(c => c.etat !== 'absent' && pres(c, 30))) k += 0.35;
  if (!partie.survie && R.depart && partie.chrono < 20 || moi.vie < 0.3) k += 0.3;
  if (pouvoirs[moi.profil.special]) k += 0.5;
  return Math.min(1, k);
}
function sonContinu() {
  if (!son) return;
  const but = pression(); tension = but < 0 || tension < 0 ? but : tension + (but - tension) * (but > tension ? 0.06 : 0.006); // elle monte vite, retombe lentement
  son.musique.avancer(R.sonMusique, tension, carte.musique);
  const { allure, auSol, glisse, cmd } = moi;
  const t = son.ctx.currentTime, rapport = Math.abs(allure) / (R.vitesseMax * moi.profil.vitesse / 3.6) * 5, grave = moi.profil.masse ** -0.3; // les lourdes grondent
  const regime = auSol ? 0.25 + 0.75 * (rapport < 1 ? rapport : 0.45 + 0.55 * (rapport % 1)) : 0.6 + 0.4 * cmd.gaz;
  for (const [o, m] of son.oscs) o.frequency.setTargetAtTime((40 + regime * 120) * m * grave, t, 0.05);
  son.ouverture.frequency.setTargetAtTime(250 + regime * 500 + cmd.gaz * 900, t, 0.05);
  son.volMoteur.gain.setTargetAtTime(R.sonMoteur * (0.35 + 0.35 * cmd.gaz), t, 0.05);
  son.volPneus.gain.setTargetAtTime(auSol ? borne((glisse - 3) / 12, 0, 1) * 0.5 * R.sonMoteur : 0, t, 0.05);
}
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, reveillerSon, true);
document.addEventListener('visibilitychange', () => document.hidden ? son?.ctx.suspend() : son?.ctx.resume());

brancher({ note, bouffee, bruitDeChoc, bruitMou, bruitSec });
export { note, bruitDeChoc, sonContinu };
