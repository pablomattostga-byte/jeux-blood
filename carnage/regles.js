// Les règles du jeu vues de la page. Elles sont écrites en Blood (dossier blood/) : ce fichier les appelle, montre leur état sous des noms simples,
// met des mots sur ce qu'elles annoncent, et garde la progression sur le téléphone. Aucune règle ici.
import { Vector3, Quaternion, Matrix4 } from 'three';
import { J, NOMS, MISSIONS, regler, appeler, demander, vider, hex, poserLigne, prime, prise, renommer, hauteur, sol, asseoir, surRoute as rangRoute } from './pont.js';
import { REGLAGES } from './reglages.js';
import { SURNOMS, cleDefi } from './carriere.js';
import { ATELIER, PALIERS, NEUTRE, BUTS, PEINTURES, VEHICULES, CARACTERES, RIVAUX, TYPES, POUVOIRS, SPECIAUX, CONVOI, ZOMBIES, CIRCUITS, NIVEAUX } from './monde.js';

const borne = (x, a, b) => Math.min(b, Math.max(a, x));
const vers = (vitesse, dt) => 1 - Math.exp(-vitesse * dt); // rapprochement indépendant de la cadence
const hasard = a => (Math.random() * 2 - 1) * a;
const virgule = (x, n = 1) => x.toFixed(n).replace('.', ',');

// ---------- dessin.js, sons.js, film.js et interface.js se branchent ici ; sinon, silence ----------
const dehors = {};
const brancher = ecoutes => Object.assign(dehors, ecoutes);
const dire = (nom, ...a) => dehors[nom]?.(...a);

const memoire = { // ce qui reste sur le téléphone
  lire(cle) { try { return localStorage.getItem(cle); } catch { return null; } },
  ecrire(cle, valeur) { try { localStorage.setItem(cle, valeur); } catch {} },
};

// ---------- Réglages : R contient les valeurs en cours ----------
const lignes = Object.values(REGLAGES).flatMap(g => Object.entries(g));
const origine = Object.fromEntries(lignes.map(([nom, l]) => [nom, l[0]]));
const base = JSON.stringify(origine);
const R = { ...origine };
try { // les essais du joueur survivent, sauf ceux dont la valeur d'origine a changé depuis
  const garde = JSON.parse(memoire.lire('carnage')), avant = JSON.parse(garde.base);
  for (const nom in R) if (nom in garde.valeurs && avant[nom] === origine[nom]) R[nom] = garde.valeurs[nom];
} catch {}

// ---------- L'état des règles, sous les noms que la page emploie ----------
const PAS = 1 / 120, CASE = 5, N = 160, DEMI = CASE * N / 2, COTE = N + 1; // le relief : des cases de 5 m
const LARGEUR = 15, EPAISSEUR = 0.5, REBORD = 4.5, PENCHE = 0.7; // les passerelles : le plat, puis de chaque côté un bord relevé de 4,5 m, à 40°
const RAYON = 0.42, TAILLE = 1.15, MILIEU = 1.05, TROUPE = 150, PORTEE = 2.6, ECRASE = 4.2, MORCEAUX = 480, GEANT = ZOMBIES.colosse; // une roue ; un zombie ; où tombe le coup du colosse, et sur quel rayon
const PIECES = ['moteur', 'parechocs', 'blindage'];
const etat = J, monde = { get time() { return J.heure; } };
renommer('solides.Corps', { position: 'p', quaternion: 'q', velocity: 'v', angularVelocity: 'w', interpolatedPosition: 'vuP', interpolatedQuaternion: 'vuQ', mass: 'masse' });
renommer('solides.Roue', { chassisConnectionPointLocal: 'attache', suspensionLength: 'longueur', steering: 'volant', rotation: 'tour' });
// Chaque nom de `noms` se lit et s'écrit dans ce que rend `ou`
const relayer = (classe, ou, noms) => { for (const nom of noms) Object.defineProperty(classe.prototype, nom, { get() { return ou(this)[nom]; }, set(x) { ou(this)[nom] = x; } }); };

