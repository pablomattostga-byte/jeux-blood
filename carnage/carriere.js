// Des mots pour ce qui dure d'une partie à l'autre : les surnoms, le nom des défis sur le téléphone, les conseils de la première course.
// Les règles du rival, des défis et de la carrière sont en Blood (blood/partie.blood).

// ---------- Le surnom de chaque rival attitré ----------
export const SURNOMS = { Anguille: 'Le Notaire', Toupie: 'Tournis', Teigne: 'Mâche-Tôle', Guillotine: 'Sans-Tête', Puce: 'Pique-Assiette', Scorpion: 'Tonton Venin', Enclume: 'Gros Pardon', Faucheuse: 'Mamie Moisson', Bourrasque: 'Courant d’Air', Mastodonte: 'Petit Louis' };

// ---------- Sous quel nom un défi gagné est retenu ----------
export const cleDefi = (circuit, k) => `${circuit}-${k}`;

// ---------- Les conseils : un mot au bon moment, jusqu'à ce que le geste soit fait ----------
export const CONSEILS = {
  depart: { mot: 'Appuie sur Gaz juste après le 3, et garde-le : départ boosté !', quand: s => s.compte > 3, fait: s => s.appui > 2 && s.appui <= 3 },
  derapage: { mot: 'Garde Dérapage dans le virage, puis lâche : turbo !', quand: s => s.duree > 5 && s.allure > 17 && s.auSol, fait: s => s.derapage > 0 },
  saut: { mot: 'Saut passe par-dessus les obstacles.', quand: s => s.duree > 18 && s.allure > 12 && s.auSol, fait: s => s.saute },
  figure: { mot: 'En l’air, pousse le rond de gauche vers le haut, le bas ou un côté, et touche Figure.', quand: s => s.vol > 0.15 && s.haut > 1.6, fait: s => s.figure > 0 },
  pivot: { mot: 'À l’arrêt, garde Dérapage et tourne : tu pivotes sur place, puis lâche : boost !', quand: s => s.duree > 30 && Math.abs(s.allure) < 2.5 && s.auSol, fait: s => s.surPlace },
  special: { mot: 'Ton pouvoir est chargé : touche-le !', quand: s => s.pret, fait: s => s.pouvoir },
};
export const DUREE_CONSEIL = 5;
export const conseiller = (situation, appris) => Object.keys(CONSEILS).find(k => !appris.includes(k) && CONSEILS[k].quand(situation)) ?? null;
