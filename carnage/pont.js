// Le pont vers les règles, écrites en Blood (dossier blood/, compilé dans noyau.js). Aucune règle ici : on leur donne le livre (monde.js) et les réglages,
// on les appelle, on lit leur état sur place, et on fait passer ce qu'elles ont à montrer ou à faire entendre.
import { Color } from 'three';
import NOYAU, { RANGS } from './noyau.js';
import { Vecteur, Rotation } from './physique.js';
import { ATELIER, BUTIN, BUTS, CARACTERES, CHEF_DES, CIRCUITS, CONVOI, DURETE, NEUTRE, NIVEAUX, PALIERS, PEINTURES, POUVOIRS, RIVAUX, SAUT, SPECIAUX, TYPES, VEHICULES, ZOMBIES } from './monde.js';

const module = await WebAssembly.compile(Uint8Array.from(atob(NOYAU), c => c.charCodeAt(0)));
const B = (await WebAssembly.instantiate(module)).exports;
B.__wasm_call_ctors?.();

// ---------- L'état du jeu, lu et écrit sur place ----------
// Tout est réservé ici, une fois : Blood ne demande plus rien ensuite, sa mémoire ne déménage donc jamais.
const TAILLE = B.carnage_taille(); if (TAILLE !== RANGS['regles.Jeu'][0]) throw new Error('noyau.js : les rangs ne sont pas ceux des règles');
const ADRESSE = B.blood_alloc(TAILLE, 16) >>> 0, ETABLI = B.blood_alloc(64, 16) >>> 0;
const N = new Float64Array(B.memory.buffer), U = new Uint32Array(B.memory.buffer); U.fill(0, ADRESSE >> 2, ADRESSE + TAILLE >> 2);

const camel = s => s.replace(/_(.)/g, (_, c) => c.toUpperCase()), vues = {}, autres = {};
const garde = (objet, nom, value) => { Object.defineProperty(objet, nom, { value }); return value; }; // la vue d'un champ se crée à la première lecture
function acces(nom, rang, type) {
  if (type === 'f64') return { get() { return N[this.ou + rang >> 3]; }, set(x) { N[this.ou + rang >> 3] = +x || 0; } };
  if (type === 'u32') return { get() { return U[this.ou + rang >> 2]; }, set(x) { U[this.ou + rang >> 2] = x; } };
  if (type === 'u64') return { get() { return U[this.ou + rang >> 2]; }, set(x) { U[this.ou + rang >> 2] = x; U[(this.ou + rang >> 2) + 1] = 0; } }; // des comptes : toujours petits
  if (typeof type === 'string') return { get() { return garde(this, nom, vue(type, this.ou + rang)); } };
  const [de, combien] = type;
  if (de === 'f64' || de === 'u32') return { get() { const d = this.ou + rang >> (de === 'f64' ? 3 : 2); return garde(this, nom, (de === 'f64' ? N : U).subarray(d, d + combien)); } };
  return { get() { const pas = RANGS[de][0]; return garde(this, nom, Array.from({ length: combien }, (_, k) => vue(de, this.ou + rang + k * pas))); } };
}
function vue(type, ou) {
  vues[type] ??= (() => {
    const base = { 'solides.Vec3': Vecteur, 'solides.Quat': Rotation }[type] ?? Object, classe = class extends base { constructor(ou) { super(); this.ou = ou; } };
    for (const [nom, [rang, t]] of Object.entries(RANGS[type][1])) Object.defineProperty(classe.prototype, camel(nom), { configurable: true, ...acces(camel(nom), rang, t) });
    for (const [nom, vrai] of Object.entries(autres[type] ?? {})) Object.defineProperty(classe.prototype, nom, { get() { return this[vrai]; }, set(x) { this[vrai] = x; } });
    return classe;
  })();
  return new vues[type](ou);
}
export function renommer(type, noms) { // d'autres noms pour les mêmes champs
  for (const nom in noms) (autres[type] ??= {})[nom] = noms[nom];
}
export const J = vue('regles.Jeu', ADRESSE);

