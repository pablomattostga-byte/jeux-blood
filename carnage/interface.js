// Ce qui se lit et se touche : compteurs, garage, commandes, réglages, éditeur. Aucune règle ici.
import { REGLAGES } from './reglages.js';
import { CONSEILS, DUREE_CONSEIL, SURNOMS, conseiller, cleDefi, prime, tousFaits } from './carriere.js';
import { VEHICULES, CARACTERES, TYPES, POUVOIRS, SPECIAUX, CIRCUITS, ATELIER, NIVEAUX, CHEF_DES, CHEFS, PEINTURES, ZOMBIES } from './monde.js';
import {
  brancher, borne, memoire, R, origine, base, pouvoirs, etat, capRoute, hauteur, NEUTRE, moi, chef, rivaux, remettre, objets, asseoir, ajouts, retraits, poserObjet, oterObjet,
  partie, progres, beta, BUTS, viser3, VAGUES, peintureGagnee, changerPeinture, garderProgres, missionOuverte, depotProche, commencer, prixReparation, reparable, payerReparation, cloturer, aMoi, niveau, niveauSuivant, essayer, voiture, choisirVoiture, acheter, prixPiece,
  ameliorable, ameliorer, auMaximum, aSpecial, specialAchetable, acheterSpecial, chargee, utiliser, changerMode, changerStade, rentrer,
} from './regles.js';
import { regard, regarder, porte, debosseler, formerFantome, placerFantome, dimensionner } from './dessin.js';
import { note } from './sons.js';
import { projeter, couperFilm, enFilm } from './film.js';

const $ = id => document.getElementById(id);
const ecrits = {};
function ecrire(id, texte, ou = $(id)) { if (ecrits[id] !== texte) ou.textContent = ecrits[id] = texte; } // réécrire à chaque image coûte cher

