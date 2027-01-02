// Le monde en données. Chaque circuit (en bas) : une boucle de points, une graine pour le relief et le remplissage, des objets posés.
export const PORTES = 10; // check-points le long de la route

// caisse [longueur, hauteur, largeur], cabine [longueur, hauteur, largeur, position] : ce qui cogne ; modele : ce qu'on voit (carrosseries.js) ; capot : où le moteur dépasse
const FORMES = {
  teigne: { modele: 'teigne', caisse: [4, 0.64, 1.8], cabine: [1.9, 0.56, 1.44, -0.25], capot: [1.16, 0.42] },
  toupie: { modele: 'toupie', caisse: [3.1, 0.6, 1.8], cabine: [1.6, 0.55, 1.1, 0], capot: [-0.9, 0.72] },
  scorpion: { modele: 'scorpion', caisse: [3.9, 0.6, 1.95], cabine: [1.1, 0.62, 0.9, -0.2], capot: [-1.3, 0.3] },
  bourrasque: { modele: 'bourrasque', caisse: [4.6, 0.6, 2.1], cabine: [0.7, 1.1, 1.5, -1.45], capot: [-0.66, 0.9] },
  guillotine: { modele: 'guillotine', caisse: [4.9, 0.5, 2], cabine: [1, 0.4, 0.7, 0], capot: [-1, 0.4] },
  mastodonte: { modele: 'mastodonte', caisse: [4.6, 1.1, 2.4], cabine: [1.4, 0.6, 1.5, 0.1], capot: [1.45, 0.98] },
  faucheuse: { modele: 'faucheuse', caisse: [5.2, 1.2, 2.5], cabine: [1, 0.7, 1.2, 1.5], capot: [-0.4, 1.0] },
  buggy: { modele: 'compacte', caisse: [3.1, 0.6, 1.6], cabine: [1.3, 0.62, 1.25, -0.2], capot: [-0.68, 0.6] },
  enclume: { modele: 'enclume', caisse: [4.5, 0.9, 2.1], cabine: [1.3, 0.75, 1.8, 0.8], capot: [1.95, 0.98] },
  anguille: { modele: 'anguille', caisse: [4.3, 0.5, 1.75], cabine: [1.5, 0.42, 1.3, -0.45], capot: [0.98, 0.34] },
  benne: { modele: 'benne', caisse: [5.6, 1.3, 2.5], cabine: [3.6, 1.1, 2.3, -0.8], capot: [1.75, 1.98] },
  pompier: { modele: 'pompier', caisse: [5.6, 1.2, 2.4], cabine: [5.2, 1, 2.2, 0], capot: [2.2, 1.9] },
  grue: { modele: 'grue', caisse: [5.5, 1.1, 2.3], cabine: [1.5, 1.05, 2, 1.55], capot: [0.35, 0.85] },
  corbillard: { modele: 'ambulance', caisse: [5.4, 1.1, 2.3], cabine: [3.8, 1.2, 2.1, -0.7], capot: [2.1, 0.8] },
};
// L'atelier : trois niveaux par pièce, prix en crédits ; par : ce que chaque niveau multiplie
export const ATELIER = {
  moteur: { nom: 'Moteur', prix: [600, 1500, 3500], par: { vitesse: 1.04, acceleration: 1.08 } },
  parechocs: { nom: 'Pare-chocs', prix: [500, 1200, 3000], par: { coup: 1.15 } },
  blindage: { nom: 'Blindage', prix: [500, 1200, 3000], par: { degats: 0.92 } },
};

// Les véhicules à choisir. Chaque chiffre multiplie le réglage général ; ce qui n'est pas écrit vaut 1.
// masse, vitesse, acceleration, direction, adherence, coup (dégâts et projection),
// terrain (vitesse perdue hors de la route), sable et eau (de même, là ; en dessous de 0, ils la poussent), route et hors (adhérence sur la route, et ailleurs) ; en dérapage : controle (serrer ou élargir au volant), courbe, angle,
// charge (plus petit = turbo plus vite prêt), rose (de même, pour le troisième palier seulement), turbo ; vol (figures et boosts en l'air).
// Chacune a son atout, que « mot » annonce ; ceux qui ne sont pas des chiffres sont dans blood/atouts.blood.
export const VEHICULES = [
  { nom: 'Teigne', special: 'rage', mot: 'Bonne partout. Ses enchaînements durent presque deux fois plus longtemps.', couleur: '#e0451f', ...FORMES.teigne },
  { nom: 'Puce', special: 'bond', prix: 1000, mot: 'Vive et agile. Ses figures et ses boosts en l’air comptent double.', couleur: '#17b5a5', ...FORMES.buggy,
    masse: 0.6, vitesse: 0.92, acceleration: 1.25, adherence: 1.4, coup: 0.7, terrain: 0.8, eau: 1.1, controle: 1.15, courbe: 1.15, vol: 2 },
  { nom: 'Toupie', special: 'tourbillon', prix: 1500, mot: 'Elle vire sur place, et son boost rose arrive bien plus tôt. Mais un rien la couche.', couleur: '#2fa88a', ...FORMES.toupie,
    masse: 0.5, vitesse: 0.95, acceleration: 1.3, direction: 1.2, adherence: 1.2, coup: 0.65, terrain: 0.9, eau: 1.2, controle: 1.3, courbe: 1.3, angle: 1.2, charge: 0.85, rose: 0.25, degats: 1.1, roulis: 1.3 },
  { nom: 'Scorpion', special: 'dard', prix: 2000, mot: 'Né dans les dunes : il va plus vite dans le sable que sur la route. Mais il casse vite.', couleur: '#e8d414', ...FORMES.scorpion,
    masse: 0.75, acceleration: 1.15, adherence: 1.1, coup: 0.75, terrain: 0.25, sable: -0.5, eau: 1.3, controle: 1.1, courbe: 1.05, angle: 1.15, degats: 1.15 },
  { nom: 'Anguille', special: 'arc', prix: 2500, mot: 'Dans l’eau, elle va deux fois plus vite. Le turbo monte vite, mais elle cogne peu.', couleur: '#e2437f', ...FORMES.anguille,
    masse: 0.85, vitesse: 1.1, coup: 0.8, terrain: 1.3, eau: -2, controle: 1.2, courbe: 1.1, angle: 1.3, charge: 0.75 },
  { nom: 'Bourrasque', special: 'souffle', prix: 3000, mot: 'Ni l’eau ni le sable ne la ralentissent. Prévois loin : elle ne freine pas.', couleur: '#1f7a8c', ...FORMES.bourrasque,
    masse: 0.9, vitesse: 1.06, adherence: 0.6, coup: 0.9, terrain: 0.05, sable: 0, eau: 0, controle: 1.1, angle: 1.3, charge: 0.8, frein: 0.5 },
  { nom: 'Enclume', special: 'onde', prix: 4000, mot: 'Lente à lancer, pénible à dévier. Percuter un rival ne lui prend pas un km/h.', couleur: '#d99a1c', ...FORMES.enclume,
    masse: 2.4, vitesse: 0.9, acceleration: 0.8, direction: 0.8, adherence: 0.85, coup: 1.6, terrain: 0.4, eau: 0.6, controle: 0.7, courbe: 0.85, angle: 0.8, charge: 1.2, degats: 0.75 },
  { nom: 'Guillotine', special: 'couperet', prix: 5000, mot: 'Lancée à fond sur la route, plus aucun zombie ne l’arrête. Perdue ailleurs, et fragile.', couleur: '#ece4d2', ...FORMES.guillotine,
    masse: 0.7, vitesse: 1.35, allure: 1.22, acceleration: 1.45, direction: 1.1, adherence: 1.35, route: 1.25, coup: 0.8, terrain: 1.3, eau: 1.5, controle: 0.9, courbe: 1.1, angle: 1.05, charge: 1.15, turbo: 0.7, degats: 1.5 },
  { nom: 'Mastodonte', special: 'pietinement', prix: 6500, mot: 'À l’aise partout hors des routes. Un rival déjà mal en point, il lui roule dessus.', couleur: '#6c3fd0', ...FORMES.mastodonte,
    masse: 2.2, vitesse: 0.95, acceleration: 0.95, direction: 0.9, adherence: 0.95, coup: 1.5, terrain: 0.1, hors: 1.25, eau: 0.3, controle: 0.75, courbe: 0.9, charge: 1.15, degats: 0.8, roulis: 1.5 },
  { nom: 'Faucheuse', special: 'moisson', prix: 8000, mot: 'Lente et large. Chaque zombie fauché la répare un peu.', couleur: '#e07a1c', ...FORMES.faucheuse,
    masse: 2.8, vitesse: 0.86, acceleration: 0.8, direction: 0.8, adherence: 0.9, coup: 1.8, terrain: 0.4, eau: 0.6, controle: 0.65, courbe: 0.8, angle: 0.8, charge: 1.25, degats: 0.8 },
  // Les voitures des chefs : à vendre seulement après avoir détruit le chef du circuit (chef : ce qu'il vaut comme adversaire)
  { nom: 'Broyeuse', special: 'machoires', trophee: 0, prix: 9000, mot: 'Treize tonnes. Elle traverse caisses, murets et conteneurs, et s’en répare.', couleur: '#7d8a2e', ...FORMES.benne,
    masse: 3.2, vitesse: 0.88, acceleration: 0.75, direction: 0.75, adherence: 0.85, coup: 2, terrain: 0.3, eau: 0.5, controle: 0.6, courbe: 0.8, angle: 0.8, charge: 1.3, degats: 0.7, chef: { masse: 3.4, solidite: 6, allure: 1 } },
  { nom: 'Brasier', special: 'feu', trophee: 1, prix: 10000, mot: 'Rapide en ligne droite. Les explosions ne lui font rien : elles la poussent.', couleur: '#c4271a', ...FORMES.pompier,
    masse: 2.6, vitesse: 1.12, acceleration: 0.95, direction: 0.88, adherence: 1, coup: 1.6, terrain: 0.6, eau: 0.3, controle: 0.85, courbe: 0.95, angle: 0.9, charge: 1.1, degats: 0.75, chef: { masse: 2.8, solidite: 7, allure: 1.12 } },
  { nom: 'Corbillard', special: 'cortege', trophee: 2, prix: 12000, mot: 'Lourd et vif. Chaque rival détruit lui rend de la vie et le relance.', couleur: '#3a3342', ...FORMES.corbillard,
    masse: 2, vitesse: 1.12, acceleration: 1.2, adherence: 1.1, coup: 1.7, terrain: 0.6, eau: 0.8, controle: 1, courbe: 1, degats: 0.7, chef: { masse: 2.4, solidite: 6, allure: 1.2 } },
  { nom: 'Massue', special: 'boulet', trophee: 3, prix: 14000, mot: 'Sa boule suit l’élan : sur le côté en dérapage, droit devant si tu piles.', couleur: '#2b5fa8', ...FORMES.grue,
    masse: 2.9, vitesse: 1, acceleration: 0.9, direction: 0.9, adherence: 1, coup: 1.9, terrain: 0.4, eau: 0.5, controle: 0.85, courbe: 0.95, angle: 1, charge: 1.05, degats: 0.65, chef: { masse: 3.2, solidite: 7.5, allure: 1.18 } },
];