class Voiture {
  constructor(rang) {
    const corps = J.m.corps[rang + 1], { avant, haut, droite, cmd } = J.autos[rang].c;
    Object.assign(this, { rang, a: J.autos[rang], corps, vehicule: { chassisBody: corps, wheelInfos: J.m.vehicules[rang].roues }, lieu: corps.vuP, tourne: corps.vuQ, avant, haut, droite, cmd }); // lieu et tourne : là où on la voit, entre deux pas de physique
  }
  get arriere() { return this.film !== undefined ? this.film : this.a.coupee ? this.a.arriere : null; } // la moitié tranchée ; le film du crash y met la sienne
  set arriere(x) { this.film = x === (this.a.coupee ? this.a.arriere : null) ? undefined : x; }
  get proie() { return this.a.proie < 0 ? null : troupe[this.a.proie]; }
  habiller() { // ce que les règles ont fait d'elle, avec ce que le dessin doit en savoir
    const { f } = this.a, nom = NOMS.vehicules[f.nom], de = VEHICULES[f.nom], chef = CARACTERES[NOMS.caracteres[f.caractere]] === CARACTERES.chef, rival = this.rang && !chef;
    const p = { ...NEUTRE, ...de, ...rival && RIVAUX.find(v => v.nom === nom), couleur: hex(f.couleur), special: Object.keys(SPECIAUX)[f.special] ?? null, degats: f.degats, get coup() { return f.coup; }, get terrain() { return f.terrain; }, solidite: f.solidite, allure: f.allure };
    for (const k of ['vitesse', 'acceleration', 'direction', 'frein', 'adherence', 'roulis', 'controle', 'courbe', 'angle', 'charge', 'turbo']) p[k] = f.profil[k];
    Object.defineProperty(p, 'masse', { get: () => f.profil.masse, enumerable: true }); // le pouvoir « Poids lourd » la change en route
    if (f.metal >= 0) p.metal = f.metal;
    p.niveaux = rival ? { parechocs: 2, moteur: 2, blindage: f.niveaux[2] } : Object.fromEntries(PIECES.map((k, i) => [k, f.niveaux[i]]));
    if (chef) p.caractere = 'chef';
    if (this.a.rival) p.surnom = SURNOMS[nom];
    this.profil = p; if (this.rang) this.type = p;
  }
}
relayer(Voiture, v => v.a, ['absente', 'rival', 'vie', 'morte', 'vaincu', 'coureur', 'parcours', 'plate', 'perdu', 'etape', 'voie', 'loin', 'attaque', 'affront', 'actif', 'gros', 'mordue', 'chute', 'pique', 'ronde', 'balant', 'pilon', 'tranche', 'abri', 'heurte']);
relayer(Voiture, v => v.a.c, ['allure', 'glisse', 'perte', 'auSol', 'tempsAir', 'saute', 'travers', 'charge', 'palier', 'turbo', 'surPlace', 'figure', 'volant', 'touche']);
const troupe = Array.from({ length: RIVAUX.length + 2 }, (_, i) => new Voiture(i)), [moi, chef] = troupe, voitures = [moi], rivaux = []; // troupe : toutes, même celles qui ne courent pas à ce palier

class Zombie {
  constructor(k) { this.tout = J.zombies[k]; this.b = this.tout.b; }
  get genre() { return NOMS.zombies[this.b.genre]; }
  get cible() { return this.b.cible < 0 ? null : voitures[this.b.cible] ?? null; }
  get corps() { return this.tout.vol && this.tout.entier ? this.tout.corps : null; }
  get prise() { return PRISES[this.tout.prise]; }
  get spectre() { return this.tout.spectre >= 0; }
  get maitre() { return this.spectre ? troupe[this.tout.spectre] : null; } // un revenant : la voiture à qui il obéit
}
relayer(Zombie, z => z.b, ['x', 'y', 'z', 'cap', 'phase', 'pousse', 'course', 'bip', 'repos']);
relayer(Zombie, z => z.tout, ['vol', 'monte', 'furie']);
const PRISES = [[0, Math.PI], [1, Math.PI], [2, Math.PI / 2], [3, -Math.PI / 2]], lieuPrise = ([k, cap], monte) => [...prise(k, monte), cap]; // où les enragés s'accrochent, et tournés vers où
const hausse = z => ZOMBIES[z.genre].taille ?? 1;

class Colosse {
  constructor(k) { this.c = J.colosses[k]; this.b = this.c.b; }
  get etat() { return this.c.absent ? 'absent' : ['marche', 'arme', 'frappe'][this.b.etat]; }
}
relayer(Colosse, c => c.b, ['x', 'y', 'z', 'cap', 'pas', 'bras', 't']); relayer(Colosse, c => c.c, ['vie']);

class Boss { // le méga-boss du circuit, s'il y en a un (blood/megaboss.blood) ; lieu, tourne et tourelle : là où on le voit, entre deux pas
  constructor() { const [corps, outil] = [17, 18].map(k => J.m.corps[k]); Object.assign(this, { b: J.boss, lieu: corps.vuP, tourne: corps.vuQ, tourelle: outil.vuQ, rocs: J.boss.rocs }); }
  get la() { return this.b.genre > 0; }
  get debout() { return this.b.genre > 0 && this.b.etat !== 9; }
}
relayer(Boss, x => x.b, ['genre', 'etat', 't', 'vie', 'y', 'allure', 'vire', 'chaleur', 'outil', 'rouleau', 'elan', 'bras', 'coupe']);

class Convoi { // le camion blindé, et ce qui va avec (blood/interieur.blood) ; lieu, tourne : là où on le voit, entre deux pas
  constructor() { const c = J.m.corps[19]; Object.assign(this, { d: J.dedans, lieu: c.vuP, tourne: c.vuQ, motos: J.dedans.motos, obus: J.dedans.obus }); }
  get roule() { return this.d.convoi === 1; }
  get largue() { return this.d.caisse > 0; }
  get escorte() { return this.d.escorte < 0 ? null : troupe[this.d.escorte]; }
  get aimant() { return this.d.aimant < 0 ? null : troupe[this.d.aimant]; }
}
relayer(Convoi, c => c.d, ['vie', 'x', 'y', 'z', 'cx', 'cy', 'cz', 'caisse', 'nbPieces']);