// ---------- Tableau de bord ----------
let annonce = null, tenue = 0; // tenue : jusqu'à quand une annonce importante garde la place
function annoncer(texte, taille = 1.2, important = false) {
  if (partie.garage || !important && performance.now() < tenue) return;
  if (important) tenue = performance.now() + 1500;
  $('gain').textContent = texte;
  annonce?.cancel();
  annonce = $('gain').animate([{ opacity: 1, transform: `scale(${taille})` }, { opacity: 1, transform: 'scale(1)', offset: 0.3 }, { opacity: 1, transform: 'scale(1)', offset: 0.6 }, { opacity: 0, transform: 'translateY(-8px)' }], important ? 2200 : 1100);
}
function decompter(mot) { // le compte à rebours du départ, en grand, puis il disparaît
  if (partie.garage) return;
  $('compte').textContent = mot;
  $('compte').animate([{ opacity: 1, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.25 }, { opacity: 0, transform: 'scale(.9)' }], 950);
}
function viser(id, p, mot = '') { // flèche et distance vers un point
  const dx = p ? p.x - moi.lieu.x : 0, dz = p ? p.z - moi.lieu.z : 0;
  $(id).style.visibility = p ? '' : 'hidden';
  $(id).firstElementChild.style.transform = `rotate(${Math.atan2(dz * regard.x - dx * regard.z, dx * regard.x + dz * regard.z)}rad)`;
  ecrire(id, mot + Math.round(Math.hypot(dx, dz)) + ' m', $(id).lastElementChild);
}
let projete = false; // le film de cette partie est passé
addEventListener('pointerdown', () => enFilm() && couperFilm());
function tableau() {
  const p = partie;
  const jauge = Math.round(borne(moi.vie, 0, 1) * 100); // la jauge n'apparaît qu'entamée
  if (ecrits.vie !== jauge) { ecrits.vie = jauge; $('etat').hidden = jauge > 99; $('vie').style.width = jauge + '%'; $('vie').style.background = jauge < 35 ? '#ff3b1f' : jauge < 65 ? '#ffb02e' : '#8fd14a'; }
  const etatDe = v => `${v.type.surnom ?? v.type.nom} ${v.vaincu ? 'hors jeu' : Math.ceil(v.vie * 100) + ' %'}`, m = p.mission, r = rivaux.find(v => v.rival);
  ecrire('buts', m?.type === 'finale' ? [`Chefs : ${p.restants + p.renforts.length} restant${p.restants + p.renforts.length > 1 ? 's' : ''}`, ...rivaux.filter(v => !v.vaincu).map(etatDe)].join('\n') : m ? `${m.nom}\n${m.type === 'depots' ? `Dépôts ${p.sautes}/${m.combien}` : p.proie ? etatDe(p.proie) : 'Reste en vie'}`
    : [`Rivaux\u00a0: ${p.restants} restant${p.restants > 1 ? 's' : ''}${p.survie ? `, vague ${p.vague}/${VAGUES}` : p.renforts.length ? `, ${p.renforts.length} en route` : ''}`, ...Object.keys(BUTS).map(k => `${BUTS[k][0]} ${p[k]}/${viser3(k)}` + (k === 'tour' ? `, check-points ${p.arceaux}/${R.arceaux}` : '')), ...chef.absente ? [] : [etatDe(chef)], ...r ? [etatDe(r)] : []].join('\n'));
  const film = enFilm(); document.body.classList.toggle('cinema', film); // d'abord son plus beau crash, puis le bilan, un peu après pour ne pas le toucher par erreur
  if (p.finie) { if (!film && p.finie > 1.2 && $('fin').hidden) { if (!projete) { projete = true; if (projeter()) return; } bilan(); } return; }
  ecrire('chrono', p.survie ? '♥'.repeat(Math.min(p.vies, 6)) || '0' : m || R.depart ? Math.ceil(p.chrono) : '∞');
  $('chrono').classList.toggle('urgent', p.survie ? p.vies < 2 : (m || !!R.depart) && p.chrono < 10);
  const prix = prixReparation(), peut = reparable();
  if ($('reparer').hidden === peut) $('reparer').hidden = !peut;
  if (peut) ecrire('reparer', prix ? `Réparer ${prix} cr` : 'Réparer');
  ecrire('score', p.score);
  guider();
}
function bilan() {
  const p = partie, { credits, record } = cloturer();
  const min = Math.floor(p.duree / 60), sec = String(Math.floor(p.duree % 60)).padStart(2, '0');
  $('bilan-titre').textContent = p.titre;
  $('bilan-score').textContent = p.score;
  $('bilan-record').textContent = `${p.ouvre?.length ? `Débloqué : ${p.ouvre.join(', ')}. ` : ''}${p.score > record ? 'Nouveau record. ' : `Record : ${record}. `}+${credits} crédits`;
  $('changer').textContent = p.nouveau ? (p.nouveau[2] ? 'Mission' : p.nouveau[1] > progres.niveau ? `Passer en ${NIVEAUX[p.nouveau[1]].nom}` : 'Circuit suivant') : 'Garage';
  const n = (k, mot) => `${k} ${mot}${k > 1 ? 's' : ''}`, total = objets.filter(o => o.nom === 'sablier').length;
  $('bilan-detail').textContent = `${n(p.zombie, 'zombie')}, ${n(p.explosion, 'voiture')}, ${n(p.colosse, 'colosse')}, ${n(p.tour, 'tour')}, ${p.sablier} sablier${p.sablier > 1 ? 's' : ''} sur ${total}, ${n(p.caisson, 'caisson')}, ${n(p.passerelle, 'passerelle')}, ${n(p.derapage, 'turbo')}, ${n(p.figure, 'acrobatie')}, vol le plus long ${p.volMax.toFixed(1).replace('.', ',')} s, enchaînement ×${p.meilleur}, tenu ${min}:${sec}`;
  if (p.defis.length) $('bilan-detail').textContent = `Défi${p.defis.length > 1 ? 's' : ''} réussi${p.defis.length > 1 ? 's' : ''} : ${p.defis.join(', ')}. ` + $('bilan-detail').textContent;
  if (p.suite) $('bilan-detail').textContent = `${p.suite} ` + $('bilan-detail').textContent;
  if (p.mission?.type === 'finale' && p.gagnee) { $('bilan-titre').textContent = `Roi du carnage, en ${NIVEAUX[progres.niveau].nom}`; $('bilan-detail').textContent = `Les quatre chefs sont à terre et l’arène est à toi. ${carriere()}`; }
  $('fin').hidden = false;
}
function carriere() { // tout ce que le joueur a fait depuis que la carrière se compte
  const c = progres.carriere, n = (k = 0, mot) => `${k} ${mot}${k > 1 ? 's' : ''}`, h = Math.floor((c.temps ?? 0) / 3600), m = Math.floor((c.temps ?? 0) / 60) % 60;
  return `Ta carrière : ${n(c.parties, 'partie')}, ${n(c.victoires, 'victoire')}, ${n(c.epaves, 'épave')} dont ${n(c.coupees, 'coupée')} en deux, ${n(c.zombies, 'zombie')}, ${n(c.tours, 'tour')}, ${n(c.primes, 'prime')}, ${n(progres.defis.length, 'défi')}, ${h ? h + ' h ' : ''}${m} min au volant.`;
}
// La première course guidée : un conseil au bon moment, et le bouton qui bat ; il s'en va dès que le geste est fait
const BOUTONS = { derapage: 'derapage', saut: 'saut', figure: 'saut', special: 'special' };
let conseil = null, conseilFin = 0, vus = {};
function guider() {
  if (!conseil && progres.appris.length >= Object.keys(CONSEILS).length) return;
  const p = partie, s = { duree: p.duree, allure: moi.allure, auSol: moi.auSol, derapage: p.derapage, figure: p.figure, saute: moi.saute && moi.cmd.saut, vol: moi.tempsAir, haut: moi.haut.y > 0.3 ? moi.corps.position.y - hauteur(moi.corps.position.x, moi.corps.position.z) : 0, pret: !!moi.profil.special && chargee(), pouvoir: pouvoirs[moi.profil.special] > 0 };
  const enJeu = p.lancee && !p.finie && !p.edition && !moi.morte, su = k => { progres.appris.push(k); garderProgres(); };
  for (const k in CONSEILS) if (enJeu && !progres.appris.includes(k) && CONSEILS[k].fait(s)) { su(k); if (k === conseil) conseilFin = 0; }
  if (conseil && (!enJeu || performance.now() > conseilFin)) { $(BOUTONS[conseil]).classList.remove('guide'); conseil = null; $('conseil').hidden = true; }
  if (conseil || !enJeu || performance.now() < conseilFin + 2500) return;
  conseil = conseiller(s, progres.appris); if (!conseil) return;
  conseilFin = performance.now() + DUREE_CONSEIL * 1000; $('conseil').textContent = CONSEILS[conseil].mot; $('conseil').hidden = false; $(BOUTONS[conseil]).classList.add('guide');
  if ((vus[conseil] = (vus[conseil] ?? 0) + 1) >= 3) su(conseil); // trois fois suffisent
}
$('conseils').onclick = e => { progres.appris = []; vus = {}; garderProgres(); e.currentTarget.textContent = 'Conseils : à ta prochaine course'; e.currentTarget.blur(); };
let chocs = 0;
function vibrer() { // le téléphone tremble avec la voiture ; les iPhone ne le permettent pas
  if (chocs === etat.chocs) return;
  chocs = etat.chocs; if (R.vibrations && !partie.garage && etat.secousse > 0.45) navigator.vibrate?.(Math.round(R.vibrations * (10 + 70 * etat.secousse ** 2)));
}
$('reparer').onclick = e => {
  e.currentTarget.blur(); if (!payerReparation()) return;
  annoncer('Réparée'); note(784, 0.12, 0.2); note(1047, 0.2, 0.2, 'triangle', 0.1);
};
function demarrer() {
  commencer(); projete = false;
  $('fin').hidden = $('garage').hidden = true; document.body.classList.remove('au-garage');
}
$('rejouer').onclick = e => { pleinEcran(); demarrer(); lireCommandes(); e.currentTarget.blur(); };
function afficher() { // à chaque image
  if (!partie.garage) tableau();
  vibrer();
  ecrire('pouvoirs', Object.keys(pouvoirs).map(k => `${(POUVOIRS[k] ?? SPECIAUX[k]).nom} ${Math.ceil(pouvoirs[k])}`).join('\n'));
  const s = SPECIAUX[moi.profil.special], plein = s ? pouvoirs[moi.profil.special] ? 'actif' : chargee() ? 'pret' : Math.floor(partie.jauge / R.scoreSpecial * 100) : 'sans';
  if (ecrits.special !== plein + s?.court) { // l'anneau se remplit avec le score
    ecrits.special = plein + s?.court; $('special').hidden = !s; $('special').className = plein === +plein ? '' : plein;
    if (s) { $('special').firstElementChild.textContent = s.court; $('special').style.setProperty('--c', s.couleur); $('special').style.setProperty('--p', plein === +plein ? plein + '%' : '100%'); }
  }
  const voile = Math.round(Math.min(1, etat.brume) * 20) / 20;
  if (ecrits.brume !== voile) { ecrits.brume = voile; $('brume').style.opacity = voile; }
  ecrire('saut', moi.tempsAir > 0.1 ? 'Figure' : 'Saut');
  ecrire('vitesse', Math.round(moi.corps.velocity.length() * 3.6));
  const m = partie.mission, v = partie.proie ?? rivaux.filter(v => !v.morte).sort((a, b) => a.lieu.distanceTo(moi.lieu) - b.lieu.distanceTo(moi.lieu))[0];
  viser('porte', m ? m.type === 'depots' && depotProche() : porte);
  viser('rival', v?.lieu, v ? (v.type.surnom ?? `${v.type.nom}, ${CARACTERES[v.type.caractere].nom.toLowerCase()}`) + (v.attaque ? '\u00a0! ' : ' ') : '');
  if (v) { $('jauge').style.width = v.vie * 100 + '%'; $('jauge').style.background = $('rival').firstElementChild.firstElementChild.style.fill = v.rival ? '#ff3b2f' : v.type.couleur; }
  editer();
}
const enPause = () => !$('panneau').hidden;

