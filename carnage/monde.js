// Le monde en données. La route est une boucle de points ; le relief et le remplissage viennent de la graine.
export const GRAINE = 7;
export const ROUTE = [
  [-250, -40], [-235, -215], [-70, -275], [50, -170], [205, -265], [310, -120],
  [215, 15], [300, 175], [150, 290], [5, 185], [-130, 285], [-295, 180],
];
export const PORTES = 10;

// Les véhicules à choisir. Chaque chiffre multiplie le réglage général ; ce qui n'est pas écrit vaut 1.
// masse, vitesse, acceleration, direction, adherence, coup (dégâts et projection) ; en dérapage : controle (serrer ou
// élargir au volant), courbe, angle, charge (plus petit = turbo plus vite prêt), turbo.
// Forme : caisse [longueur, hauteur, largeur], cabine [longueur, hauteur, largeur, position], plus = blocs [l, h, e, x, y, z, couleur].
export const VEHICULES = [
  { nom: 'Teigne', mot: 'Bonne partout, facile à prendre en main.', couleur: '#e0451f' },
  { nom: 'Puce', mot: 'Vive et agile, elle se faufile. Mais elle rebondit sur les grosses.', couleur: '#17b5a5',
    masse: 0.6, vitesse: 0.92, acceleration: 1.25, adherence: 1.4, coup: 0.7, controle: 1.15, courbe: 1.15,
    caisse: [3.1, 0.6, 1.6], cabine: [1.3, 0.62, 1.25, -0.2], plus: [[0.3, 0.7, 0.7, -1.65, 0.25, 0, '#1d1b1a'], [0.12, 0.12, 1.3, 0.45, 1.05, 0, '#f2e6d0']] },
  { nom: 'Enclume', mot: 'Lente à lancer, pénible à dévier. Rien ne l’arrête.', couleur: '#d99a1c',
    masse: 2.4, vitesse: 0.9, acceleration: 0.8, direction: 0.8, adherence: 0.85, coup: 1.6, controle: 0.7, courbe: 0.85, angle: 0.8, charge: 1.2,
    caisse: [4.5, 0.9, 2.1], cabine: [1.3, 0.75, 1.8, 0.8], plus: [[0.25, 0.6, 2.3, 2.4, 0.1, 0, '#3a3634'], [2, 0.35, 0.15, -1.1, 0.85, 0.95], [2, 0.35, 0.15, -1.1, 0.85, -0.95]] },
  { nom: 'Anguille', mot: 'Faite pour glisser : le turbo monte vite. Mais elle cogne peu.', couleur: '#e2437f',
    masse: 0.85, vitesse: 1.1, coup: 0.8, controle: 1.2, courbe: 1.1, angle: 1.3, charge: 0.75,
    caisse: [4.3, 0.5, 1.75], cabine: [1.5, 0.42, 1.3, -0.45], plus: [[0.4, 0.08, 1.9, -1.95, 0.72, 0], [0.12, 0.4, 0.1, -1.95, 0.5, 0.6, '#1d1b1a'], [0.12, 0.4, 0.1, -1.95, 0.5, -0.6, '#1d1b1a']] },
];

// Les adversaires : la même voiture, multipliée par ses réglages
export const RIVAUX = [
  { couleur: '#2f7fd1', masse: 1, solidite: 1, allure: 1 },
  { couleur: '#f2c230', masse: 0.65, solidite: 0.6, allure: 1.35 }, // légère, rapide, fragile
  { couleur: '#7b4fb5', masse: 2.6, solidite: 2.2, allure: 0.8 }, // lourde, lente, coriace
];