class Morceau {
  constructor(k) { const e = J.eclats[k]; Object.assign(this, { e, p: e.m.p, q: e.m.q, dim: e.dim }); }
  get age() { return this.e.m.age; }
  get couleur() { return hex(this.e.couleur); }
}
relayer(Morceau, m => m.e, ['roue', 'mou']);

class Objet { // une ligne de monde.js, posée
  constructor(k) { this.rangee = k; this.o = J.objets[k]; }
  get nom() { return NOMS.objets[this.o.nom]; }
  get type() { return TYPES[this.nom]; }
  get corps() { return this.o.corps < 0 ? null : J.m.corps[this.o.corps]; }
  get ligne() { return lireLigne(this.o.ligne); }
}
relayer(Objet, o => o.o, ['rang', 'casse', 'x', 'y', 'z', 'cap', 'pente']);
const lireLigne = ({ nom, x, z, cap, haut }) => [NOMS.objets[nom], x, z, cap, haut];

// Une liste dont les règles disent la longueur ; ce qu'elle contient se crée à la première fois
const reserves = new Map();
function ajuster(liste, n, creer) {
  let r = reserves.get(liste); if (!r) reserves.set(liste, r = []);
  while (r.length < n) r.push(creer(r.length));
  if (liste.length > n) liste.length = n;
  while (liste.length < n) liste.push(r[liste.length]);
}
const zombies = [], colosses = J.colosses.map((_, k) => new Colosse(k)), boss = new Boss(), convoi = new Convoi(), ble = J.ble, objets = [], flammes = [], morceaux = [], eclats = J.eclats.map((_, k) => new Morceau(k));
const pouvoirs = {}; // ceux en cours : secondes restantes
function relever() { // ce qui a pu changer de nombre pendant un appel
  ajuster(zombies, J.nbZombies, k => new Zombie(k)); ajuster(objets, J.nbObjets, k => new Objet(k)); ajuster(flammes, J.nbFlammes, k => J.flammes[k]);
  const n = J.nbMorceaux; morceaux.length = n; for (let k = 0; k < n; k++) morceaux[k] = eclats[J.morceaux[k]];
  const m = J.nbVoitures; voitures.length = m; rivaux.length = Math.max(0, m - 1); for (let k = 0; k < m; k++) { voitures[k] = troupe[J.voitures[k]]; if (k) rivaux[k - 1] = voitures[k]; }
  NOMS.pouvoirs.forEach((nom, k) => { const reste = J.pouvoirs[k]; if (reste) pouvoirs[nom] = reste; else if (nom in pouvoirs) delete pouvoirs[nom]; });
}

// ---------- Le circuit en cours ----------
let carte = CIRCUITS[0], lu = -1; // lu : le rang de celui dont les listes sont en place
const route = [], pistes = [], portes = [], passerelles = [], niveaux = [], LISTES = { route, pistes, portes, passerelles, niveaux }, prets = []; // prets : les circuits déjà lus, à ressortir tels quels
function parcourir(k) { // tout le monde change : route, relief, passerelles
  carte = CIRCUITS[lu = k]; const points = (l, n, d = 0) => Array.from({ length: n }, (_, i) => ({ x: l[(d + i) * 2], z: l[(d + i) * 2 + 1] }));
  if (!prets[k]) {
    const t = J.terrains[k], b = J.batis[k], AUCUN = -1;
    prets[k] = {
      route: points(t.route, t.nbRoute),
      pistes: t.pistes.slice(0, t.nbPistes).map((p, i) => ({ points: points(t.points, p.nombre, p.debut), chemin: b.chemins[i] !== AUCUN })), // sinon, elle suit une passerelle
      portes: b.portes.slice(0, b.nbPortes).map(({ x, z, cap }) => ({ x, z, cap })),
      passerelles: daller(t, b), niveaux: Array.from({ length: COTE }, (_, i) => t.niveaux.subarray(i * COTE, (i + 1) * COTE)),
    };
  }
  carte.bassins.forEach((b, i) => b.niveau = J.terrains[k].bassins[i].y); // la hauteur de l'eau, trouvée en creusant
  for (const nom in LISTES) LISTES[nom].splice(0, Infinity, ...prets[k][nom]);
  relireRetouches(k);
}
function daller(t, b) { // où dessiner chaque dalle, ses deux bords et ses piliers : les mêmes places que pour la physique
  const P = new Vector3(), Q = new Quaternion(), Q2 = new Quaternion(), un = new Vector3(1, 1, 1), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), l = Array.from({ length: b.nbPonts }, () => ({ dalles: [] }));
  for (let k = 0; k < t.nbDalles; k++) {
    const d = t.dalles[k], { portee, bord, piliers, hauts } = J.dalles[k], cap = Math.atan2(d.sinus, d.cosinus);
    Q.setFromAxisAngle(Y, cap).multiply(Q2.setFromAxisAngle(Z, Math.atan(d.pente)));
    const place = new Matrix4().compose(P.set(d.x, d.y, d.z), Q, un);
    l[t.dallesDe[k]].dalles.push({ place, portee, bord,
      bords: [-1, 1].map(s => new Matrix4().compose(P.set(portee / 2 - 0.25, 0, s * LARGEUR / 2), Q2.setFromAxisAngle(X, -s * PENCHE), un).premultiply(place)),
      piliers: [-1, 1].flatMap((s, i) => piliers[i] < 0 ? [] : [[new Matrix4().makeTranslation(d.x + Math.sin(cap) * s * 7.5, d.y - EPAISSEUR, d.z + Math.cos(cap) * s * 7.5), hauts[i]]]) });
  }
  return l;
}
const surRoute = i => route[((i % route.length) + route.length) % route.length];
const capRoute = i => demander('cap_route', i);
const pointRoute = (x, z) => { const k = rangRoute(x, z); return [k, Math.hypot(route[k].x - x, route[k].z - z)]; }; // le plus proche : [rang, distance]
const nature = (x, z) => ['route', 'terre', 'piste', 'sable', 'eau'][demander('nature', x, z)];
const dalle = (x, z) => !!demander('dalle', x, z); // béton plutôt que pelouse
const tablier = (x, z, y, dessous = false) => { const ici = demander('tablier', x, z, y, dessous); return ici > -1e8 ? { ici } : null; }; // la passerelle où l'on est, ou celle du dessus
const pesanteur = () => demander('pesanteur');