// ---------- Garage : la voiture tourne à l'écran, on choisit, on part ----------
const NOTES = { Vitesse: p => p.vitesse, Reprise: p => p.acceleration, Chocs: p => p.coup, Dérapage: p => p.controle * p.courbe / p.charge, 'Hors route': p => -p.terrain };
let auxDefis = false; // la liste des défis est ouverte
let etabli = false, apercu = null; // l'atelier est ouvert ; la pièce que l'on regarde avant de l'acheter
function prendre(k, vue = null) {
  apercu = vue;
  if (vue === 'special') essayer(k); else choisirVoiture(k, vue ?? (etabli ? 'atelier' : null));
  const v = VEHICULES[voiture]; etabli &&= aMoi(v);
  $('nom-voiture').textContent = v.nom; $('mot').textContent = v.mot;
  $('notes').replaceChildren(...Object.entries(NOTES).map(([nom, lire]) => { // chaque barre compare aux autres véhicules
    const tous = VEHICULES.map(l => lire({ ...NEUTRE, ...l })), min = Math.min(...tous), max = Math.max(...tous);
    const ligne = document.createElement('div'), barre = document.createElement('i'), plein = document.createElement('b');
    plein.style.width = borne(20 + 80 * (lire(moi.profil) - min) / (max - min), 8, 100) + '%';
    barre.append(plein); ligne.append(nom, barre);
    return ligne;
  }));
  afficherChoix();
}
let vu = progres.circuit, vuN = progres.niveau; // le circuit et le niveau montrés ; fermés, ils se regardent mais ne se jouent pas
const enMission = () => progres.mission || !!CIRCUITS[vu].arene; // dans l'arène, il n'y a que la finale
const sansCourse = () => enMission() && !missionOuverte(vu, vuN); // la mission s'ouvre en gagnant la course
const estFerme = () => vu > progres.ouverts[vuN] || sansCourse();
const nouveautes = p => Object.values(ZOMBIES).filter(z => z.pluriel && z.des === p).map(z => z.pluriel); // ceux qui arrivent à ce palier
const gain = n => n ? ` Crédits ×${String(NIVEAUX[n].gain).replace('.', ',')}.` : '';
function afficherChoix() {
  const v = VEHICULES[voiture], c = CIRCUITS[vu], ferme = estFerme(), arrivent = vu < CHEFS ? nouveautes(vu + 2 * vuN) : [];
  $('credits').textContent = beta ? 'Bêta : tout est ouvert' : `${progres.credits} crédits`;
  $('mode').textContent = c.arene ? c.mission.nom : progres.mission ? `Mission : ${c.mission.nom}` : progres.survie ? `Survie : ${R.vies} vies` : 'Contre la montre';
  $('circuit').textContent = `${vu + 1}. ${c.nom}`;
  $('niveau').textContent = NIVEAUX[vuN].nom;
  const s = SPECIAUX[v.special];
  $('but').textContent = ATELIER[apercu] ? effet(v, apercu) : etabli ? `${s.nom} : ${s.mot}` : vu > progres.ouverts[vuN] ? `Fermé : gagne d'abord ${vuN ? `${c.nom} en ${NIVEAUX[vuN - 1].nom}` : `la mission « ${CIRCUITS[vu - 1].mission.nom} »`}.` : ferme ? `Mission fermée : gagne d'abord ce circuit contre la montre ou en survie.` : enMission() ? `${c.mission.mot}${gain(vuN)}` : `Pour gagner : ${viser3('tour', c)} tours, ou tous les rivaux détruits${progres.survie ? ` (${VAGUES} vagues)` : ''}, ou ${viser3('zombie', c)} zombies.${arrivent.length ? ` Nouveau : ${arrivent.join(', ')}.` : ''}${gain(vuN)}`;
  const trophee = !aMoi(v) && v.trophee !== undefined;
  $('partir').textContent = trophee ? `Chef : ${CIRCUITS[v.trophee].nom}` : ferme ? enMission() && vu <= progres.ouverts[vuN] ? 'Mission fermée' : 'Circuit fermé' : aMoi(v) ? 'Partir' : progres.credits >= v.prix ? `Acheter, ${v.prix} crédits` : `Il faut ${v.prix} crédits`;
  $('partir').classList.toggle('non', trophee || ferme || (!aMoi(v) && progres.credits < v.prix));
  if (trophee) $('mot').textContent = `Pas à vendre. Détruis son pilote dans ${c === CIRCUITS[v.trophee] ? 'ce circuit' : `« ${CIRCUITS[v.trophee].nom} »`}${v.trophee < CHEF_DES ? ', à partir de Normal,' : ''} et ce véhicule est à toi.`;
  $('atelier').textContent = apercu ? 'Annuler' : etabli ? 'Retour' : 'Atelier'; $('atelier').disabled = !aMoi(v);
  if (auxDefis && !ferme) $('but').textContent = ''; // la place est aux défis
  $('notes').hidden = etabli || auxDefis; $('pieces').hidden = !etabli; $('defis').hidden = etabli || !auxDefis; $('voir-defis').hidden = etabli;
  listerDefis(c);
  $('pieces').replaceChildren(...Object.entries(ATELIER).map(([piece, a]) => {
    const n = niveau(v, piece), prix = prixPiece(piece), non = !ameliorable(piece), b = document.createElement('button');
    b.id = 'piece-' + piece; b.append(`${a.nom} ${'●'.repeat(n)}${'○'.repeat(a.prix.length - n)}`, Object.assign(document.createElement('span'), { textContent: prix ? `${prix} cr` : beta ? (n < 3 ? 'gratuit' : 'remettre à zéro') : 'au maximum' }));
    b.classList.toggle('non', non); b.classList.toggle('vue', piece === apercu);
    b.onclick = () => { if (prix || beta) prendre(voiture, piece); note(prix || beta ? 392 : 160, 0.1, 0.15); };
    return b;
  }));
  const b = document.createElement('button'), acquis = aSpecial(v), peut = specialAchetable(v); // le pouvoir, une fois tout au maximum
  b.id = 'piece-special'; b.append(`★ ${s.nom}`, Object.assign(document.createElement('span'), { textContent: acquis ? 'acquis' : auMaximum(v) ? `${R.prixSpecial} cr` : 'tout à ●●● d’abord' }));
  b.classList.toggle('non', !acquis && !peut); b.classList.toggle('vue', apercu === 'special');
  b.onclick = () => prendre(voiture, 'special'); // le pouvoir se regarde toujours, acheté ou non
  $('pieces').append(b);
  $('garage').classList.toggle('apercu', !!apercu);
  if (!apercu) return;
  const prix = apercu === 'special' ? R.prixSpecial : prixPiece(apercu), peux = apercu === 'special' ? peut : ameliorable(apercu);
  $('confirmer').textContent = apercu === 'special' && acquis ? 'Revoir' : apercu === 'special' && !auMaximum(v) ? 'D’abord tout à ●●●' : !prix ? 'Installer' : peux ? `Acheter, ${prix} crédits` : `Il faut ${prix} crédits`;
  $('confirmer').classList.toggle('non', !peux && !(apercu === 'special' && acquis));
}
function listerDefis(c) { // ceux du circuit montré, la peinture, et le rival qui attend
  const fait = k => progres.defis.includes(cleDefi(vu, k)), n = c.defis.filter((_, k) => fait(k)).length, r = progres.rival, l = (t, non) => Object.assign(document.createElement('p'), { textContent: t, className: non ? 'non' : '' });
  $('voir-defis').textContent = auxDefis ? 'Retour' : c.arene ? 'Carrière' : `Défis ${n}/${c.defis.length}`;
  if (!auxDefis) return;
  const lignes = c.arene ? [l(carriere())] : [...c.defis.map((d, k) => l(`${fait(k) ? '✓' : '○'} ${d.mot}`, !fait(k))), ...tousFaits(c.defis, vu, progres.defis) ? [] : [l(`${Math.round(R.creditDefi * NIVEAUX[vuN].gain)} crédits chacun, et la peinture « ${PEINTURES[vu].nom} »`)]];
  if (r) lignes.push(l(`${SURNOMS[r.nom]} (${r.nom}, force ${r.force}) : prime de ${Math.round(prime(r, NIVEAUX[vuN].gain) * R.primeRival)} crédits`));
  if (PEINTURES.some((_, k) => peintureGagnee(k))) {
    const b = Object.assign(document.createElement('button'), { id: 'peinture', textContent: `Peinture : ${peintureGagnee(Math.max(0, progres.peinture)) && PEINTURES[progres.peinture]?.nom || 'd’origine'}` });
    b.onclick = () => { changerPeinture(); prendre(voiture); note(523, 0.08, 0.12); }; lignes.push(b);
  }
  $('defis').replaceChildren(...lignes);
}
$('voir-defis').onclick = e => { auxDefis = !auxDefis; afficherChoix(); note(392, 0.08, 0.12); e.currentTarget.blur(); };
const EFFETS = { vitesse: 'vitesse', acceleration: 'reprise', coup: 'force des chocs', degats: 'dégâts reçus' };
function effet(v, piece) { // « Moteur ●○○ → ●●○ : vitesse +4 %, reprise +8 % »
  const a = ATELIER[piece], n = niveau(v, piece), m = niveauSuivant(v, piece), points = k => '●'.repeat(k) + '○'.repeat(a.prix.length - k);
  return `${a.nom} ${points(n)} → ${points(m)}\u00a0: ${Object.entries(a.par).map(([k, x]) => { const d = Math.round((x ** (m - n) - 1) * 100); return `${EFFETS[k]} ${d < 0 ? '−' : '+'}${Math.abs(d)} %`; }).join(', ')}.`;
}
$('confirmer').onclick = e => {
  const v = VEHICULES[voiture]; e.currentTarget.blur();
  if (apercu === 'special') {
    if (aSpecial(v)) { prendre(voiture, 'special'); return; }
    if (!acheterSpecial()) { note(160, 0.2, 0.2, 'square'); return; }
    [392, 523, 659, 784, 1047].forEach((hz, i) => note(hz, 0.35, 0.25, 'square', i * 0.1));
  } else {
    if (!ameliorable(apercu)) { note(160, 0.2, 0.2, 'square'); return; }
    ameliorer(apercu); note(196, 0.1, 0.3, 'square'); note(294, 0.1, 0.3, 'square', 0.12); note(587, 0.25, 0.2, 'square', 0.24);
  }
  prendre(voiture);
};
$('atelier').onclick = e => { if (apercu) prendre(voiture); else { etabli = !etabli; prendre(voiture); } note(392, 0.08, 0.12); e.currentTarget.blur(); };
$('mode').onclick = e => { if (!CIRCUITS[vu].arene) changerMode(); afficherChoix(); note(587, 0.08, 0.12); e.currentTarget.blur(); };
$('circuit').onclick = e => {
  vu = (vu + 1) % CIRCUITS.length; note(523, 0.08, 0.12); e.currentTarget.blur();
  montrerStade();
};
$('niveau').onclick = e => { vuN = (vuN + 1) % NIVEAUX.length; note(440 + 90 * vuN, 0.08, 0.12); e.currentTarget.blur(); montrerStade(); };
function montrerStade() { changerStade(vu, vuN); garer(); } // fermé aussi : son décor se regarde
function garer() {
  const avant = beta;
  rentrer();
  if (beta !== avant) etabli = false; // le curseur a changé : l'autre sauvegarde
  vu = progres.circuit; vuN = progres.niveau;
  prendre(voiture); $('fin').hidden = true;
  $('panneau').hidden = true; $('ouvrir').textContent = '☰';
  $('garage').hidden = false; document.body.classList.add('au-garage');
}
$('precedente').onclick = () => { prendre(voiture - 1); note(440, 0.08, 0.12); };
$('suivante').onclick = () => { prendre(voiture + 1); note(494, 0.08, 0.12); };
$('partir').onclick = e => {
  const v = VEHICULES[voiture];
  e.currentTarget.blur();
  if (estFerme()) { note(160, 0.2, 0.2, 'square'); return; }
  if (!aMoi(v)) { // acheter d'abord, partir ensuite
    if (!acheter()) { note(160, 0.2, 0.2, 'square'); return; }
    prendre(voiture);
    [523, 784, 1047].forEach((hz, i) => note(hz, 0.2, 0.2, 'square', i * 0.08)); return;
  }
  pleinEcran(); demarrer(); regarder(capRoute(0)); lireCommandes(); note(660, 0.15, 0.15); };
