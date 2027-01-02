// Les ambiances : tout ce qui fait la lumière d'un décor. Un circuit en choisit une par son nom (monde.js) ; aucune ne connaît les circuits.
//   soleil    : d'où il vient (cap et hauteur, en degrés), couleur, force
//   voute     : couleurs du ciel en haut, à l'horizon, et du sol qui s'y reflète ; halo = lueur autour du soleil
//   jour      : lumière qui vient de partout (couleur d'en haut, couleur d'en bas, force)
//   lointain  : silhouettes à l'horizon (couleur, hauteur, 0 = collines à 1 = plateaux)
//   nuages    : part du ciel couverte (0 à 1), couleur au soleil, couleur à l'ombre
//   brume     : distance (m) où l'air cache presque tout
//   phares    : force des phares (0 par défaut) ; pluie : sol mouillé, 0 à 1 ; manteau : ce qui se dépose (couleur, part)
//   image     : exposition, contraste, saturation, teinte des ombres, teinte des clartés (1 = neutre)
export const AMBIANCES = {
  desert: {
    nom: 'Désert doré',
    soleil: { cap: 215, hauteur: 34, couleur: '#ffd9a0', force: 4.6 }, voute: { haut: '#3f7fb5', horizon: '#eab983', sol: '#8a6a48', halo: 0.55 },
    jour: ['#bcd0e0', '#a07a54', 2.3], lointain: ['#a8674a', 0.09, 0.8], nuages: [0.35, '#fff1dc', '#c99f86'], brume: 260, etoiles: 0,
    image: [1.15, 0.96, 1.08, [0.94, 0.98, 1.08], [1.05, 1, 0.94]],
  },
  plein: {
    nom: 'Plein jour',
    soleil: { cap: 140, hauteur: 52, couleur: '#fff3df', force: 4.4 }, voute: { haut: '#2f74bd', horizon: '#c3d9e6', sol: '#8b8f86', halo: 0.3 },
    jour: ['#c2dcf2', '#9a9488', 2.6], lointain: ['#6f8798', 0.07, 0.15], nuages: [0.5, '#ffffff', '#a9b8c6'], brume: 300, etoiles: 0,
    image: [0.98, 0.98, 1.06, [0.95, 1, 1.06], [1.02, 1, 0.97]],
  },
  crepuscule: {
    nom: 'Crépuscule',
    soleil: { cap: 205, hauteur: 19, couleur: '#ff9a52', force: 5 }, voute: { haut: '#2c3a78', horizon: '#f08a55', sol: '#5d3a38', halo: 0.9 },
    jour: ['#a7a5e0', '#9a6a5c', 3], lointain: ['#6b3348', 0.13, 1], nuages: [0.5, '#ffb27a', '#6d4a78'], brume: 240, etoiles: 0.25,
    phares: 0.55,
    image: [1.22, 1, 1.02, [0.9, 0.94, 1.14], [1.07, 0.99, 0.92]],
  },
  couvert: {
    nom: 'Ville couverte',
    soleil: { cap: 160, hauteur: 58, couleur: '#e6ecf0', force: 1.5 }, voute: { haut: '#7f8b94', horizon: '#b3babd', sol: '#55565a', halo: 0.12 },
    jour: ['#cdd6dc', '#77767a', 4.2], lointain: ['#6d777e', 0.1, 1], nuages: [0.95, '#c9cfd2', '#7d878f'], brume: 190, etoiles: 0,
    phares: 0.25, pluie: 0.75,
    image: [1.12, 1, 0.88, [0.95, 1, 1.06], [1, 1.01, 1]],
  },
  neige: {
    nom: 'Neige',
    soleil: { cap: 230, hauteur: 30, couleur: '#ffeedd', force: 3.4 }, voute: { haut: '#6fa3cf', horizon: '#dfe9f2', sol: '#cfdbe8', halo: 0.35 },
    jour: ['#cfe2f6', '#c3d0e0', 3.1], lointain: ['#8ea6bf', 0.16, 0], nuages: [0.6, '#ffffff', '#aebccb'], brume: 200, etoiles: 0,
    phares: 0.15, manteau: ['#e6eef6', 0.95],
    image: [0.82, 0.96, 0.96, [0.9, 0.98, 1.12], [1.02, 1, 0.98]],
  },
  nuit: {
    nom: 'Nuit',
    soleil: { cap: 130, hauteur: 42, couleur: '#a9c4ff', force: 2.2 }, voute: { haut: '#060b1e', horizon: '#1d2f52', sol: '#0d1220', halo: 0.35 },
    jour: ['#5c7bbd', '#2b3350', 2.3], lointain: ['#0a1226', 0.1, 0.5], nuages: [0.4, '#3d5180', '#101a33'], brume: 210, etoiles: 1,
    phares: 1, pluie: 0.25,
    image: [1.75, 0.94, 0.9, [0.85, 0.95, 1.2], [1, 1, 1.02]],
  },
  arene: {
    nom: 'Nuit sous les projecteurs',
    soleil: { cap: 150, hauteur: 62, couleur: '#ffe9c4', force: 4.2 }, voute: { haut: '#070a18', horizon: '#3a2434', sol: '#5a4430', halo: 0.1 },
    jour: ['#a9b0d6', '#8a6a4a', 2.9], lointain: ['#140e18', 0.1, 0.5], nuages: [0.3, '#4a3d58', '#120f1e'], brume: 260, etoiles: 1,
    phares: 0.5,
    image: [1.3, 0.98, 1.06, [0.92, 0.95, 1.14], [1.06, 1, 0.93]],
  },
  orage: {
    nom: 'Orage',
    soleil: { cap: 195, hauteur: 24, couleur: '#ffd58f', force: 3.2 }, voute: { haut: '#2b333c', horizon: '#98907a', sol: '#4c4438', halo: 0.5 },
    jour: ['#8f9ca8', '#6f6250', 2.6], lointain: ['#39414a', 0.11, 0.6], nuages: [0.85, '#8d8c85', '#252b33'], brume: 180, etoiles: 0,
    phares: 0.7, pluie: 1,
    image: [1.4, 1, 0.96, [0.9, 1, 1.06], [1.05, 1.01, 0.92]],
  },
  moisson: {
    nom: 'Soir de moisson',
    soleil: { cap: 205, hauteur: 27, couleur: '#ffc873', force: 4.8 }, voute: { haut: '#4b7fae', horizon: '#f3cf8f', sol: '#8f7440', halo: 0.7 },
    jour: ['#c3cfdc', '#a5854a', 2.4], lointain: ['#7f8a52', 0.07, 0.1], nuages: [0.4, '#fff0d2', '#c7a184'], brume: 270, etoiles: 0,
    image: [1.1, 0.97, 1.08, [0.94, 0.99, 1.08], [1.05, 1.01, 0.92]],
  },
};