// Une seule sorte d'objet. Un bloc : longueur, hauteur, épaisseur, x, y, z, couleur, angle.
// masse 0 = fixe ; casse = vitesse du choc qui le brise (m/s) ; prime = [secondes, points]
const arc = () => { // des blocs de plus en plus penchés, pour monter sans buter
  const blocs = [];
  for (let k = 0, x = 0, y = 0; k < 7; k++) {
    const a = (k + 0.5) * 0.043, c = Math.cos(a), s = Math.sin(a);
    blocs.push([2, 6, 10, x + c + s * 3, y + s - c * 3, 0, k % 2 ? '#d6d1ca' : '#bdb8b1', a]);
    x += c * 2; y += s * 2;
  }
  return blocs;
};
export const TYPES = {
  tremplin: { libelle: 'Tremplin', masse: 0, blocs: arc(), rampe: true },
  hangar: { libelle: 'Hangar', masse: 0, blocs: [[24, 7, 18, 0, 0, 0, '#a39a90']] },
  immeuble: { libelle: 'Immeuble', masse: 0, blocs: [[14, 20, 14, 0, 7, 0, '#8d8a94']], deco: [[14.2, 1.2, 12, 0, 5, 0, '#4c4a55'], [14.2, 1.2, 12, 0, 9, 0, '#4c4a55'], [14.2, 1.2, 12, 0, 13, 0, '#4c4a55']] },
  bus: { libelle: 'Bus', masse: 2500, blocs: [[10, 2.9, 2.6, 0, 1.55, 0, '#c98f2b']], deco: [[8.6, 0.8, 2.64, 0, 2.1, 0, '#2b2827']] },
  caisse: { libelle: 'Caisse', masse: 50, casse: 4, prime: [0.3, 5], blocs: [[1.4, 1.4, 1.4, 0, 0.7, 0]], eclats: [
    [1.4, 0.7, 0.2, 0, 0.35, -0.6, '#b98a55'], [1.4, 0.7, 0.2, 0, 1.05, -0.6, '#a67844'], [1.4, 0.7, 0.2, 0, 0.35, 0.6, '#a67844'], [1.4, 0.7, 0.2, 0, 1.05, 0.6, '#b98a55'],
    [0.2, 1.4, 1, -0.6, 0.7, 0, '#96693a'], [0.2, 1.4, 1, 0.6, 0.7, 0, '#96693a'], [1, 0.2, 1, 0, 1.3, 0, '#c79a63']] },
  baril: { libelle: 'Baril explosif', masse: 60, casse: 4, prime: [0.5, 20], explose: true, blocs: [[0.9, 1.3, 0.9, 0, 0.65, 0]], eclats: [
    [0.9, 0.4, 0.9, 0, 0.2, 0, '#d42a1e'], [0.92, 0.4, 0.92, 0, 0.6, 0, '#f2e6d0'], [0.9, 0.5, 0.9, 0, 1.05, 0, '#d42a1e']] },
  arbre: { libelle: 'Arbre', masse: 70, casse: 6, prime: [0, 2], blocs: [[0.6, 5, 0.6, 0, 2.5, 0]], eclats: [
    [0.45, 1.6, 0.45, 0, 0.8, 0, '#6b4a33'], [0.45, 1.4, 0.45, 0, 2.3, 0, '#6b4a33'], [2.4, 1.6, 2.4, 0, 3.7, 0, '#5d7d3a'], [1.5, 1.2, 1.5, 0, 5, 0, '#6f9145']] },
  horde: { libelle: 'Horde de zombies', blocs: [], eclats: [], fantome: [[1, 2, 1, 0, 1, 0, '#8fd14a'], [1, 2, 1, 3, 1, 2, '#8fd14a'], [1, 2, 1, 2, 1, -3, '#8fd14a']] },
  sablier: { libelle: 'Sablier', blocs: [], prime: [0, 100], eclats: [
    [1.7, 0.25, 1.7, 0, 0.9, 0, '#ffd23f'], [1, 0.6, 1, 0, 1.3, 0, '#fff3c0'], [0.4, 0.4, 0.4, 0, 1.75, 0, '#ffd23f'], [1, 0.6, 1, 0, 2.2, 0, '#fff3c0'], [1.7, 0.25, 1.7, 0, 2.65, 0, '#ffd23f'],
    [0.35, 70, 0.35, 0, 38, 0, '#ffe88a']] },
};

// Posés à la main : [type, x, z, cap, hauteur au-dessus du sol]
export const OBJETS = [
  // sur la route, à droite : on peut les éviter par la gauche
  ['tremplin', 108, -195.7, 0.71], ['tremplin', 99.1, 256.9, 2.36], ['tremplin', -291.1, 106.7, 1.32],
  // la ruelle : des immeubles, un bus en travers, un cul-de-sac
  ['immeuble', -165, -144, 0], ['immeuble', -141, -144, 0], ['immeuble', -117, -144, 0],
  ['immeuble', -165, -107, 0], ['immeuble', -141, -107, 0], ['immeuble', -117, -107, 0], ['immeuble', -88, -125.5, 0],
  ['bus', -147, -128, 0.6], ['baril', -128, -120, 0], ['baril', -126, -133, 0], ['caisse', -110, -122, 0], ['caisse', -110, -127, 0.4], ['caisse', -110, -131, 0],
  ['horde', -120, -125, 0], ['sablier', -101, -125.5, 0],
  // le hangar : assez d'élan sur le tremplin et on atterrit sur le toit
  ['tremplin', 10, -20, 1.57], ['hangar', 10, -54, 1.57], ['sablier', 10, -54, 0, 3.4], ['horde', 32, -40, 0],
  // le saut du sud-est, sablier en plein vol
  ['tremplin', 170, 150, 0], ['sablier', 201, 150, 0, 3], ['horde', 215, 135, 0],
  // la cour piégée, à l'extérieur
  ...[0, 1, 2, 3, 4, 5].flatMap(i => [['caisse', 238 + i * 4.5, 305, 0.2 * i], ['caisse', 238 + i * 4.5, 325, 0.3 * i]]),
  ['baril', 240, 311, 0], ['baril', 258, 318, 0], ['baril', 249, 322, 0], ['bus', 232, 316, 1.4], ['horde', 250, 314, 0], ['sablier', 250, 315, 0],
  // les sommets et les coins perdus
  ['sablier', 150, -30, 0], ['sablier', -200, 180, 0], ['sablier', -340, -310, 0], ['sablier', 368, -330, 0],
  ['horde', -65, -5, 0], ['horde', 165, -45, 0], ['horde', -190, 60, 0], ['horde', 40, 105, 0], ['bus', 190, -120, 2],
];