// Les caractères : portee = distance où elle s'occupe de toi (m), hargne et calme = durée d'une attaque puis du répit (s),
// prime = ce que rapporte sa destruction (×). Leur façon de conduire est dans « decider ».
export const CARACTERES = {
  chef: { nom: 'Chef', portee: 110, hargne: 14, calme: 3, prime: 5 }, // le bélier du circuit, en pire ; il ne revient pas une fois détruit
  pilote: { nom: 'Pilote', portee: 0, hargne: 0, calme: 9 }, // ne pense qu'à la course
  belier: { nom: 'Bélier', portee: 70, hargne: 9, calme: 5 }, // charge par-derrière
  crampon: { nom: 'Crampon', portee: 55, hargne: 10, calme: 4 }, // colle et pousse de côté
  bouchon: { nom: 'Bouchon', portee: 60, hargne: 10, calme: 5 }, // passe devant et freine
  kamikaze: { nom: 'Kamikaze', portee: 150, hargne: 12, calme: 9 }, // se laisse doubler, puis fonce tout droit dans le coffre
  zinzin: { nom: 'Zinzin', portee: 35, hargne: 5, calme: 4 }, // zigzague, puis se jette sur toi
  froussard: { nom: 'Froussard', portee: 45, hargne: 3, calme: 0, prime: 2 }, // s'enfuit
};

// La difficulté : un palier de 0 à 9 = le circuit (0 à 3) + 2 × le niveau choisi (0 à 3). « des » (rivaux, zombies) : le palier où ils arrivent.
// Gagner la course d'un circuit ouvre sa mission et le même circuit au niveau au-dessus ; réussir la mission ouvre le circuit suivant. gain : ce que valent les crédits ;
// depart : la part du temps de départ ; allure et coureurs : combien de fois plus vite vont ceux qui font la course, et combien s'y ajoutent ; survie : combien de fois plus de tours ; fuyard : combien de fois plus il résiste, en plus de son blindage.
export const NIVEAUX = [
  { nom: 'Facile', gain: 1, depart: 1, allure: 1, coureurs: 0, survie: 1.3, fuyard: 1 }, { nom: 'Normal', gain: 1.4, depart: 1, allure: 1, coureurs: 0, survie: 1.6, fuyard: 1 },
  { nom: 'Difficile', gain: 2, depart: 0.8, allure: 1.08, coureurs: 1, survie: 2, fuyard: 1.9 }, { nom: 'Enfer', gain: 3, depart: 0.7, allure: 1.15, coureurs: 2, survie: 2, fuyard: 5.5 },
];
export const DURETE = { // par palier : ce qui multiplie les réglages
  agressivite: [0.35, 0.55, 0.75, 0.9, 1, 1.15, 1.3, 1.45, 1.6, 1.7],
  allure: [0.85, 0.9, 0.95, 0.98, 1, 1.03, 1.06, 1.09, 1.12, 1.14],
  solidite: [1.1, 1.15, 1.2, 1.2, 1.25, 1.3, 1.4, 1.5, 1.6, 1.7], // une épave l'est pour de bon : elle se mérite
  brutalite: [0.5, 0.7, 0.85, 1, 1, 1.1, 1.2, 1.3, 1.4, 1.4],
  degats: [0.6, 0.75, 0.9, 1, 1, 1.1, 1.2, 1.35, 1.5, 1.5], // ceux que tu reçois
};
export const CHEF_DES = 1, CHEFS = 4; // CHEFS : combien de voitures de chef, une par circuit

// La meute : les voitures du garage, une de chaque, repeintes en couleurs usées. Ce qu'elles valent vient de leur fiche ; seul le caractère change.
const rival = (nom, des, caractere, couleur) => {
  const { masse = 1, vitesse = 1, allure = vitesse, degats = 1, modele, caisse, cabine, capot } = VEHICULES.find(v => v.nom === nom);
  return { nom, des, caractere, couleur, modele, caisse, cabine, capot, masse, solidite: masse ** 0.7 / degats, allure };
};
export const RIVAUX = [
  rival('Anguille', 0, 'pilote', '#4a7f9c'), rival('Toupie', 0, 'zinzin', '#c9a24f'), rival('Teigne', 0, 'crampon', '#5f6f4a'), rival('Guillotine', 0, 'pilote', '#4b4a55'), rival('Puce', 0, 'froussard', '#b0753c'),
  rival('Scorpion', 0, 'belier', '#8a3a2a'), rival('Enclume', 0, 'belier', '#6d7178'), rival('Faucheuse', 1, 'bouchon', '#7c8450'), rival('Bourrasque', 2, 'kamikaze', '#a8604a'), rival('Mastodonte', 3, 'crampon', '#8a6f5a'),
];