// ---------- La partie ----------
const COMPTES = ['zombie', 'coup', 'ecrase', 'toit', 'explosion', 'porte', 'tour', 'passerelle', 'colosse', 'sablier', 'casse', 'derapage', 'vol', 'figure', 'caisson'];
const TITRES = ['', 'Circuit gagné', 'Mission réussie', 'Roi du carnage', 'Plus un seul rival', () => partie.mission.perdu, 'Temps écoulé', 'Plus de vies', () => `${nomme(troupe[J.partie.meneur].a.f.nom)} a fini avant toi`];
const OUVERTS = [a => ({ mot: `Peinture « ${PEINTURES[a].nom} »`, teinte: PEINTURES[a].couleur }), a => ({ mot: `Circuit « ${CIRCUITS[a].nom} »` }), a => ({ mot: `Mission « ${CIRCUITS[a].mission.nom} »` }), (a, b) => ({ mot: `« ${CIRCUITS[a].nom} » en ${NIVEAUX[b].nom}` }), a => ({ mot: `Méga-boss « ${CIRCUITS[a].lieu.mission.nom} », dans ${CIRCUITS[a].nom}` }), a => ({ mot: `${nomme(a)} à vendre au garage` })];
const nomme = i => NOMS.vehicules[i], credits = n => `${n} crédits`;
class Partie {
  get mission() { return J.partie.mission < 0 ? null : MISSIONS[J.partie.mission] === 'boss' ? carte.lieu.mission : carte.mission; }
  get proie() { return J.partie.proie < 0 ? null : troupe[J.partie.proie]; }
  get meneur() { return J.partie.meneur < 0 ? null : troupe[J.partie.meneur]; }
  get titre() { const t = TITRES[J.partie.titre]; return typeof t === 'string' ? t : t(); }
  get renforts() { return [...J.partie.renforts.subarray(0, J.partie.nbRenforts)].map(i => troupe[i]); }
  get defis() { return carte.defis.filter((_, k) => J.partie.defis >> k & 1).map(d => d.mot); } // ceux de cette partie
  get ouvre() { return J.partie.ouverts.slice(0, J.partie.nbOuverts).map(({ genre, a, b }) => OUVERTS[genre](a, b)); }
  get nouveau() { const { nouveau: k, nouveauNiveau: n, nouvelleMission: m } = J.partie; return k < 0 ? null : [k, n, m]; }
  get suite() { const { suite: r, suitePrime: n } = J.partie; return r < 0 ? '' : `${SURNOMS[nomme(r)]} t’a échappé et reviendra plus fort. Prime : ${credits(n)}.`; }
}
relayer(Partie, () => J.partie, ['sautes', 'survie', 'vies', 'gagnee', 'verse', 'chrono', 'duree', 'score', 'jauge', 'combo', 'meilleur', 'lancee', 'compte', 'gaz', 'appui', 'finie', 'edition', 'garage', 'pause', 'essai', 'prochaine', 'arceaux', 'volMax', 'detruite', 'restants', 'soigne', 'rivalBattu', 'place', 'contresens']);
COMPTES.forEach((nom, k) => Object.defineProperty(Partie.prototype, nom, { get() { return J.partie.comptes[k]; }, set(x) { J.partie.comptes[k] = x; } }));
const partie = new Partie();