$('changer').onclick = $('garer').onclick = garer;

// ---------- Commandes : pouce gauche = volant, pouce droit = pédales ----------
const { cmd } = moi, touches = new Set(), doigts = new Map();
let doigtVolant = null, x0 = 0, y0 = 0, volantDoigt = 0, hautDoigt = 0;
function lireCommandes() {
  const pads = new Set(doigts.values());
  for (const id of ['gaz', 'frein', 'derapage', 'saut']) $(id).classList.toggle('actif', pads.has(id));
  const t = (...noms) => noms.some(n => touches.has(n)) ? 1 : 0;
  cmd.volant = borne(volantDoigt + t('ArrowRight', 'KeyD') - t('ArrowLeft', 'KeyA'), -1, 1);
  cmd.gaz = +(pads.has('gaz') || pads.has('derapage') || pads.has('saut') || pads.has('special') || t('ArrowUp', 'KeyW'));
  cmd.frein = +(pads.has('frein') || t('ArrowDown', 'KeyS'));
  cmd.main = +(pads.has('derapage') || t('Space'));
  cmd.saut = +(pads.has('saut') || t('KeyE'));
  cmd.haut = borne(hautDoigt + t('ArrowUp', 'KeyW') - t('ArrowDown', 'KeyS'), -1, 1); // vers le haut de l'écran : piquer du nez
  $('pouce').style.transform = `translate(${volantDoigt * 42}px,${hautDoigt * -14}px)`;
}
$('direction').addEventListener('pointerdown', e => {
  if (doigtVolant !== null) return;
  doigtVolant = e.pointerId; x0 = e.clientX; y0 = e.clientY; e.currentTarget.setPointerCapture(e.pointerId);
});
$('direction').addEventListener('pointermove', e => {
  if (e.pointerId !== doigtVolant) return;
  volantDoigt = borne((e.clientX - x0) / R.courseDoigt, -1, 1); hautDoigt = borne((y0 - e.clientY) / R.courseDoigt, -1, 1); lireCommandes();
});
function pedale(e) { // le pouce peut glisser d'une pédale à l'autre
  if (e.type !== 'pointerdown' && !doigts.has(e.pointerId)) return;
  const id = document.elementFromPoint(e.clientX, e.clientY)?.closest(e.type === 'pointerdown' ? '.pad,#special' : '.pad')?.id; // le pouvoir se touche exprès, pas en glissant
  if (id === 'special') utiliser();
  doigts.set(e.pointerId, id || doigts.get(e.pointerId)); lireCommandes();
}
$('droite').addEventListener('pointerdown', e => { e.currentTarget.setPointerCapture(e.pointerId); pedale(e); });
$('droite').addEventListener('pointermove', pedale);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
  if (e.pointerId === doigtVolant) { doigtVolant = null; volantDoigt = hautDoigt = 0; }
  doigts.delete(e.pointerId); lireCommandes();
});
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,button')) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.code === 'KeyR') { remettre(); debosseler(moi); }
  if (e.code === 'KeyF' && !e.repeat) utiliser();
  touches.add(e.code); lireCommandes();
});
addEventListener('keyup', e => { touches.delete(e.code); lireCommandes(); });
addEventListener('blur', () => { touches.clear(); doigts.clear(); doigtVolant = null; volantDoigt = hautDoigt = 0; lireCommandes(); });
addEventListener('contextmenu', e => e.preventDefault());
// Plein écran : cache la barre de l'application ou du navigateur. Certains téléphones le refusent, le jeu continue alors tel quel.
function pleinEcran() {
  if (document.fullscreenElement) return;
  try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); } catch {}
}
const montrerPlein = () => { $('plein').hidden = !document.fullscreenEnabled || !!document.fullscreenElement; };
$('plein').onclick = e => { pleinEcran(); e.currentTarget.blur(); };
document.addEventListener('fullscreenchange', () => { montrerPlein(); dimensionner(); }); montrerPlein();
$('remettre').onclick = e => { remettre(); debosseler(moi); e.currentTarget.blur(); };