// ---------- Le livre : les tables de monde.js, en nombres ----------
export const NOMS = { objets: Object.keys(TYPES), zombies: Object.keys(ZOMBIES), pouvoirs: [...Object.keys(POUVOIRS), ...Object.keys(SPECIAUX), ...Object.keys(CONVOI)], caracteres: Object.keys(CARACTERES), pieces: Object.keys(ATELIER), vehicules: VEHICULES.map(v => v.nom) };
export const MISSIONS = ['fuite', 'depots', 'meute', 'chef', 'finale', 'boss'], PATES = 'TBCMP';
const couleur = c => c ? parseInt(c.slice(1), 16) : 0, teintes = {};
export const hex = n => teintes[n] ??= '#' + n.toString(16).padStart(6, '0');
const ranger = (v, l) => N.set(l, v.ou >> 3); // une ligne de nombres, à la place d'une structure qui n'a que ça
const remplir = (liste, l, f) => l.forEach((x, k) => f(liste[k], x));
const poserPiece = (v, [l, h, e, x, y, z, c, angle = 0]) => ranger(v, [l, h, e, x, y, z, couleur(c), angle]);
const poserButin = (v, [nom, e, voie = 0, haut = 0]) => ranger(v, [NOMS.objets.indexOf(nom), e, voie, haut]);
export const poserLigne = (v, [nom, x, z, cap = 0, haut = 0]) => ranger(v, [NOMS.objets.indexOf(nom), x, z, cap, haut, -1]);
function poserChemin(v, { par = [], butin = BUTIN }) { v.nbPar = par.length * 2; v.par.set(par.flat()); v.nbButin = butin.length; remplir(v.butin, butin, poserButin); }
function poserFiche(f, v) { // un véhicule du garage, ou un rival
  const p = { ...NEUTRE, ...v }, { masse = 0, solidite = v.solidite ?? 0, allure = v.allure ?? 0 } = v.chef ?? {};
  for (const k of Object.keys(RANGS['conduite.Profil'][1])) f.profil[k] = p[k];
  f.caisse.set(p.caisse); f.cabine.set(p.cabine);
  Object.assign(f, { nom: NOMS.vehicules.indexOf(p.nom), coup: p.coup, terrain: p.terrain, sable: p.sable ?? p.terrain, route: p.route, hors: p.hors, eau: p.eau, degats: p.degats, special: Object.keys(SPECIAUX).indexOf(p.special), atout: Object.keys(SPECIAUX).indexOf(p.special), couleur: couleur(p.couleur), metal: -1, prix: p.prix, trophee: p.trophee ?? -1, masseChef: masse, solidite, allure,
    caractere: NOMS.caracteres.indexOf(p.caractere), des: p.des });
}
const MEMBRES = ZOMBIES.errant.blocs, GEANT = ZOMBIES.colosse;
const corpsDe = ({ teinte, plus = [] }) => [...MEMBRES.map(b => [...b.slice(0, 6), '#' + new Color(b[6]).multiply(new Color(...teinte)).getHexString()]), ...plus];
function poserGenre(v, z) {
  const pieces = z === GEANT ? [...GEANT.blocs, ...GEANT.bras.map(b => [...b.slice(0, 4), b[4] + 2.8, ...b.slice(5)])] : corpsDe(z), [fois, points] = z.prime ?? [1, 10];
  Object.assign(v, { des: z.des, attente: z.attente, meute: z.meute, enHorde: z.enHorde, taille: z.taille ?? 1, large: z.large ?? 0.32, fois, points, plus: !!z.plus, nbPieces: pieces.length }); remplir(v.pieces, pieces, poserPiece);
}
function poserModele(v, t) {
  Object.assign(v, { masse: t.masse ?? -1, casse: t.casse, prime: !!t.prime, secondes: t.prime?.[0], points: t.prime?.[1], explose: t.explose, rampe: t.rampe, milieu: t.milieu, nbBlocs: t.blocs.length, nbEclats: t.eclats.length });
  remplir(v.blocs, t.blocs, poserPiece); remplir(v.eclats, t.eclats, poserPiece);
}
function poserCircuit(v, c) {
  Object.assign(v, { graine: c.graine, relief: c.relief, allure: c.allure, ville: !!c.ville, arene: c.arene, tours: c.but.tour, zombies: c.but.zombie, invites: c.invites, mission: MISSIONS.indexOf(c.mission.type), temps: c.mission.temps, combien: c.mission.combien,
    proie: NOMS.vehicules.indexOf(c.mission.proie), ensemble: c.mission.ensemble, nbDefis: c.defis.length, nbObstacles: c.obstacles.length, nbRoute: c.route.length * 2, nbChemins: c.chemins.length, nbPonts: c.passerelles.length, nbObjets: c.objets.length, nbDebris: c.debris?.length ?? 0, nbBassins: c.bassins.length });
  if (c.lieu) { const { boss, x, z, r, fond, mission, cloture } = c.lieu; Object.assign(v.lieu, { genre: boss, x, z, r, fond, temps: mission.temps, nbCloture: cloture.length }); remplir(v.lieu.cloture, cloture, poserLigne); }
  if (c.dedans) { const { ronde, largages } = c.dedans; v.nbRonde = ronde.length * 2; v.ronde.set(ronde.flat()); v.nbLargages = largages.length * 2; v.largages.set(largages.flat()); }
  v.obstacles.set(c.obstacles.map(o => NOMS.objets.indexOf(o))); v.route.set(c.route.flat());
  if (c.ville) { v.mailles.set(c.mailles); v.plan.set([...c.ville.join('')].map(q => PATES.indexOf(q))); }
  remplir(v.chemins, c.chemins, poserChemin); remplir(v.objets, c.objets, poserLigne); remplir(v.debris, c.debris ?? [], poserPiece); remplir(v.bassins, c.bassins, (b, l) => Object.assign(b, { x: l.x, z: l.z, r: l.r, fond: l.fond, rive: l.rive, onde: l.onde }));
  remplir(v.ponts, c.passerelles, (p, l) => { Object.assign(p, { de: l.de, a: l.a, cote: l.cote, trou: l.trou, elan: l.elan ?? 0.7, lance: l.lance ?? 0, pose: l.pose ?? 0, nbBonus: l.bonus.length }); remplir(p.bonus, l.bonus, poserButin); });
}
{
  const L = J.livre, pouvoirs = { ...POUVOIRS, ...SPECIAUX, ...CONVOI };
  remplir(L.vehicules, VEHICULES, poserFiche); remplir(L.rivaux, RIVAUX, poserFiche); remplir(L.modeles, Object.values(TYPES), poserModele); remplir(L.genres, Object.values(ZOMBIES), poserGenre); remplir(L.circuits, CIRCUITS, poserCircuit);
  remplir(L.caracteres, Object.values(CARACTERES), (v, c) => Object.assign(v, { portee: c.portee, hargne: c.hargne, calme: c.calme }));
  L.primes.set(Object.values(CARACTERES).map(c => c.prime ?? 1)); L.gains.set(NIVEAUX.map(n => n.gain)); L.departs.set(NIVEAUX.map(n => n.depart)); L.allures.set(NIVEAUX.map(n => n.allure)); L.renfort.set(NIVEAUX.map(n => n.coureurs)); L.fuyard.set(NIVEAUX.map(n => n.fuyard)); L.durete.set(['agressivite', 'allure', 'solidite', 'brutalite', 'degats'].flatMap(k => DURETE[k])); L.chefDes = CHEF_DES;
  L.prix.set(NOMS.pieces.flatMap(p => ATELIER[p].prix)); L.par.set([ATELIER.moteur.par.vitesse, ATELIER.moteur.par.acceleration, ATELIER.parechocs.par.coup, ATELIER.blindage.par.degats]);
  NOMS.pouvoirs.forEach((k, i) => { L.durees[i] = pouvoirs[k].duree ?? 0; L.couleurs[i] = couleur(pouvoirs[k].couleur); });
  L.paliers.set(PALIERS.flatMap(p => p ? [couleur(p.couleur), p.duree, ...p.prime] : [0, 0, 0, 0])); L.peintures.set(PEINTURES.flatMap(p => [couleur(p.couleur), p.metal])); L.survie.set([...NIVEAUX.map(n => n.survie), BUTS.zombie[1]]);
  poserChemin(L.saut, { butin: SAUT }); poserChemin(L.butin, {});
  J.graine = Math.random() * 4294967296;
}