// Une seule sorte d'objet. Un bloc : longueur, hauteur, épaisseur, x, y, z, couleur, angle.
// masse 0 = fixe ; casse = vitesse du choc qui le brise (m/s) ; prime = [secondes, points]
const arc = (n, clair, sombre) => { // des blocs de plus en plus penchés, pour monter sans buter
  const blocs = [];
  for (let k = 0, x = 0, y = 0; k < n; k++) {
    const a = (k + 0.5) * 0.043, c = Math.cos(a), s = Math.sin(a);
    blocs.push([2, 6, 10, x + c + s * 3, y + s - c * 3, 0, k % 2 ? clair : sombre, a]);
    x += c * 2; y += s * 2;
  }
  return blocs;
};
export const TYPES = {
  tremplin: { libelle: 'Tremplin', masse: 0, blocs: arc(7, '#d6d1ca', '#bdb8b1'), rampe: 13.8 }, // rampe : sa longueur au sol
  envol: { libelle: 'Grande rampe', masse: 0, blocs: arc(9, '#f2e6d0', '#ff5a2b'), rampe: 17.5 },
  gradin: { libelle: 'Gradins', masse: 0, blocs: [[13.4, 16, 7, 0, 7, 0, '#6b625a']] }, // plus haut que ce qu'on voit : on ne saute pas par-dessus
  projecteur: { libelle: 'Projecteur', masse: 0, blocs: [[2.2, 20, 2.2, 0, 9, 0, '#55504b']] },
  hangar: { libelle: 'Hangar', masse: 0, blocs: [[24, 7, 18, 0, 0, 0, '#a39a90']] },
  immeuble: { libelle: 'Immeuble', masse: 0, blocs: [[14, 20, 14, 0, 7, 0, '#8d8a94']] },
  tour: { libelle: 'Grande tour', masse: 0, blocs: [[16, 42, 16, 0, 16, 0, '#7d7a86']] },
  boutique: { libelle: 'Boutiques', masse: 0, blocs: [[26, 9, 12, 0, 1.5, 0, '#a08a78']] },
  pavillon: { libelle: 'Maison', masse: 0, blocs: [[13, 7, 9, 0, 1.5, 0, '#d8d2c4']] },
  muret: { libelle: 'Muret de béton', masse: 0, prime: [0, 10], blocs: [[5, 1.9, 0.9, 0, 0.35, 0, '#a5a09a']], eclats: [ // seule la Broyeuse le casse, comme le conteneur
    [1.3, 0.7, 0.8, -1.7, 0.35, 0, '#a5a09a'], [1.1, 0.6, 0.8, -0.4, 0.3, 0, '#948f89'], [1.4, 0.8, 0.8, 1.1, 0.4, 0, '#b0aba5'], [0.9, 0.6, 0.7, 2, 0.9, 0, '#a5a09a'], [1, 0.5, 0.7, -1.2, 1, 0, '#b0aba5'], [0.9, 0.45, 0.7, 0.3, 1, 0, '#948f89']] },
  rocher: { libelle: 'Rocher', masse: 0, blocs: [[3.9, 3.6, 3.3, 0, 0.5, 0, '#a08c72']] },
  conteneur: { libelle: 'Conteneur', masse: 0, prime: [0, 20], blocs: [[9, 3.2, 2.5, 0, 1, 0, '#8a4a26']], eclats: [
    [4.2, 2.4, 0.12, -2.1, 1.3, 1.2, '#8a4a26'], [4.2, 2.4, 0.12, 2.1, 1.3, 1.2, '#7c4222'], [4.2, 2.4, 0.12, -2.1, 1.3, -1.2, '#7c4222'], [4.2, 2.4, 0.12, 2.1, 1.3, -1.2, '#8a4a26'], [4.4, 0.12, 2.4, -2.2, 2.6, 0, '#96532c'], [4.4, 0.12, 2.4, 2.2, 2.6, 0, '#8a4a26'], [0.12, 2.4, 2.3, 4.4, 1.3, 0, '#6e3a1e'], [0.12, 2.4, 2.3, -4.4, 1.3, 0, '#6e3a1e']] },
  garee: { libelle: 'Voiture garée', masse: 800, blocs: [[4, 1.15, 1.8, 0, 0.72, 0, '#8d8a94']] },
  bus: { libelle: 'Camion en travers', masse: 2500, blocs: [[10, 2.9, 2.6, 0, 1.55, 0, '#c98f2b']] },
  caisse: { libelle: 'Caisse', masse: 50, casse: 4, prime: [0.3, 5], blocs: [[1.4, 1.4, 1.4, 0, 0.7, 0]], eclats: [
    [1.4, 0.7, 0.2, 0, 0.35, -0.6, '#b98a55'], [1.4, 0.7, 0.2, 0, 1.05, -0.6, '#a67844'], [1.4, 0.7, 0.2, 0, 0.35, 0.6, '#a67844'], [1.4, 0.7, 0.2, 0, 1.05, 0.6, '#b98a55'],
    [0.2, 1.4, 1, -0.6, 0.7, 0, '#96693a'], [0.2, 1.4, 1, 0.6, 0.7, 0, '#96693a'], [1, 0.2, 1, 0, 1.3, 0, '#c79a63']] },
  baril: { libelle: 'Gros baril explosif', masse: 140, casse: 4, prime: [1.5, 50], explose: 1.6, blocs: [[1.6, 2.2, 1.6, 0, 1.1, 0]], eclats: [ // explose : taille du souffle, 1 = une voiture
    [1.6, 0.7, 1.6, 0, 0.35, 0, '#d42a1e'], [1.64, 0.6, 1.64, 0, 1, 0, '#f2e6d0'], [1.6, 0.7, 1.6, 0, 1.65, 0, '#d42a1e'], [1.2, 0.2, 1.2, 0, 2.1, 0, '#2b2827'], [0.5, 0.34, 1.7, 0, 1, 0, '#1d1b1a']] },
  arbre: { libelle: 'Arbre', masse: 70, casse: 6, prime: [0, 2], blocs: [[0.6, 5, 0.6, 0, 2.5, 0]], eclats: [
    [0.45, 1.6, 0.45, 0, 0.8, 0, '#6b4a33'], [0.45, 1.4, 0.45, 0, 2.3, 0, '#6b4a33'], [2.4, 1.6, 2.4, 0, 3.7, 0, '#8f7c45'], [1.5, 1.2, 1.5, 0, 5, 0, '#a08a50']] }, // chaque circuit a le sien : « plante »
  feuillu: { libelle: 'Arbre de jardin', masse: 70, casse: 6, prime: [0, 2], blocs: [[0.6, 5, 0.6, 0, 2.5, 0]], eclats: [
    [0.45, 1.6, 0.45, 0, 0.8, 0, '#6b4a33'], [0.45, 1.4, 0.45, 0, 2.3, 0, '#6b4a33'], [2.2, 1.6, 2.2, 0, 3.7, 0, '#5f7a3c'], [1.5, 1.2, 1.5, 0, 5, 0, '#708a45']] },
  horde: { libelle: 'Horde de zombies', blocs: [], eclats: [], fantome: [[1, 2, 1, 0, 1, 0, '#8fd14a'], [1, 2, 1, 3, 1, 2, '#8fd14a'], [1, 2, 1, 2, 1, -3, '#8fd14a']] },
  sablier: { libelle: 'Sablier', blocs: [], prime: [0, 100], eclats: [
    [1.7, 0.25, 1.7, 0, 0.9, 0, '#ffd23f'], [1, 0.6, 1, 0, 1.3, 0, '#fff3c0'], [0.4, 0.4, 0.4, 0, 1.75, 0, '#ffd23f'], [1, 0.6, 1, 0, 2.2, 0, '#fff3c0'], [1.7, 0.25, 1.7, 0, 2.65, 0, '#ffd23f'],
    [0.35, 70, 0.35, 0, 38, 0, '#ffe88a']] },
  caisson: { libelle: 'Caisson de pouvoir', blocs: [], prime: [0, 100], eclats: [
    [1.5, 0.3, 1.5, 0, 0.6, 0, '#2b2540'], [1.3, 0.9, 1.3, 0, 1.2, 0, '#8a5cff'], [1.5, 0.3, 1.5, 0, 1.8, 0, '#2b2540'], [1.4, 0.35, 0.35, 0, 1.2, 0, '#f4f0ff'], [0.35, 0.35, 1.4, 0, 1.2, 0, '#f4f0ff']] },
  // ce qui ferme les terrains des méga-boss, aussi haut que les gradins ; et les bottes de paille
  bocage: { libelle: 'Haie et peupliers', masse: 0, blocs: [[14.4, 16, 5, 0, 7, 0, '#5d6b38']] },
  falaise: { libelle: 'Falaise', masse: 0, blocs: [[14.4, 20, 7, 0, 9, 0, '#a48c70']] },
  palissade: { libelle: 'Palissade', masse: 0, blocs: [[14.4, 16, 2, 0, 7, 0, '#c8c4ba']] },
  botte: { libelle: 'Botte de paille', masse: 160, casse: 5, prime: [0, 10], blocs: [[1.7, 1.8, 1.8, 0, 0.9, 0]], eclats: [
    [1.5, 0.3, 0.8, 0, 0.2, 0.4, '#d9b860'], [1.5, 0.3, 0.8, 0, 0.2, -0.4, '#c9a650'], [1.4, 0.3, 0.8, 0, 0.8, 0.5, '#e6c874'], [1.4, 0.3, 0.8, 0, 0.9, -0.5, '#d9b860'], [1.3, 0.3, 0.8, 0, 1.4, 0.2, '#c9a650'], [1.3, 0.3, 0.8, 0, 1.6, -0.3, '#e6c874']] },
  digue: { libelle: 'Digue de sel', masse: 0, blocs: [[14.4, 16, 5, 0, 7, 0, '#e6dfd2']] },
  // l'intérieur de la carte (blood/interieur.blood) : un nid cède à un choc assez vif, un barrage seulement à une explosion
  nid: { libelle: 'Nid de zombies', masse: 0, casse: 9, blocs: [[4.4, 3, 4.4, 0, 1.3, 0]], eclats: [
    [1.8, 0.14, 0.4, 0.8, 1.2, 0.6, '#6b4a2e'], [1.6, 0.14, 0.4, -0.8, 1.6, -0.6, '#573b24'], [1.7, 0.14, 0.36, 0, 2.2, 0.9, '#7a5636'], [1.1, 0.1, 0.8, 0.7, 0.9, -1, '#8a4a26'], [0.6, 0.6, 0.6, -1, 0.7, 0.8, '#3d2b2a'], [0.7, 0.5, 0.7, 0.2, 0.6, 0.1, '#4a2f2c'], [0.35, 0.35, 0.35, 0.4, 2.6, 0, '#e3d6b8'], [0.5, 0.12, 0.12, -0.5, 2.1, 0.2, '#e3d6b8'], [0.5, 0.12, 0.12, 0.9, 1.7, 0, '#e3d6b8'], [0.5, 0.4, 0.5, -0.2, 1.1, -0.9, '#5e1f26']] },
  barrage: { libelle: 'Barrage à faire sauter', masse: 0, blocs: [[14.4, 3.6, 1.8, 0, 1.4, 0]], eclats: [-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6].map((x, i) => [1.3, 0.9 + (i % 3) * 0.2, 0.8, x, 1 + (i % 2) * 1.2, 0, i % 2 ? '#a5a09a' : '#8d8a94']) },
};