// ---------- Ce que les règles annoncent : des nombres, que la page change en images, en sons et en mots ----------
const FORMES = ['triangle', 'square', 'sawtooth', 'sine'];
const pouvoir = k => ({ ...POUVOIRS, ...SPECIAUX, ...CONVOI })[NOMS.pouvoirs[k]];
const TITRE = [
  () => '', a => ['', 'Turbo', 'Super turbo', 'Méga turbo'][a], a => ['Toupie', 'Salto avant', 'Salto arrière', 'Tonneau'][a], a => `${a} figures`, a => `${a > 1.8 ? 'Vol énorme' : a > 1.2 ? 'Grand vol' : 'Vol'} ${virgule(a)} s`,
  () => 'Écrasée', nomme, () => 'Coupée en deux', a => CARACTERES[NOMS.caracteres[a]].nom, a => ZOMBIES[NOMS.zombies[a]].prime?.[2] ?? '', () => 'Colosse', (a, b) => b && pouvoir(a).survie || pouvoir(a).nom,
  () => 'Grillée', () => 'Fauchée', () => 'Piquée', () => 'Découpée', () => 'Pulvérisée', (a, b) => `Check-point ${a}/${b}`, () => 'Raccourci', () => 'Réparée', () => '+1 vie',
  (a, b) => `Convoi détruit : ${pouvoir(a).nom} !  +${credits(b)}`, a => a ? 'Nid rasé : pouvoir chargé !' : 'Nid rasé', () => 'Raccourci ouvert !',
];
const PHRASES = {
  0: (type, points, s, combo, titre, a, b, tour) => {
    const quoi = TITRE[titre](a, b) + ((titre === 2 || titre === 3) && b ? `, vol ${virgule(b)} s` : '');
    return (COMPTES[type] === 'tour' ? `Tour ${tour} !  ` : quoi && quoi + '  ') + (s ? `+${virgule(s)} s` : `+${points}`) + (combo > 1 ? `  ×${combo}` : '');
  },
  1: n => `${n} figures différentes : boost !`, 2: () => 'Raté', 3: i => `${nomme(i)} entre en course !`, 4: (i, n) => `${nomme(i)} : à vendre pour ${n} crédits !`, 5: (i, n) => `${SURNOMS[nomme(i)]} est fini ! Prime : ${credits(n)}`, 7: () => 'Porteur de caisson !', 9: () => 'Un traqueur te chasse !',
  12: k => `${pouvoir(k).nom} : prêt !`, 13: k => `${pouvoir(k).nom} !`, 14: (i, k) => `${nomme(i)} : ${pouvoir(k).nom} !`, 15: vies => vies ? `Détruite, encore ${vies} vie${vies > 1 ? 's' : ''}` : 'Détruite', 16: () => 'Grimpeur ! Dérape ou saute',
  19: () => partie.mission.ordre, 20: i => `${SURNOMS[nomme(i)]} est de retour`, 21: n => `Défi réussi ! +${credits(n)}`, 22: (a, b) => `Dépôt ${a}/${b} !`, 23: () => 'Pas la place de sauter', 24: i => `${nomme(i)} entame son dernier tour !`,
  25: (i, k) => `${nomme(i)} a détruit le convoi : ${pouvoir(k).nom} !`, 26: () => 'Caisse larguée !', 27: i => `${nomme(i)} a pris la caisse`, 28: k => ['Un convoi blindé : détruis-le !', 'Un nid de zombies : rase-le !', 'Un barrage : fais sauter les barils !'][k],
};
const ANNONCES = {
  1: ([hz, duree, volume, forme, attente]) => dire('note', hz, duree, volume, FORMES[forme], attente), 2: l => dire('bouffee', ...l), 3: ([force, longueur, metal]) => dire('bruitDeChoc', force, longueur, !!metal), 4: ([f]) => dire('bruitMou', f), 5: ([f]) => dire('bruitSec', f),
  6: ([x, y, z, a, b, c, couleur, ...suite]) => dire('jeter', { x, y, z }, [a, b, c], hex(couleur), ...suite), 7: ([x, y, z, couleur]) => dire('onde', { x, y, z }, hex(couleur)), 8: ([cap]) => dire('regarder', cap),
  9: ([i]) => { troupe[i].habiller(); dire('vetir', troupe[i]); }, 10: ([i, x, y, z, force]) => dire('bosseler', troupe[i], { x, y, z }, force), 11: ([i]) => dire('calciner', troupe[i]), 12: ([i]) => dire('refaire', troupe[i]), 13: ([i, face]) => dire('arracher', troupe[i], face), 14: ([i]) => dire('couper', troupe[i]),
  15: ([i, force]) => dire('filmer', troupe[i], force), 16: () => dire('paysage'), 17: ([k]) => dire('montrer', objets[k]), 18: l => dire('garnir', Object.fromEntries(NOMS.objets.map((nom, k) => [nom, l[k]]))),
  19: ([taille, important, phrase, ...l]) => dire('annoncer', PHRASES[phrase](...l), taille, !!important), 20: ([n]) => dire('decompter', n || 'Partez !'), 21: () => dire('relire'), 22: () => { relireProgres(); garderProgres(); }, 24: ([k]) => memoire.ecrire('carnage-voiture', nomme(k)), 25: ([qui, loin]) => dire('crier', qui, loin), 26: ([taille, loin]) => dire('exploser', taille, loin), 27: ([x, y, z, force]) => dire('plouf', x, z, force),
};
function agir(nom, ...a) { // appelle une règle, puis fait ce qu'elle annonce
  regler(R); const rendu = appeler(nom, ...a); relireProgres(); suivre(); return rendu;
}
function suivre() {
  if (J.carte !== lu && J.batis[J.carte].pret) parcourir(J.carte);
  relever(); vider((code, l) => ANNONCES[code](l));
}
const voir = (nom, ...a) => { regler(R); return demander(nom, ...a); };

