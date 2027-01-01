// La boucle : à chaque image, les règles avancent, puis on dessine, on écoute et on affiche.
import * as regles from './regles.js';
import { CIRCUITS } from './monde.js';
import { scene, rendu, eclats, dessiner, rendre } from './dessin.js';
import { alleger } from './image.js';
import { sonContinu } from './sons.js';
import { noter, passer, enFilm } from './film.js';
import { $, garer, prendre, demarrer, afficher, enPause } from './interface.js';

function avancer(reel) {
  regles.partie.pause = enPause();
  const dt = enFilm() ? passer(reel) : regles.pas(reel); if (!enFilm()) noter();
  dessiner(dt, reel); sonContinu(); afficher();
}
let avantT = 0;
// Si l'image traîne, on la calcule un peu moins fine, puis on baisse la qualité ; ce qui n'aide pas est annulé et n'est plus retenté.
const rythme = { n: 0, somme: 0, essai: null };
const leviers = [ // chacun rend de quoi l'annuler, ou rien s'il est au bout
  () => { const nette = rendu.getPixelRatio(); if (nette > 1.25) { rendu.setPixelRatio(Math.max(1.25, nette - 0.35)); return () => rendu.setPixelRatio(nette); } },
  () => alleger(1) && (() => alleger(-1)),
];
function menager(ms) {
  if (!leviers.length || document.hidden || ms > 250) return;
  if (++rythme.n > 0) rythme.somme += ms;
  if (rythme.n < 90) return;
  const m = rythme.somme / rythme.n, { essai } = rythme;
  Object.assign(rythme, { n: -20, somme: 0, essai: null }); // le changement lui-même ne compte pas
  if (essai && m > essai.m * 0.93) { essai.annuler(); leviers.shift(); return; }
  while (m > 20 && leviers.length && !rythme.essai) { const annuler = leviers[0](); if (annuler) rythme.essai = { m, annuler }; else leviers.shift(); }
}
// Au garage, dès que le doigt se repose, les autres circuits sont bâtis puis dessinés une fois sans être montrés : ensuite, en changer est immédiat.
const aPreparer = CIRCUITS.flatMap((_, k) => [[k, false], [k, true]]);
let touche = 0;
addEventListener('pointerdown', () => touche = performance.now(), true);
function preparer() {
  const { partie, progres } = regles, c = progres.circuit;
  if (!aPreparer.length || !partie.garage || partie.essai || performance.now() - touche < 900) return;
  touche = performance.now() - 600; // un souffle entre deux étapes
  const [k, voir] = aPreparer.shift(); if (k === c) return;
  const montrer = n => { regles.charger(n); if (voir) { regles.batir(); dessiner(0.001, 0.001); rendre(); } };
  montrer(k); montrer(c); rythme.n = -20; rythme.somme = 0;
}
function image(t) {
  menager(t - avantT); preparer();
  avancer(regles.borne((t - avantT) / 1000, 0.001, 0.1)); avantT = t;
  rendre();
  requestAnimationFrame(image);
}
regles.charger(regles.progres.circuit); garer();
$('message').hidden = true;
requestAnimationFrame(t => { avantT = t; image(t + 1); });
const { etat, ...lesRegles } = regles; // pour le contrôle
window.carnage = { ...lesRegles, avancer, preparer, aPreparer, commencer: demarrer, prendre, garer, rendre, scene, rendu, eclats, etat: () => etat };