// ---------- Curseurs ----------
const curseurs = {};
const noter = () => memoire.ecrire('carnage', JSON.stringify({ base, valeurs: R }));
for (const [titre, groupe] of Object.entries(REGLAGES)) {
  $('curseurs').append(Object.assign(document.createElement('h2'), { textContent: titre }));
  for (const [nom, [, min, max, step, libelle, noms]] of Object.entries(groupe)) {
    const label = document.createElement('label'), valeur = document.createElement('output');
    const c = Object.assign(document.createElement('input'), { type: 'range', id: 'r-' + nom, min, max, step });
    const montrer = () => { c.value = R[nom]; valeur.textContent = noms?.[R[nom]] ?? R[nom]; };
    c.oninput = () => { R[nom] = +c.value; montrer(); noter(); };
    label.append(libelle, valeur, c); $('curseurs').append(label);
    curseurs[nom] = montrer; montrer();
  }
}
$('ouvrir').onclick = e => { $('panneau').hidden = !$('panneau').hidden; e.currentTarget.textContent = $('panneau').hidden ? '☰' : '✕'; e.currentTarget.blur(); };
$('defaut').onclick = () => { Object.assign(R, origine); Object.values(curseurs).forEach(f => f()); noter(); };
async function copier(b, texte) {
  const nom = b.textContent;
  try { await navigator.clipboard.writeText(texte); b.textContent = 'Copié'; }
  catch { $('panneau').hidden = false; $('texte').hidden = false; $('texte').value = texte; $('texte').select(); b.textContent = 'À copier'; }
  setTimeout(() => { b.textContent = nom; }, 2000);
}
for (const [id, nom, texte] of [['flou', 'flou', 'Flou de vitesse'], ['musique', 'sonMusique', 'Musique'], ['vibreur', 'vibrations', 'Vibrations']]) { // un effet, son curseur et son bouton
  const dire = () => { $(id).textContent = `${texte} : ${R[nom] ? 'oui' : 'non'}`; }, curseur = curseurs[nom];
  $(id).onclick = e => { R[nom] = R[nom] ? 0 : origine[nom]; curseurs[nom](); noter(); e.currentTarget.blur(); };
  curseurs[nom] = () => { curseur(); dire(); }; $('r-' + nom).addEventListener('input', dire); dire();
}
$('copier').onclick = () => copier($('copier'), 'Réglages Carnage ' + JSON.stringify(R));