// ---------- Ce que le joueur a gagné, gardé sur son téléphone : crédits, voitures achetées, dernier circuit ouvert ----------
const progres = {};
let beta = false, cleProgres = '', voiture = 0;
function lireProgres() { // en bêta, tout est ouvert, dans une sauvegarde à part : la vraie progression ne bouge pas ; « carnage-progres » garde celle d'avant la remise à zéro
  beta = !!R.beta; cleProgres = beta ? 'carnage-progres-beta' : 'carnage-progres-2';
  const dernier = CIRCUITS.length - 1, tout = { credits: 999999, voitures: VEHICULES.map(v => v.nom), ouverts: NIVEAUX.map(() => dernier) };
  Object.assign(progres, { credits: 0, atelier: {}, speciaux: [], abattus: [], voitures: [VEHICULES[0].nom], rival: null, defis: [], peintures: null, couronnes: [], carriere: {}, appris: null, megas: 0, domptes: [], ouvert: 0, ouverts: null, circuit: 0, niveau: 0, survie: false, mission: 0, courses: null });
  try { Object.assign(progres, JSON.parse(memoire.lire(cleProgres))); } catch {}
  Object.assign(progres, beta && tout);
  progres.ouverts ??= [progres.ouvert, progres.ouvert - 1]; // une sauvegarde d'avant les niveaux : ce qu'elle avait gagné ouvre « Normal »
  progres.ouverts = NIVEAUX.map((_, n) => borne(progres.ouverts[n] ?? -1, n ? -1 : 0, dernier));
  if (!progres.courses) for (let n = NIVEAUX.length - 2; n >= 0; n--) if (progres.ouverts[n + 1] >= 0) progres.ouverts[n] = Math.max(progres.ouverts[n], Math.min(dernier, progres.ouverts[n + 1] + 1)); // un circuit ajouté après coup s'ouvre à qui a gagné le précédent
  progres.courses = NIVEAUX.map((_, n) => beta ? dernier : Math.max(progres.courses?.[n] ?? -1, progres.ouverts[n] - 1, progres.ouverts[n + 1] ?? -1)); // par niveau, la dernière course gagnée : elle ouvre la mission
  progres.appris ??= progres.credits || progres.voitures.length > 1 || progres.courses[0] >= 0 ? ['derapage', 'saut', 'figure', 'special'] : []; // qui a déjà joué connaît les gestes
  progres.peintures ??= progres.peinture >= 0 ? Object.fromEntries(VEHICULES.map(v => [v.nom, progres.peinture])) : {}; delete progres.peinture; // avant, une seule pour toutes les voitures
  delete progres.ouvert; // par niveau, le dernier circuit ouvert (−1 : aucun)
  progres.niveau = borne(progres.niveau | 0, 0, NIVEAUX.length - 1); if (progres.ouverts[progres.niveau] < 0) progres.niveau = 0;
  if (progres.circuit > dernier) { const boss = progres.circuit - dernier; progres.circuit = CIRCUITS.findIndex(c => c.lieu?.boss === boss); progres.mission = 2; } // avant, chaque méga-boss avait son circuit, après l'arène
  progres.circuit = borne(progres.circuit | 0, 0, dernier); progres.mission = +progres.mission || 0; confier();
  if (progres.mission === 2 && progres.circuit < dernier ? !megaOuvert(progres.circuit) : progres.circuit > progres.ouverts[progres.niveau]) J.progres.circuit = progres.circuit = Math.max(0, progres.ouverts[progres.niveau]);
}
const defisDe = f => CIRCUITS.flatMap((_, c) => [0, 1, 2].map(k => f(cleDefi(c, k), c * 3 + k))), CARRIERE = ['parties', 'victoires', 'temps', 'record', 'primes', 'epaves', 'zombies', 'tours', 'coupees', 'caissons'];
function confier() { // la progression, donnée aux règles
  const p = J.progres, g = progres, r = g.rival;
  Object.assign(p, { beta, credits: g.credits, rival: r ? NOMS.vehicules.indexOf(r.nom) : -1, force: r?.force, perdu: r?.perdu, circuit: g.circuit, niveau: g.niveau, survie: g.survie, mission: g.mission, megas: g.megas });
  VEHICULES.forEach(({ nom }, v) => { p.voitures[v] = g.voitures.includes(nom); p.speciaux[v] = g.speciaux.includes(nom); p.abattus[v] = g.abattus.includes(nom); p.peintures[v] = g.peintures[nom] ?? -1; PIECES.forEach((k, i) => { p.atelier[v * 3 + i] = borne(g.atelier[nom]?.[k] | 0, 0, ATELIER[k].prix.length); }); });
  defisDe((cle, k) => { p.defis[k] = g.defis.includes(cle); }); NIVEAUX.forEach((_, n) => { p.couronnes[n] = g.couronnes.includes(n); p.ouverts[n] = g.ouverts[n]; p.courses[n] = g.courses[n]; });
  for (const k of CARRIERE) p.carriere[k] = g.carriere[k] ?? 0;
  for (let k = 0; k < p.domptes.length; k++) p.domptes[k] = borne(g.domptes?.[k] | 0, 0, NIVEAUX.length);
}
function relireProgres() { // et relue, telle que les règles l'ont faite
  const p = J.progres, g = progres, possede = l => VEHICULES.filter((_, v) => l[v]).map(v => v.nom);
  voiture = p.voiture;
  Object.assign(g, { credits: p.credits, circuit: p.circuit, niveau: p.niveau, survie: !!p.survie, mission: p.mission, megas: p.megas, rival: p.rival < 0 ? null : { nom: nomme(p.rival), force: p.force, perdu: p.perdu } });
  g.voitures = possede(p.voitures); g.speciaux = possede(p.speciaux); g.abattus = possede(p.abattus); g.peintures = Object.fromEntries(VEHICULES.map(({ nom }, v) => [nom, p.peintures[v]]).filter(([, k]) => k >= 0)); g.defis = defisDe((cle, k) => p.defis[k] ? cle : null).filter(Boolean); g.couronnes = [...p.couronnes.keys()].filter(n => p.couronnes[n]); g.ouverts = [...p.ouverts]; g.courses = [...p.courses]; g.domptes = [...p.domptes];
  VEHICULES.forEach(({ nom }, v) => { const l = p.atelier.subarray(v * 3, v * 3 + 3); if (l.some(n => n) || g.atelier[nom]) g.atelier[nom] = Object.fromEntries(PIECES.map((k, i) => [k, l[i]]).filter(([, n]) => n)); });
  if (p.carriere.parties) for (const k of CARRIERE) g.carriere[k] = p.carriere[k];
}
function garderProgres() { memoire.ecrire(cleProgres, JSON.stringify(progres)); }