// ---------- Appeler ----------
const REGLES = ['regles.Reglages', 'conduite.Reglages'].map(t => Object.keys(RANGS[t][1]).map(camel)); // les réglages que chaque structure attend, dans l'ordre
export function regler(R) { REGLES[0].forEach((nom, k) => N[(J.r.ou >> 3) + k] = R[nom]); REGLES[1].forEach((nom, k) => { if (nom in R) N[(J.conduite.ou >> 3) + k] = R[nom]; }); }
export const appeler = (nom, ...a) => B['carnage_' + nom](ADRESSE, ...a); // peut changer l'état : vider ensuite la file
export const demander = appeler; // une question : l'état n'en bouge pas
export const prime = (force, gain) => B.carnage_prime(force, gain);

// Ce que les règles ont à dire, dans l'ordre : f(code, nombres)
export function vider(f) {
  const { echo } = J, n = echo.nb, l = echo.l; echo.nb = 0;
  for (let i = 0; i < n; i += l[i + 1] + 2) f(l[i], l.subarray(i + 2, i + 2 + l[i + 1]));
}

// Interroger le terrain
export const hauteur = (x, z) => B.carnage_hauteur(ADRESSE, x, z);
export const sol = (x, z, alt = -Infinity) => B.carnage_sol(ADRESSE, x, z, alt);
export const surRoute = (x, z) => B.carnage_sur_route(ADRESSE, x, z); // le rang du point de route le plus proche
export const gene = (x, y, z, r) => B.carnage_gene(ADRESSE, x, y, z, r) === 1; // un mur à cet endroit ?
const reponse = new Float64Array(B.memory.buffer, ETABLI, 8);
export function asseoir(nom, x, z, cap = 0, haut = 0) { // où et comment un objet repose sur le relief
  B.carnage_asseoir(ADRESSE, NOMS.objets.indexOf(nom), x, z, cap, haut, ETABLI); const [y, pente, qx, qy, qz, qw] = reponse;
  return { x, y, z, cap, pente, q: { x: qx, y: qy, z: qz, w: qw } };
}
export function prise(k, monte) { B.carnage_lieu_prise(k, monte, ETABLI); return [reponse[0], reponse[1], reponse[2]]; } // où est un grimpeur accroché, vu de ma voiture