// ---------- Éditeur : on roule, l'objet flotte devant la voiture, on le pose ----------
const posables = Object.keys(TYPES);
let choix = 0, quart = 0, futur = null;
function choisir(k) {
  choix = (k + posables.length) % posables.length;
  formerFantome(posables[choix]);
  $('objet').textContent = TYPES[posables[choix]].libelle;
}
function editer() {
  if (!partie.edition) { placerFantome(null); return; }
  const nom = posables[choix], t = TYPES[nom], loin = 7 + (t.rampe ? 0 : (t.blocs[0]?.[0] ?? 2) / 2), { avant, corps } = moi, cap = Math.atan2(-avant.z, avant.x), rond = x => Math.round(x * 10) / 10;
  futur = [nom, rond(corps.position.x + Math.cos(cap) * loin), rond(corps.position.z - Math.sin(cap) * loin), Math.round((cap + quart * Math.PI / 4) * 100) / 100];
  placerFantome(asseoir(...futur));
}
$('editer').onclick = () => {
  demarrer(); partie.edition = true; choisir(choix);
  $('panneau').hidden = true; $('ouvrir').textContent = '☰'; $('editeur').hidden = false; $('info').hidden = true;
};
$('avant').onclick = () => choisir(choix - 1);
$('apres').onclick = () => choisir(choix + 1);
$('tourner').onclick = () => { quart = (quart + 1) % 8; };
$('poser').onclick = () => { if (futur) { poserObjet(futur); note(660, 0.1, 0.12); } };
$('effacer').onclick = () => { // le plus proche de l'emplacement montré
  const d = o => Math.hypot(o.x - futur[1], o.z - futur[2]), o = objets.filter(o => d(o) < 14).sort((a, b) => d(a) - d(b))[0];
  if (!o) return;
  oterObjet(o); note(660, 0.1, 0.12);
};
$('copier-monde').onclick = () => copier($('copier-monde'), 'Monde Carnage ' + JSON.stringify({ ajouts, retraits }));
$('fini').onclick = () => { $('editeur').hidden = true; $('info').hidden = false; demarrer(); };

brancher({ annoncer, decompter, relire: lireCommandes });
export { $, garer, prendre, demarrer, afficher, enPause };