// ---------- L'éditeur : ce que le joueur a posé ou retiré, circuit par circuit ----------
let ajouts = [], retraits = []; // des lignes comme dans monde.js ; celles retirées, écrites en toutes lettres
const cle = l => JSON.stringify(l.slice(0, 5)), cleMonde = k => 'carnage-monde' + (k || '');
function confierRetouches(k) {
  let garde = null; try { garde = JSON.parse(memoire.lire(cleMonde(k))); } catch {}
  const r = J.retouches[k], poser = (l, ou) => { const bonnes = (l ?? []).filter(x => x?.[0] in TYPES).slice(0, ou.length); bonnes.forEach((x, i) => poserLigne(ou[i], x)); return bonnes.length; };
  r.nbAjouts = poser(garde?.ajouts, r.ajouts); r.nbRetraits = poser(garde?.retraits?.map(l => { try { return JSON.parse(l); } catch { return null; } }), r.retraits);
}
function relireRetouches(k) { const r = J.retouches[k]; ajouts = r.ajouts.slice(0, r.nbAjouts).map(lireLigne); retraits = r.retraits.slice(0, r.nbRetraits).map(l => cle(lireLigne(l))); }
function garderMonde() { relireRetouches(J.carte); memoire.ecrire(cleMonde(J.carte), JSON.stringify({ ajouts, retraits })); }
function poserObjet([nom, x, z, cap = 0, haut = 0]) { agir('poser', NOMS.objets.indexOf(nom), x, z, cap, haut); garderMonde(); }
function oterObjet(o) { agir('oter', o.rangee); garderMonde(); }

