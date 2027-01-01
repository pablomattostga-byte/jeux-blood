// La boucle : à chaque image, les règles avancent, puis on dessine, on écoute et on affiche.
import * as regles from './regles.js';
import { scene, rendu, eclats, dessiner, rendre } from './dessin.js';
import { sonContinu } from './sons.js';
import { $, garer, prendre, demarrer, afficher, enPause } from './interface.js';

function avancer(reel) {
  regles.partie.pause = enPause();
  const dt = regles.pas(reel);
  dessiner(dt, reel); sonContinu(); afficher();
}
let avantT = 0;
// Si l'image traîne, on la calcule un peu moins fine ; si ça n'aide pas, on revient en arrière et on n'y touche plus.
const rythme = { n: 0, somme: 0, avant: 0, nette: 0 };
function menager(ms) {
  if (rythme.fini || document.hidden || ms > 250) return;
  rythme.somme += ms;
  if (++rythme.n < 90) return;
  const m = rythme.somme / rythme.n, nette = rendu.getPixelRatio();
  rythme.n = rythme.somme = 0;
  if (rythme.avant && m > rythme.avant * 0.93) { rendu.setPixelRatio(rythme.nette); rythme.fini = true; }
  else if (m > 20 && nette > 1.25) { Object.assign(rythme, { avant: m, nette }); rendu.setPixelRatio(Math.max(1.25, nette - 0.35)); }
  else rythme.avant = 0;
}
function image(t) {
  menager(t - avantT);
  avancer(regles.borne((t - avantT) / 1000, 0.001, 0.1)); avantT = t;
  rendre();
  requestAnimationFrame(image);
}
regles.charger(regles.progres.circuit); garer();
$('message').hidden = true;
requestAnimationFrame(t => { avantT = t; image(t + 1); });
const { etat, ...lesRegles } = regles; // pour le contrôle
window.carnage = { ...lesRegles, avancer, commencer: demarrer, prendre, garer, rendre, scene, rendu, eclats, etat: () => etat };
