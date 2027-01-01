// Ce qui dure d'une partie à l'autre : le rival attitré, les défis, la carrière, les conseils de la première course.
// Que des fonctions pures : elles reçoivent l'état et rendent une réponse, sans rien toucher ni afficher.

// ---------- Le rival attitré : celui que tu as abîmé et laissé filer revient à la course suivante, plus fort, avec une prime sur sa tête ----------
export const SURNOMS = { Anguille: 'Le Notaire', Toupie: 'Tournis', Teigne: 'Mâche-Tôle', Guillotine: 'Sans-Tête', Puce: 'Pique-Assiette', Scorpion: 'Tonton Venin', Enclume: 'Gros Pardon', Faucheuse: 'Mamie Moisson', Bourrasque: 'Courant d’Air', Mastodonte: 'Petit Louis' };
const FORCE_MAX = 5, PEINTURE_RIVAL = '#211c1a';
export const prime = (rival, gain = 1) => Math.round((500 + 400 * (rival.force - 1)) * gain);
export const affuter = (type, { force }) => ({ ...type, couleur: PEINTURE_RIVAL, surnom: SURNOMS[type.nom], solidite: type.solidite * (1.2 + 0.25 * force), allure: type.allure * (1 + 0.03 * force) });
// voitures : { nom, vie, perdu, affront, vaincu, chef } ; rend le rival de la prochaine course, ou null
export function designer(voitures, rival, duree) {
  const lui = rival && voitures.find(v => v.nom === rival.nom);
  if (lui) return lui.vaincu ? null : { ...rival, force: Math.min(FORCE_MAX, rival.force + 1), perdu: rival.perdu | lui.perdu };
  if (rival || duree < 15) return rival ?? null; // il n'était pas de la partie : il attend la suivante
  const mieux = voitures.filter(v => !v.vaincu && !v.chef && v.affront > 0.1).sort((a, b) => b.affront - a.affront)[0];
  return mieux ? { nom: mieux.nom, force: 1, perdu: mieux.perdu | 1 } : null; // au moins une pièce en moins : on le reconnaît
}

// ---------- Les défis : trois par circuit (monde.js), gagnés une fois pour toutes ----------
export const cleDefi = (circuit, k) => `${circuit}-${k}`;
export const reussis = (defis, circuit, partie, moi, faits) => defis.map((d, k) => k).filter(k => !faits.includes(cleDefi(circuit, k)) && defis[k].si(partie, moi));
export const tousFaits = (defis, circuit, faits) => defis.length > 0 && defis.every((_, k) => faits.includes(cleDefi(circuit, k)));

// ---------- La carrière : des totaux ----------
const COMPTES = { epaves: 'explosion', zombies: 'zombie', tours: 'tour', coupees: 'coupee', caissons: 'caisson' };
export function additionner(carriere, partie) {
  const c = { parties: 0, victoires: 0, temps: 0, record: 0, primes: 0, ...carriere };
  c.parties++; c.victoires += +partie.gagnee; c.temps += partie.duree; c.record = Math.max(c.record, partie.score); c.primes += +partie.rivalBattu;
  for (const k in COMPTES) c[k] = (c[k] ?? 0) + partie[COMPTES[k]];
  return c;
}

// ---------- Les conseils : un mot au bon moment, jusqu'à ce que le geste soit fait ----------
export const CONSEILS = {
  derapage: { mot: 'Garde Dérapage dans le virage, puis lâche : turbo !', quand: s => s.duree > 5 && s.allure > 17 && s.auSol, fait: s => s.derapage > 0 },
  saut: { mot: 'Saut passe par-dessus les obstacles.', quand: s => s.duree > 18 && s.allure > 12 && s.auSol, fait: s => s.saute },
  figure: { mot: 'En l’air, touche Figure et garde une direction.', quand: s => s.vol > 0.15 && s.haut > 1.6, fait: s => s.figure > 0 },
  special: { mot: 'Ton pouvoir est chargé : touche-le !', quand: s => s.pret, fait: s => s.pouvoir },
};
export const DUREE_CONSEIL = 5;
export const conseiller = (situation, appris) => Object.keys(CONSEILS).find(k => !appris.includes(k) && CONSEILS[k].quand(situation)) ?? null;