// ---------- Ce que la page demande aux règles ----------
const rang = v => NOMS.vehicules.indexOf(v.nom), piece = nom => PIECES.indexOf(nom), VUES = { moteur: 0, parechocs: 1, blindage: 2, special: 3 };
const charger = k => agir('charger', k), batir = () => agir('batir'), commencer = () => agir('commencer'), remettre = (v = moi) => agir('remettre', v.rang);
const viser3 = (type, c = carte) => voir('viser', CIRCUITS.indexOf(c), type === 'zombie');
const missionOuverte = (c, n) => !!voir('mission_ouverte', c, n), megaOuvert = c => !!voir('mega_ouvert', c);
const depotProche = () => J.partie.depots[voir('depot_proche')];
const chargee = () => !!voir('chargee'), utiliser = () => !!agir('utiliser');
const prixReparation = () => voir('prix_reparation'), reparable = () => !!voir('reparable'), payerReparation = () => !!agir('reparer');
const aMoi = v => !!voir('a_moi', rang(v)), auMaximum = v => !!voir('au_maximum', rang(v)), aSpecial = v => !!voir('a_special', rang(v)), specialAchetable = v => !!voir('special_achetable', rang(v));
const niveau = (v, nom) => J.progres.atelier[rang(v) * 3 + piece(nom)], niveauSuivant = (v, nom) => voir('niveau_suivant', rang(v), piece(nom));
const prixPiece = nom => { const prix = voir('prix_piece', piece(nom)); return prix < 0 ? undefined : prix; }, ameliorable = nom => !!voir('ameliorable', piece(nom)), ameliorer = nom => agir('ameliorer', piece(nom)); // rien au dernier niveau
const choisirVoiture = (k, vue) => agir('choisir', (k + VEHICULES.length) % VEHICULES.length, VUES[vue] ?? -1), essayer = (k = voiture) => agir('essayer', (k + VEHICULES.length) % VEHICULES.length);
const acheter = () => !!agir('acheter'), acheterSpecial = () => !!agir('acheter_special');
const peinturePermise = k => !!voir('peinture_permise', k), peindre = k => !!agir('peindre', k);
const tousFaits = k => !!voir('tous_faits', k), primeRival = (r, n) => Math.round(prime(r.force, NIVEAUX[n].gain) * R.primeRival);
const changerMode = () => agir('changer_mode'), changerStade = (k, n = progres.niveau) => agir('changer_stade', k, n);
const flamber = (p, taille) => agir('flamber', p.x, p.y, p.z, taille);
const encaisser = () => agir('encaisser'); // ce que le score a déjà rapporté ; jamais payé deux fois
function rentrer() { // au garage
  if (!!R.beta !== beta) { // le curseur a changé : l'autre sauvegarde
    if (partie.duree) encaisser(); partie.duree = 0; J.partie.nouveau = -1;
    lireProgres(); if (!aMoi(VEHICULES[voiture])) voiture = J.progres.voiture = 0; charger(progres.circuit);
  }
  agir('rentrer');
}
function cloturer() { // à la fin : les crédits versés, et le record d'avant
  const nom = `carnage-record-${partie.mission?.type === 'boss' ? 'boss' : partie.mission ? 'mission' : progres.survie ? 'survie' : 'chrono'}-${progres.circuit}${progres.niveau ? `-n${progres.niveau}` : ''}`, verses = agir('cloturer'), record = +memoire.lire(nom) || 0;
  if (partie.score > record) memoire.ecrire(nom, partie.score);
  return { credits: verses, record };
}
function pas(reel) { // un instant de jeu ; rend le temps écoulé dans le jeu
  regler(R); const dt = appeler('debuter', reel), debut = performance.now();
  for (let n = 0; n < 12 && appeler('avancer'); n++) if (performance.now() - debut > PAS * 1000) break; // un téléphone débordé saute des pas plutôt que de s'étouffer
  appeler('finir', reel, dt); suivre(); return dt;
}

lireProgres();
voiture = Math.max(0, VEHICULES.findIndex(v => v.nom === memoire.lire('carnage-voiture'))); if (!aMoi(VEHICULES[voiture])) voiture = 0;
J.progres.voiture = voiture; CIRCUITS.forEach((_, k) => confierRetouches(k));
agir('naitre');

export {
  brancher, borne, vers, hasard, flamber, memoire, R, origine, base, pouvoirs, pesanteur, etat, monde, CASE, N, DEMI, carte, route, surRoute, capRoute, pointRoute, niveaux, hauteur, nature, dalle, LARGEUR, EPAISSEUR, REBORD, pistes, portes, passerelles, tablier, sol,
  RAYON, NEUTRE, moi, chef, rivaux, voitures, troupe, remettre, PALIERS, TAILLE, MILIEU, TROUPE, zombies, hausse, lieuPrise, GEANT, PORTEE, ECRASE, colosses, boss, convoi, ble, MORCEAUX, morceaux, flammes,
  objets, charger, asseoir, batir, ajouts, retraits, poserObjet, oterObjet, partie, progres, beta, garderProgres, BUTS, viser3, tousFaits, primeRival, peinturePermise, peindre, missionOuverte, megaOuvert, depotProche, commencer, agir,
  prixReparation, reparable, payerReparation, encaisser, cloturer, aMoi, niveau, niveauSuivant, essayer, voiture, choisirVoiture, acheter, prixPiece, ameliorable, ameliorer, auMaximum, aSpecial, specialAchetable, acheterSpecial, chargee, utiliser, changerMode, changerStade, rentrer, pas,
};