// Ce que donnent les caissons, à tour de rôle dans l'ordre de la carte. duree en secondes, sans durée l'effet est immédiat.
// Le pouvoir propre à chaque voiture (special) : acheté à l'atelier, chargé par le score. court : ce qui tient sur le bouton.
export const SPECIAUX = {
  rage: { nom: 'Rage', court: 'Rage', duree: 8, couleur: '#ff3b1f', mot: 'tes coups font trois fois plus mal, et tu ne sens presque plus les leurs. Chaque épave ou zombie la prolonge d’une seconde.' },
  bond: { nom: 'Puce sauteuse', court: 'Bond', couleur: '#17b5a5', mot: 'un bond géant qui écrase la voiture la plus proche devant toi, et retourne celles d’à côté.' },
  onde: { nom: 'Onde de choc', court: 'Onde', couleur: '#ffb02e', mot: 'elle saute et retombe de tout son poids. Zombies fauchés, voitures retournées à 25 m.' },
  arc: { nom: 'Court-circuit', court: 'Arc', duree: 6, couleur: '#5fe3ff', mot: 'un arc électrique frappe tout ce que tu frôles. Les voitures calent et partent en toupie.' },
  tourbillon: { nom: 'Tourbillon', court: 'Tourne', duree: 7, couleur: '#3fd6ae', mot: 'elle tourne sur elle-même, lames sorties. Tout ce qui approche est découpé et éjecté.' },
  dard: { nom: 'Dard', court: 'Pique', duree: 7, couleur: '#8dff3a', mot: 'la queue pique la voiture la plus proche et la catapulte. Puis la suivante.' },
  souffle: { nom: 'Coup de vent', court: 'Vent', duree: 6, couleur: '#bfeaf2', mot: 'l’hélice s’emballe : elle te propulse, et balaie tout ce qui est derrière toi.' },
  couperet: { nom: 'Couperet', court: 'Coupe', duree: 6, couleur: '#ff4a4a', mot: 'une pointe de vitesse, et tout ce que tu touches est tranché net.' },
  pietinement: { nom: 'Piétinement', court: 'Écrase', duree: 8, couleur: '#a06bff', mot: 'tes roues doublent de taille. Tu passes sur les voitures et tu les aplatis.' },
  moisson: { nom: 'Moisson', court: 'Fauche', duree: 8, couleur: '#ffc861', mot: 'le rouleau aspire zombies et voitures, et les recrache derrière. Chaque zombie te répare un peu.' },
  machoires: { nom: 'Mâchoires', court: 'Broie', duree: 8, couleur: '#c8d84a', mot: 'ta benne aspire ce qui est devant toi et le broie. Chaque prise te répare un peu.' },
  feu: { nom: 'Traînée de feu', court: 'Feu', duree: 8, couleur: '#ff7a1f', mot: 'tu laisses un mur de flammes derrière toi. Ceux qui te collent prennent feu.' },
  cortege: { nom: 'Cortège', court: 'Cortège', duree: 12, couleur: '#b9a4ff', mot: 'les zombies morts se relèvent et se jettent sur tes rivaux.' },
  boulet: { nom: 'Boulet', court: 'Boulet', duree: 7, couleur: '#6fb0ff', mot: 'la boule de démolition tourne au bout de sa chaîne. Tout ce qu’elle touche traverse la rue.' },
};
// Ceux du convoi, tirés au hasard pour qui le détruit, toi ou un rival
export const CONVOI = {
  escorte: { nom: 'Escorte', duree: 20, couleur: '#ffb02e' }, // deux motos blindées foncent sur qui l'approche
  aimant: { nom: 'Aimant', duree: 12, couleur: '#5fe3ff' }, // épaves, caisses et barils tournent autour, et servent de bouclier
  frappe: { nom: 'Frappe', couleur: '#ff2a12' }, // trois obus sur les trois mieux classés
};
export const POUVOIRS = {
  nitro: { nom: 'Nitro', duree: 8 }, // turbo sans fin
  lune: { nom: 'Lune', duree: 15 }, // la gravité tombe : sauts immenses
  seisme: { nom: 'Séisme', couleur: '#ff7a1f' }, // tout s'envole autour
  lourd: { nom: 'Poids lourd', duree: 15 }, // quatre fois plus lourde, le sol ne la freine plus
  explosif: { nom: 'Zombies explosifs', duree: 20 },
  panne: { nom: 'Panne générale', duree: 10 }, // les adversaires n'ont plus de moteur
  temps: { nom: 'Rallonge', survie: 'Réparation' }, // du chrono ; en mode Survie, une voiture neuve
};

// Les passerelles : une grande rampe au bord de la route, un saut, puis une route en l'air qui coupe le virage et retombe plus loin.
// de et a : points de route (un tous les 2,5 m) ; cote : -1 à gauche, 1 à droite ; trou : où sauter, entre 0 et 1 (0 = pas de trou), elan : hauteur du petit tremplin juste avant ;
// lance, pose : sur combien de mètres elle prolonge sa rampe, puis arrive dans l'axe de la route (0 : selon sa longueur). Un saut tout droit, même en turbo, doit retomber dessus.
// bonus : [type, position entre 0 et 1, décalage vers la droite, hauteur au-dessus du tablier]. Que du bon : ni caisse ni baril, elles sont déjà plus longues et plus risquées.
const PASSERELLES_DUNES = [
  { de: 20, a: 88, cote: 1, trou: 0, lance: 60, pose: 55, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
  { de: 233, a: 309, cote: 1, trou: 0, pose: 80, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
  { de: 449, a: 521, cote: 1, trou: 0, lance: 60, pose: 55, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
  { de: 602, a: 682, cote: -1, trou: 0, lance: 60, pose: 80, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
  { de: 750, a: 830, cote: -1, trou: 0.75, lance: 150, pose: 80, bonus: [['horde', 0.6, 0], ['sablier', 0.775, 0, 1.2], ['caisson', 0.92, 0]] },
];

// Les zombies. errant : passif, en horde. enrage : isolé, il court vers toi et s'accroche. colosse : rare, lent, il arrête une voiture.
// gonfle : mêlé à la horde, il éclate en nuage vert qui emporte ses voisins. hurleur : tant qu'il crie, la horde est enragée.
// porteur : il fuit avec un caisson de pouvoir. kamikaze : il court vers toi avec une caisse d'explosifs.
// nombre : le réglage qui dit combien ; attente : secondes avant d'en revoir un ; plus : ce qu'il a en plus du corps commun.
// blocs : longueur, hauteur, épaisseur, x, y, z, couleur ; teinte multiplie les couleurs.
export const ZOMBIES = {
  errant: { teinte: [1, 1, 1], blocs: [
    [0.3, 0.8, 0.26, 0, 0.4, -0.17, '#b06a48'], [0.3, 0.8, 0.26, 0, 0.4, 0.17, '#b06a48'], [0.38, 0.75, 0.7, 0, 1.15, 0, '#2f3a52'],
    [0.42, 0.42, 0.42, 0.05, 1.75, 0, '#4fb06c'], [0.75, 0.17, 0.17, 0.45, 1.4, -0.28, '#4fb06c'], [0.75, 0.17, 0.17, 0.45, 1.3, 0.28, '#4fb06c']] },
  enrage: { nombre: 'enrages', des: 2, pluriel: 'grimpeurs', attente: 20, meute: true, teinte: [1.1, 0.4, 0.6], taille: 1.12 },
  traqueur: { nombre: 'traqueurs', des: 3, pluriel: 'traqueurs', attente: 22, teinte: [0.45, 0.36, 0.78], taille: 1.55, large: 0.6, prime: [3, 100, 'Traqueur'], plus: [
    [0.7, 0.6, 1.15, -0.1, 1.45, 0, '#454a63'], [0.4, 0.45, 0.4, 0.05, 1.62, -0.45, '#565c7a'], [0.4, 0.45, 0.4, 0.05, 1.62, 0.45, '#565c7a'], [0.3, 0.3, 0.3, 0.2, 1.3, 0, '#ff6a1f'], [0.5, 0.12, 0.12, -0.35, 1.75, -0.2, '#e3d6b8'], [0.5, 0.12, 0.12, -0.35, 1.75, 0.2, '#e3d6b8']] },
  gonfle: { nombre: 'gonfles', des: 1, pluriel: 'gonflés', attente: 6, enHorde: true, teinte: [1.15, 1.2, 0.35], large: 0.7, plus: [
    [1.15, 1.05, 1.25, 0.1, 1.15, 0, '#b5d83a'], [0.35, 0.35, 0.35, 0.6, 1.4, 0.3, '#e6f07a'], [0.3, 0.3, 0.3, 0.62, 1, -0.32, '#e6f07a'], [0.35, 0.35, 0.35, -0.2, 1.7, 0.45, '#e6f07a'], [0.3, 0.3, 0.3, -0.4, 1.3, -0.5, '#e6f07a']] },
  hurleur: { nombre: 'hurleurs', des: 2, pluriel: 'hurleurs', attente: 18, enHorde: true, prime: [3, 50, 'Hurleur'], teinte: [1.35, 0.95, 2.6], taille: 1.35, plus: [
    [0.08, 0.3, 0.26, 0.27, 1.62, 0, '#14080f'], [0.3, 0.35, 0.5, -0.12, 2.05, 0, '#f4f0ff'], [0.16, 0.9, 0.5, -0.24, 1.6, 0, '#f4f0ff']] },
  porteur: { nombre: 'porteurs', des: 0, pluriel: '', attente: 30, teinte: [1, 1, 1], plus: [
    [0.85, 0.85, 0.85, -0.6, 1.35, 0, '#8a5cff'], [0.9, 0.16, 0.9, -0.6, 0.98, 0, '#2b2540'], [0.9, 0.16, 0.9, -0.6, 1.72, 0, '#2b2540'], [0.92, 0.6, 0.2, -0.6, 1.35, 0, '#f4f0ff']] },
  kamikaze: { nombre: 'kamikazes', des: 3, pluriel: 'porteurs de bombe', attente: 12, teinte: [0.5, 0.45, 0.45], plus: [
    [0.8, 0.9, 0.95, -0.55, 1.35, 0, '#d42a1e'], [0.84, 0.2, 0.99, -0.55, 1.35, 0, '#ffd23f'], [0.1, 0.5, 0.1, -0.55, 2, 0, '#1d1b1a'], [0.24, 0.24, 0.24, -0.55, 2.3, 0, '#fff0b0']] },
  colosse: { des: 4, pluriel: 'colosses', epaule: [0.1, 2.8], blocs: [
    [0.8, 1.2, 0.75, 0, 0.6, -0.55, '#3b3a4a'], [0.8, 1.2, 0.75, 0, 0.6, 0.55, '#3b3a4a'], [1.4, 1.7, 2.2, 0, 2, 0, '#5d3f58'], [0.5, 1, 1.6, 0.75, 1.7, 0, '#7db942'],
    [1.2, 0.6, 2.8, 0, 2.9, 0, '#7db942'], [0.75, 0.7, 0.75, 0.45, 3.35, 0, '#8fd14a'], [0.06, 0.15, 0.16, 0.84, 3.42, -0.18, '#ffb02e'], [0.06, 0.15, 0.16, 0.84, 3.42, 0.18, '#ffb02e']],
  bras: [[0.55, 1.9, 0.55, 0, -0.85, -1.65, '#7db942'], [0.55, 1.9, 0.55, 0, -0.85, 1.65, '#7db942'], [0.9, 0.8, 0.9, 0, -2, -1.65, '#8a4a26'], [0.9, 0.8, 0.9, 0, -2, 1.65, '#8a4a26']] },
};

// Les dépôts : trois gros barils empilés, sur des sommets et dans des creux loin de la route.
const depot = (x, z, haut = 0) => [['baril', x, z - 0.95, 0, haut], ['baril', x, z + 0.95, 0, haut], ['baril', x, z, 0, haut + 2.23]];

// Ce qui attend dans un bassin (ses bassins : le milieu, le rayon, la profondeur, la largeur de la rive, de combien le bord ondule, les teintes du fond et du bord)
const baignade = (x, z, k = 1) => [['caisson', x, z, 0, 0.9], ['sablier', x + 11 * k, z + 9, 0, 0.7], ['horde', x - 10 * k, z + 6, 0], ['caisse', x + 4, z - 13 * k, 0.3], ['caisse', x + 6.5, z - 12 * k, 0.9]];

// Posés à la main : [type, x, z, cap, hauteur au-dessus du sol]
const OBJETS_DUNES = [
  ...baignade(180, -40), ...depot(168, -46),
  // sur la route, à droite : on peut les éviter par la gauche
  ['tremplin', 283.2, -77.3, -2.33], ['tremplin', -31.1, -242.7, -0.86],
  // la ruelle : des immeubles, un bus en travers, un cul-de-sac
  ['immeuble', -165, -144, 0], ['immeuble', -141, -144, 0], ['immeuble', -117, -144, 0],
  ['immeuble', -165, -107, 0], ['immeuble', -141, -107, 0], ['immeuble', -117, -107, 0], ['immeuble', -88, -125.5, 0],
  ['bus', -147, -128, 0.6], ['baril', -128, -120, 0], ['baril', -126, -133, 0], ['caisse', -110, -122, 0], ['caisse', -110, -127, 0.4], ['caisse', -110, -131, 0],
  ['horde', -120, -125, 0], ['sablier', -101, -125.5, 0],
  // le hangar : assez d'élan sur le tremplin et on atterrit sur le toit
  ['envol', 10, -17, 1.57], ['hangar', 10, -54, 1.57], ['sablier', 10, -54, 0, 3.4], ['horde', 32, -40, 0],
  // le saut du sud-est, sablier en plein vol
  ['tremplin', 170, 150, 0], ['sablier', 201, 150, 0, 3], ['horde', 215, 135, 0],
  // la cour piégée, à l'extérieur
  ...[0, 1, 2, 3, 4, 5].flatMap(i => [['caisse', 238 + i * 4.5, 305, 0.2 * i], ['caisse', 238 + i * 4.5, 325, 0.3 * i]]),
  ['baril', 240, 311, 0], ['baril', 258, 318, 0], ['baril', 249, 322, 0], ['bus', 232, 316, 1.4], ['horde', 250, 314, 0], ['sablier', 250, 315, 0],
  // les sommets et les coins perdus
  ['sablier', 150, -30, 0], ['sablier', -200, 180, 0], ['sablier', -340, -310, 0], ['sablier', 368, -330, 0],
  ['horde', -65, -5, 0], ['horde', 165, -45, 0], ['horde', -190, 60, 0], ['horde', 40, 105, 0], ['bus', 190, -120, 2],
  // les caissons : derrière les collines, au fond de la ruelle, dans les coins ; aucun n'est annoncé
  ...[[-320, -80], [-144, -120], [40, -112], [160, 32], [24, 88], [80, 152], [352, 152], [-88, -344], [192, -336], [104, -352], [88, -16], [144, 344], [-112, 328], [-344, 312], [-336, -264]].map(([x, z]) => ['caisson', x, z]),
  ...[[50, -125], [-210, -155], [320, 100], [260, 170], [180, -310], [175, 350], [-135, 350], [-350, 65], [350, -85], [-350, -70], [-55, 350]].flatMap(([x, z]) => depot(x, z)),
  ...depot(10, -62, 3.5), // sur le toit du hangar
];

// Un village en ruine : deux rangées d'immeubles, un bus en travers, un cul-de-sac. (x, z) : le milieu.
const village = (x, z) => [
  ...[-24, 0, 24].flatMap(d => [['immeuble', x + d, z - 18.5, 0], ['immeuble', x + d, z + 18.5, 0]]), ['immeuble', x + 53, z, 0],
  ['bus', x - 6, z - 2.5, 0.6], ['baril', x + 13, z + 5.5, 0], ['baril', x + 15, z - 7.5, 0], ['caisse', x + 31, z + 3, 0], ['caisse', x + 31, z - 2, 0.4], ['horde', x + 21, z, 0], ['sablier', x + 40, z, 0]];
// Un hangar dont le toit s'atteint par la rampe, en roulant vers le nord.
const toitCache = (x, z) => [['envol', x, z + 37, 1.57], ['hangar', x, z, 1.57], ['sablier', x, z, 0, 3.4], ['horde', x + 22, z + 14, 0], ...depot(x, z - 8, 3.5)];
const poser = (nom, ...lieux) => lieux.map(([x, z]) => [nom, x, z, 0]);

const PASSERELLES_SALINE = [
  { de: 170, a: 306, cote: -1, trou: 0.3, pose: 80, bonus: [['sablier', 0.325, 0, 1.2], ['horde', 0.54, 0], ['caisson', 0.7, 0]] },
  { de: 410, a: 506, cote: 1, trou: 0, lance: 60, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
  { de: 710, a: 834, cote: 1, trou: 0, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
];
const OBJETS_SALINE = [
  ...baignade(-60, -200), ...depot(-72, -206),
  ['tremplin', -310.3, -13.1, 1.42], ['tremplin', -298.6, 208.1, 1.83], ['tremplin', 122.8, 172, 2.19],
  ...village(-170, -110), ...toitCache(230, -60),
  ...poser('sablier', [-315, -350], [345, 270], [350, -55], [-175, 350]),
  ...poser('horde', [-200, -40], [-60, -90], [60, 20], [170, -90], [230, 100], [-220, 200], [-20, 200], [-240, -220]), ['bus', 60, -40, 2], ['bus', -210, 30, 1],
  ...poser('caisson', [350, -350], [350, 350], [-350, 350], [-350, -275], [75, -350], [-30, 350], [-350, -50], [285, -215], [-30, -180], [350, 140], [-205, -350], [-115, -275], [-90, 0]),
  ...[[20, 130], [250, -135], [-270, 120], [-110, 275], [105, 230], [135, -5], [190, -350], [350, -225], [-350, 190], [200, 350]].flatMap(([x, z]) => depot(x, z)),
];
const PASSERELLES_CANYON = [
  { de: 290, a: 362, cote: 1, trou: 0.6, pose: 80, bonus: [['horde', 0.45, 0], ['sablier', 0.625, 0, 1.2], ['caisson', 0.8, 0]] },
  { de: 624, a: 700, cote: 1, trou: 0, lance: 60, pose: 80, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
  { de: 765, a: 845, cote: -1, trou: 0, pose: 80, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
];
const OBJETS_CANYON = [
  ...baignade(-100, -120, -1), ...depot(-112, -128),
  ['tremplin', -240.2, -169.2, 2.34], ['tremplin', -195.6, 239.5, 1.09],
  ...village(-90, 40), ...toitCache(150, -10),
  ...poser('sablier', [350, -70], [-185, 350], [-350, 95], [95, -350]),
  ...poser('horde', [-120, -60], [20, -100], [100, 60], [120, 170], [-170, -170], [240, -10], [-30, 180], [-230, 200]), ['bus', 40, 0, 2], ['bus', 120, 130, 1],
  ...poser('caisson', [350, 350], [-295, 350], [-350, -350], [350, -335], [85, 350], [-350, -160], [350, 15], [-70, -350], [350, 135], [-350, 230], [215, -350], [-160, -130], [215, -30], [160, 215]),
  ...[[-250, -240], [-115, 190], [140, -125], [255, -245], [275, 80], [280, 315], [50, -230], [-5, 65], [205, 350], [-350, -20]].flatMap(([x, z]) => depot(x, z)),
];

// Les routes secondaires : par = les points à suivre, du départ de la route au retour, dans le sens de la course.
// Chacune porte un check-point en son milieu, qui compte pour le tour. butin : [type, position entre 0 et 1, décalage vers la droite].
export const BUTIN = [['caisse', 0.28, -1.3], ['caisse', 0.28, 1.3], ['horde', 0.42], ['sablier', 0.66]];
const sauter = u => [['tremplin', u], ['horde', u + 0.17], ['caisse', u + 0.24, -2.5], ['caisse', u + 0.24, 2.5], ['sablier', u + 0.3]]; // la rampe se pose là où la piste reste droite, pour retomber dessus
export const SAUT = sauter(0.25);
const CHEMINS_DUNES = [
  { par: [[50, -170], [110, -165], [180, -172], [245, -160], [306, -128]], butin: [] }, // le raccourci muré
  { par: [[-250, -60], [-190, -75], [-115, -75], [-45, -45], [-25, 15], [50, 30], [125, 0], [205, 30]] }, // d'ouest en est, devant le village
  { par: [[50, -170], [60, -60], [75, 20], [70, 90], [25, 140], [5, 185]] },
  { par: [[-90, -275], [-88, -335], [0, -345], [104, -345], [192, -330], [215, -262]], butin: sauter(0.33) },
  { par: [[300, 170], [345, 215], [330, 300], [240, 342], [165, 335], [140, 288]] },
  { par: [[-120, 288], [-125, 328], [-220, 342], [-325, 318], [-345, 250], [-305, 165]], butin: sauter(0.32) },
];
const CHEMINS_SALINE = [
  { par: [[130, -100], [175, -110], [225, -96], [280, -70], [322, -26]], butin: [] }, // le raccourci muré
  { par: [[-318, 10], [-240, -15], [-160, -30], [-90, 0], [-20, -50], [45, -100], [95, -125]] },
  { par: [[0, -215], [-30, -180], [-70, -90], [-85, -5], [-60, 60]] },
  { par: [[-275, -270], [-265, -338], [-205, -345], [-100, -345], [0, -345], [60, -338], [95, -260], [70, -155]], butin: SAUT },
  { par: [[95, -260], [135, -272], [190, -262], [240, -236], [295, -215]] },
  { par: [[265, -180], [295, -215], [345, -180], [350, -55], [350, 60], [345, 140], [290, 185]] },
  { par: [[290, 185], [342, 265], [250, 335], [150, 318], [60, 335], [-30, 340], [-80, 298]], butin: sauter(0.6) },
  { par: [[312, 110], [250, 105], [200, 60], [130, 60], [60, 100]] },
];
const CHEMINS_CANYON = [
  { par: [[-152, 128], [-186, 60], [-204, -10], [-210, -80], [-215, -122]], butin: [] }, // le raccourci muré
  { par: [[-60, -180], [-15, -110], [5, -30], [25, 60], [40, 130], [60, 200]] },
  { par: [[-215, -120], [-160, -125], [-115, -65], [-90, -20], [0, -30], [80, -60], [150, -88], [240, -108]] },
  { par: [[-180, 288], [-270, 335], [-345, 230], [-345, 95], [-290, 50]] },
  { par: [[-308, -15], [-340, -75], [-345, -160], [-312, -245]] },
  { par: [[-195, -308], [-120, -345], [95, -345], [215, -342], [340, -325], [340, -200], [345, -90], [305, -50]], butin: SAUT },
  { par: [[225, 298], [150, 340], [85, 343], [0, 340], [-60, 305]] },
  { par: [[195, 60], [180, 130], [160, 210], [110, 240]] },
  { par: [[315, -62], [345, 15], [345, 135], [310, 195]] },
];
// La ville : un quadrillage à l'américaine. « mailles » : les x et les z des rues ; « plan » : ce que contient chaque pâté de maisons, vu du ciel, le nord en haut :
// T tours, M maisons et jardins, B boutiques et parking, C chantier, P parc (voir « loger » dans regles.js). La course suit certaines rues, les autres sont libres.
const MAILLES = [-300, -180, -60, 60, 180, 300], PLAN_CITE = ['MMBMM', 'MTTTM', 'CCPTC', 'CCTCM', 'CMBMM'];
const rues = (coins, r = 30) => coins.flatMap((c, i) => { // des lignes droites et des coins arrondis
  const vers = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, a = vers(coins.at(i - 1), c), b = vers(c, coins[(i + 1) % coins.length]);
  return [[-r - 26, 0], [-r, 0], [-r * 0.293, r * 0.293], [0, r], [0, r + 26]].map(([k, q]) => [c[0] + a[0] * k + b[0] * q, c[1] + a[1] * k + b[1] * q]);
});
const PASSERELLES_CITE = [
  { de: 84, a: 196, cote: 1, trou: 0.34, lance: 100, bonus: [['sablier', 0.365, 0, 1.2], ['horde', 0.58, 0], ['caisson', 0.74, 0]] },
  { de: 508, a: 600, cote: 1, trou: 0, lance: 60, pose: 80, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
  { de: 780, a: 872, cote: 1, trou: 0, lance: 60, pose: 80, bonus: [['sablier', 0.52, 0], ['horde', 0.66, 0], ['caisson', 0.84, 0]] },
];
const OBJETS_CITE = [
  ...baignade(0, 0),
  ['tremplin', -296.5, 41, 1.57], ['tremplin', 303, -90, -1.57], ['tremplin', 20, 297, 3.14],
  ...toitCache(240, 0),
  ...poser('sablier', [-120, -128], [0, 128], [-240, -160], [120, 8]),
  ...poser('horde', [0, 0], [-120, 0], [120, -120], [-120, 120], [0, -120], [-180, -10], [60, 0], [180, -100], [-60, 120], [-240, 60], [240, 110], [100, 120], [-240, 240], [0, -210]),
  ['bus', -180, -100, 2], ['bus', 180, -210, 1], ['bus', -60, 20, 0.4], ['bus', 60, 130, 2.3],
  ...poser('caisson', [335, 335], [-335, 335], [-335, -335], [335, -335], [-120, -108], [0, -135], [120, -135], [-135, 0], [135, -8], [-120, 135], [15, 118], [-240, -120], [240, -120], [-120, 240], [240, 240], [25, -215]),
  ...[[-105, -120], [14, -112], [105, -112], [-112, 14], [105, 0], [-106, 112], [-14, 112], [-240, 105], [240, 150], [120, 245], [0, 25]].flatMap(([x, z]) => depot(x, z)),
];
const rond = (r, n, f, de = 0) => Array.from({ length: n }, (_, i) => { const a = de + i * 2 * Math.PI / n; return f(Math.round(r * Math.cos(a) * 10) / 10, Math.round(-r * Math.sin(a) * 10) / 10, a); });
const OBJETS_ARENE = [
  ...rond(117, 54, (x, z, a) => ['gradin', x, z, a + Math.PI / 2]), ...rond(127, 8, (x, z, a) => ['projecteur', x, z, a + Math.PI], 0.2), // fermée de partout
  ...rond(34, 4, (x, z, a) => ['tremplin', x, z, a + Math.PI], 0.4), ...rond(52, 6, (x, z, a) => ['muret', x, z, a + 0.6], 0.1), ...rond(100, 5, (x, z, a) => ['conteneur', x, z, a + 0.5], 0.5),
  ...rond(58, 4, (x, z) => depot(x, z), 1.1).flat(), ...depot(0, 0), ...rond(102, 3, (x, z) => depot(x, z), 1.9).flat(),
  ...rond(60, 4, (x, z) => ['caisson', x, z, 0], 0.5), ...rond(20, 3, (x, z) => ['horde', x, z, 0]), ...rond(66, 5, (x, z) => ['horde', x, z, 0], 0.3),
];
// Les lieux des méga-boss (blood/lieux.blood), au milieu des circuits : (x, z) le centre, r le rayon, fond : de combien c'est creusé, sol : ses deux terres, carte : sa couleur sur la minicarte.
// Le décor est toujours là ; la clôture et le boss (1 moissonneuse, 2 excavatrice, 3 tractopelle, 4 tombereau) ne viennent que pour la mission. « objets » se place autour du centre.
const lieu = ({ cloture, objets, ...l }) => { const ici = ([nom, x, z, ...suite]) => [nom, Math.round((l.x + x) * 10) / 10, Math.round((l.z + z) * 10) / 10, ...suite];
  return { ...l, objets: objets.map(ici), cloture: rond(l.r, Math.ceil(l.r * 2 * Math.PI / 14), (x, z, a) => [cloture, x, z, a + Math.PI / 2]).map(ici) }; };
const avec = (objets, l, d) => [...objets.filter(([nom, x, z]) => Math.hypot(x - l.x, z - l.z) > l.r + 6 && !(nom === 'bus' && d.ronde.some(([u, v], i) => { const [a, b] = d.ronde[(i + 1) % d.ronde.length], e = Math.max(0, Math.min(1, ((x - u) * (a - u) + (z - v) * (b - v)) / ((a - u) ** 2 + (b - v) ** 2))); return Math.hypot(u + (a - u) * e - x, v + (b - v) * e - z) < 9; })) && !d.poses.some(([n, u, v]) => Math.hypot(x - u, z - v) < (n === 'nid' ? 12 : n === 'barrage' ? 16 : 0))), ...l.objets, ...d.poses]; // ce qui traînait là laisse la place
// L'intérieur de la carte : la ronde du convoi, les nids, le raccourci muré (mur : son milieu et le sens du passage ; flanc : ce qui le borde, n fois de chaque côté) et les endroits où tombe la caisse
const dedans = ({ ronde, nids, largages, mur: [x, z, cap], flanc, n }) => {
  const ou = (a, b) => [Math.round((x + a * Math.cos(cap) + b * Math.sin(cap)) * 10) / 10, Math.round((z - a * Math.sin(cap) + b * Math.cos(cap)) * 10) / 10]; // a : le long du passage, b : en travers
  return { ronde, largages, poses: [...nids.flatMap(([u, v]) => [['nid', u, v, u % 3], ['horde', u + 9, v + 7, 0]]), ['barrage', ...ou(0, 0), cap + Math.PI / 2],
    ...[-1, 1].flatMap(s => Array.from({ length: n }, (_, i) => [flanc, ...ou(0, s * (14.3 + i * 14)), cap + Math.PI / 2])), ...[-1, 1].flatMap(s => depot(...ou(s * 5.5, s * 2.5)))] };
};
const DEDANS_DUNES = dedans({ ronde: [[60, -120], [118, -118], [195, -104], [228, -75], [226, -20], [150, 45], [192, 110], [180, 185], [100, 200], [45, 130], [52, 40], [70, -40]], nids: [[115, 110], [-60, -185], [225, 205]], largages: [[115, -85], [110, 160], [-10, -130], [240, 120], [-175, -185]], mur: [180, -172, -0.1], flanc: 'falaise', n: 2 });
const DEDANS_SALINE = dedans({ ronde: [[-235, 60], [-245, -50], [-235, -165], [-175, -225], [-112, -225], [-105, -150], [-50, -125], [20, -110], [45, -60], [10, 5], [-60, 0], [-130, 60], [-185, 110]], nids: [[-190, 190], [215, 10], [-140, 10]], largages: [[160, 20], [-200, 130], [-20, -70], [250, 130], [-130, -195]], mur: [195, -105, -0.27], flanc: 'digue', n: 2 });
const DEDANS_CANYON = dedans({ ronde: [[-190, 30], [-114, 5], [-60, 5], [-44, -6], [23, 19], [62, 18], [74, 56], [69, 134], [17, 149], [-21, 151], [-174, 51]], nids: [[20, 100], [-110, 245], [110, -225]], largages: [[85, 95], [-45, 110], [-130, -30], [150, 160], [95, -192]], mur: [-203.5, -10, 1.4], flanc: 'falaise', n: 2 });
const DEDANS_CITE = dedans({ ronde: [[-180, -180], [180, -180], [180, 60], [-60, 60], [-60, -60], [-180, -60]], nids: [[118, 122], [-245, 245], [262, -30]], largages: [[60, 120], [-180, -120], [0, -180], [125, -60], [-60, 120]], mur: [0, 180, 0], flanc: 'palissade', n: 1 });
// Les méga-boss : ouverts avec le dernier niveau, puis l'un après l'autre. Leur point faible ne se dit nulle part : il se voit.
const LES_BLES = lieu({ boss: 1, x: -110, z: 60, r: 128, fond: 0, sol: ['#a5854f', '#8f6f3c'], carte: '#e0b84a90', cloture: 'bocage',
  mission: { type: 'boss', nom: 'La Moissonneuse', temps: 300, ordre: 'Arrête la Moissonneuse !', mot: 'Seize tonnes, dix-huit mètres de lames, et personne au volant. Elle fauche tout ce qui passe.', perdu: 'Elle a tout fauché' },
  objets: [...rond(100, 9, (x, z, a) => ['botte', x, z, a], 0.2), ...rond(50, 7, (x, z, a) => ['botte', x, z, a], 0.5), ...rond(62, 3, (x, z) => ['caisson', x, z, 0], 0.9), ...rond(88, 4, (x, z) => ['horde', x, z, 0], 0.7), ['sablier', 0, 0, 0]] });
const LA_CARRIERE = lieu({ boss: 2, x: 50, z: -90, r: 102, fond: 3, sol: ['#b08a68', '#94704f'], carte: '#d8b89080', cloture: 'falaise',
  mission: { type: 'boss', nom: 'L’Excavatrice', temps: 300, ordre: 'Couche l’Excavatrice !', mot: 'Haute comme un immeuble. Elle ne bouge pas : c’est toi qui viens à elle.', perdu: 'La carrière est à elle' },
  objets: [...rond(40, 6, (x, z, a) => ['tremplin', x, z, a + Math.PI], 0.3), ...rond(74, 7, (x, z, a) => ['rocher', x, z, a * 3], 0.1), ...rond(88, 5, (x, z) => depot(x, z), 0.4).flat(), ...rond(56, 3, (x, z) => ['caisson', x, z, 0], 1), ...rond(80, 4, (x, z) => ['horde', x, z, 0], 1.2), ['sablier', 0, 0, 0]] });
const LE_CHANTIER = lieu({ boss: 3, x: -180, z: 60, r: 94, fond: 0, sol: ['#7d6a54', '#665440'], carte: '#c9893a80', cloture: 'palissade',
  mission: { type: 'boss', nom: 'Le Tractopelle', temps: 300, ordre: 'Casse le Tractopelle !', mot: 'Son godet arrête tout, et retombe toujours sur quelqu’un.', perdu: 'Il t’a enterré' },
  objets: [...rond(50, 4, (x, z, a) => ['conteneur', x, z, a + 0.7], Math.PI / 4), ...rond(32, 4, (x, z, a) => ['muret', x, z, a + 1], 0.9), ...rond(80, 8, (x, z, a) => ['conteneur', x, z, a + 1.4], 0.4), ...rond(66, 4, (x, z) => depot(x, z), 0.95).flat(), ...rond(66, 3, (x, z) => ['caisson', x, z, 0], 0.5), ...rond(76, 4, (x, z) => ['horde', x, z, 0], 0.6), ['sablier', 0, 0, 0]] }); // les deux rues qui s'y croisent restent libres
// Quatre rampes sur le pourtour, hors de ses roues, et un caisson en l'air au bout de chacune.
const LA_DIGUE = lieu({ boss: 4, x: 130, z: -260, r: 98, fond: 0, sol: ['#d9cfbd', '#c2b49d'], carte: '#f2ead880', cloture: 'digue',
  mission: { type: 'boss', nom: 'Le Tombereau', temps: 300, ordre: 'Arrête le Tombereau !', mot: 'Trois cents tonnes, pleins phares, droit sur toi. Il ne freine pour personne.', perdu: 'Il t’est passé dessus' },
  objets: [...rond(84, 4, (x, z, a) => [['tremplin', x, z, a + 1.72], ['caisson', x + 27 * Math.cos(a + 1.72), z - 27 * Math.sin(a + 1.72), 0, 2.6]], 0.5).flat(), ...rond(88, 4, (x, z) => ['horde', x, z, 0], 1.1), ...rond(34, 4, (x, z) => ['horde', x, z, 0], 0.2), ['sablier', 0, 0, 0]] });
// Les circuits, dans l'ordre où ils se débloquent. relief multiplie les bosses ; sol : [terre, terre, sable, sable] ; ville : un plan de pâtés de maisons plutôt que des arbres au hasard ; obstacles : ce qui borde la route, pour y écraser les rivaux ; roche : la teinte des rochers quand celle du sol les cacherait ; debris : ce que laisse sa plante une fois cassée ; allure : celle des adversaires ; musique : pas par minute et demi-tons autour du mi.
// but : en gagner un seul suffit. Tours et épaves sont pour le mode Chrono, le mode Survie en demande davantage.
// Une mission par circuit : un seul objectif, un temps compté que rien ne rallonge. Gagner la course l'ouvre ; la réussir ouvre le circuit suivant.
const MISSIONS = [
  { type: 'fuite', nom: 'Le fuyard', temps: 100, proie: 'Puce', ordre: 'Rattrape-le !', mot: 'Un pilote file avec ta paie. Rattrape-le et détruis-le.', perdu: 'Il s’est échappé' },
  { type: 'depots', nom: 'Feu d’artifice', temps: 110, combien: 5, ordre: 'Fais sauter cinq dépôts !', mot: 'Fais sauter cinq dépôts de barils. La flèche montre le plus proche.', perdu: 'Trop de barils debout' },
  { type: 'meute', nom: 'La meute', temps: 120, ordre: 'Tiens deux minutes !', mot: 'Ils sont tous après toi. Survis deux minutes sur une seule vie, ou détruis-les tous.', perdu: 'La meute t’a eu' },
  { type: 'chef', nom: 'Dernière sortie', temps: 120, ordre: 'Abats le chef !', mot: 'Le chef quitte la ville dans deux minutes. Détruis-le avant.', perdu: 'Il a quitté la ville' },
  { type: 'finale', nom: 'La finale', temps: 300, ensemble: 2, ordre: 'Qu’il n’en reste qu’un : toi !', mot: 'Les quatre chefs, dans une arène fermée. Deux d’abord, puis un nouveau à chaque épave.', perdu: 'La foule réclame un autre champion' },
];
// Les défis, dont les règles sont dans blood/partie.blood. Les trois d'un circuit donnent sa peinture ; metal : 0 = comme d'origine, 1 = miroir
const DEFIS = [
  [{ mot: 'Coupe une voiture en deux' }, { mot: 'Reste 2 s en l’air d’un seul vol' }, { mot: 'Gagne sans payer de réparation' }],
  [{ mot: 'Détruis trois rivaux avec des barils' }, { mot: 'Enchaîne jusqu’à ×20' }, { mot: 'Trouve quatre caissons en une partie' }],
  [{ mot: 'Prends trois passerelles jusqu’au bout' }, { mot: 'Réussis trois figures différentes en un seul vol' }, { mot: 'Gagne avec moins de 30 % de vie' }],
  [{ mot: 'Écrase cinq rivaux contre un mur' }, { mot: 'Détruis trois rivaux en 20 secondes' }, { mot: 'Boucle trois tours en moins de trois minutes' }],
  [],
];
export const PEINTURES = [{ nom: 'Or des sables', couleur: '#d99a24', metal: 0.85 }, { nom: 'Givre', couleur: '#bfe3f2', metal: 0.5 }, { nom: 'Braise', couleur: '#a8160c', metal: 0.7 }, { nom: 'Chrome', couleur: '#d5d9dc', metal: 1 }, { nom: 'Nuit royale', couleur: '#43158a', metal: 0.9 },
  ...Object.entries({ Os: '#e9e2d0', Charbon: '#1d1e22', Rouge: '#d11f1a', Orange: '#f26a12', Jaune: '#f4c51c', Vert: '#3c9440', Bleu: '#1f62c9', Rose: '#ea4f9c' }).map(([nom, couleur]) => ({ nom, couleur, metal: 0 }))]; // les cinq premières se gagnent, celles-ci sont libres ; blood/garage.blood // une par circuit ; la dernière, pour qui gagne la finale
export const CIRCUITS = [
  { nom: 'Les Dunes', plante: 'cactus', graine: 7, relief: 1, allure: 1, bassins: [{ x: 180, z: -40, r: 24, fond: 0.95, rive: 12, onde: 0.1, teintes: ['#0f6f7c', '#4fc3b4'] }], ambiance: 'desert', revetement: 'asphalte', obstacles: ['rocher', 'muret'], sol: ['#a88763', '#9c7b58', '#e3b765', '#d9ab59'], piste: ['#7d5f42', '#8f7050'], but: { tour: 3, zombie: 55 }, mission: MISSIONS[0],
    invites: 2, // rivaux de plus sur la grille, pris parmi ceux d'un palier plus haut
    route: [
  [-250, -40], [-235, -215], [-70, -275], [50, -170], [205, -265], [310, -120],
  [215, 15], [300, 175], [150, 290], [5, 185], [-130, 285], [-295, 180],
], musique: 'dunes', chemins: CHEMINS_DUNES, passerelles: PASSERELLES_DUNES, dedans: DEDANS_DUNES, objets: avec(OBJETS_DUNES, LES_BLES, DEDANS_DUNES), lieu: LES_BLES },
  { nom: 'La Saline', plante: 'arbreMort', graine: 23, relief: 0.8, allure: 1.08, bassins: [{ x: -60, z: -200, r: 24, fond: 0.9, rive: 12, onde: 0.12, teintes: ['#a8476a', '#e59aa8'] }], ambiance: 'plein', revetement: 'beton', eau: 0.55, obstacles: ['conteneur', 'muret'], sol: ['#b9b0a4', '#ada498', '#efeae0', '#e2dccf'], piste: ['#857b70', '#978d80'], but: { tour: 3, zombie: 75 }, mission: MISSIONS[1],
    route: [[-300, -100], [-270, -280], [-100, -310], [10, -200], [130, -100], [260, -180], [325, -20], [295, 180], [165, 215], [60, 100], [-60, 60], [-130, 170], [-70, 290], [-250, 305], [-320, 110]], musique: 'saline', chemins: CHEMINS_SALINE, passerelles: PASSERELLES_SALINE, lieu: LA_DIGUE, dedans: DEDANS_SALINE, objets: avec(OBJETS_SALINE, LA_DIGUE, DEDANS_SALINE) },
  { nom: 'Le Canyon', plante: 'arbreMort', graine: 41, relief: 1.35, allure: 1.15, bassins: [{ x: -100, z: -120, r: 27, fond: 1, rive: 12, onde: 0.1, teintes: ['#1f5a4c', '#5f9a72'] }], ambiance: 'crepuscule', revetement: 'asphalte', obstacles: ['rocher', 'muret'], roche: '#e6c49a', sol: ['#8e4f38', '#824732', '#c97c49', '#bd7141'], piste: ['#5f3325', '#70402e'], but: { tour: 3, zombie: 95 }, mission: MISSIONS[2],
    route: [[-310, 0], [-215, -120], [-310, -250], [-160, -315], [-60, -180], [60, -300], [215, -300], [180, -150], [315, -60], [195, 60], [315, 190], [200, 310], [60, 200], [-60, 305], [-210, 285], [-150, 130], [-240, 110]], musique: 'canyon', chemins: CHEMINS_CANYON, passerelles: PASSERELLES_CANYON, dedans: DEDANS_CANYON, objets: avec(OBJETS_CANYON, LA_CARRIERE, DEDANS_CANYON), lieu: LA_CARRIERE },
  { nom: 'La Cité', plante: 'lampadaire', graine: 58, relief: 0.15, allure: 1.15, bassins: [{ x: 0, z: 0, r: 26, fond: 0.9, rive: 9, onde: 0.04, teintes: ['#24505a', '#5d8f8c'] }], ambiance: 'couvert', revetement: 'asphalte', ville: PLAN_CITE, mailles: MAILLES, obstacles: ['muret', 'conteneur'], sol: ['#6f7a4c', '#5d6a43', '#85827c', '#77746f'], piste: ['#4f4b4a', '#5c5855'], but: { tour: 3, zombie: 105 }, mission: MISSIONS[3],
    debris: [[0.24, 1.6, 0.24, 0, 0.8, 0, '#4c5157'], [0.2, 1.8, 0.2, 0, 2.5, 0, '#5a6067'], [1.6, 0.16, 0.16, 0.6, 5, 0, '#4c5157'], [0.7, 0.2, 0.4, 1.3, 4.9, 0, '#fff1c4']],
    route: rues([[-300, 60], [-300, -300], [-60, -300], [-60, -60], [60, -60], [60, -300], [300, -300], [300, 60], [180, 60], [180, 300], [-60, 300], [-60, 180], [-300, 180]]), musique: 'cite', chemins: [], passerelles: PASSERELLES_CITE, dedans: DEDANS_CITE, objets: avec(OBJETS_CITE, LE_CHANTIER, DEDANS_CITE), lieu: LE_CHANTIER },
  { nom: 'L’Arène', arene: 118, plante: 'arbreMort', graine: 77, relief: 0, allure: 1.1, bassins: [{ x: 0, z: 0, r: 20, fond: 0.8, rive: 8, onde: 0, teintes: ['#5a1f1c', '#a0503c'] }], ambiance: 'arene', revetement: 'asphalte', obstacles: [], sol: ['#7a6248', '#6d563f', '#a5845a', '#987950'], piste: ['#5f4a38', '#6b543f'], but: { tour: 3, zombie: 80 }, mission: MISSIONS[4], // arene : son rayon ; pas de course ici, seulement la finale
    route: Array.from({ length: 12 }, (_, i) => [Math.round(80 * Math.cos(i * Math.PI / 6)), Math.round(-80 * Math.sin(i * Math.PI / 6))]), musique: 'arene', chemins: [], passerelles: [], objets: OBJETS_ARENE },
].map((c, i) => ({ ...c, defis: DEFIS[i] }));

// ---------- Ce que les règles et la page partagent ----------
export const NEUTRE = { masse: 1, vitesse: 1, acceleration: 1, direction: 1, adherence: 1, coup: 1, controle: 1, courbe: 1, angle: 1, charge: 1, turbo: 1, vol: 1, rose: 1, recul: 1, terrain: 1, route: 1, hors: 1, eau: 1, degats: 1, frein: 1, roulis: 1, plus: [] };
export const PALIERS = [null, { couleur: '#4ab8ff', duree: 0.6, prime: [0.5, 20] }, { couleur: '#ff9a1f', duree: 1.1, prime: [1, 50] }, { couleur: '#ff4fd8', duree: 1.7, prime: [2, 120] }]; // les trois turbos du dérapage ; prime : secondes et points
export const BUTS = { tour: ['Tours'], zombie: ['Zombies', 1.5] }; // trois façons de gagner un circuit : les tours, les zombies, ou plus aucun rival ; combien de fois plus de zombies en Survie (les tours : NIVEAUX)
for (const t of Object.values(TYPES)) {
  t.eclats ??= t.blocs;
  t.milieu = t.masse ? t.blocs[0][1] / 2 + (t.blocs[0][4] - t.blocs[0][1] / 2) : 0; // un corps mobile tourne autour de son centre
}
