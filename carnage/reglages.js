// Toutes les valeurs à régler : nom: [valeur, minimum, maximum, pas, 'libellé du curseur']
export const REGLAGES = {
  Moteur: {
    acceleration: [15, 4, 40, 1, 'Accélération'],
    vitesseMax: [160, 60, 300, 5, 'Vitesse maximale (km/h)'],
    freinage: [24, 5, 60, 1, 'Freinage'],
  },
  Direction: {
    braquage: [32, 10, 50, 1, 'Braquage à l’arrêt (degrés)'],
    braquageVite: [7, 1, 25, 0.5, 'Braquage à pleine vitesse (degrés)'],
    vivacite: [9, 2, 25, 0.5, 'Vivacité du volant'],
    courseDoigt: [55, 20, 120, 5, 'Course du pouce'],
  },
  Tenue: {
    adherence: [2.2, 0.5, 6, 0.1, 'Adhérence'],
    arriere: [0.92, 0.4, 1.3, 0.02, 'Adhérence de l’arrière'],
    derapage: [0.5, 0.1, 1, 0.05, 'Adhérence en dérapage'],
    angleDerapage: [35, 10, 120, 5, 'Angle maximal de dérapage'],
    elan: [22, 0, 40, 1, 'Élan gardé en dérapage'],
    roulis: [0.08, 0, 1, 0.02, 'Tendance à se retourner'],
  },
  Suspension: {
    raideur: [35, 10, 120, 1, 'Raideur'],
    amorti: [0.45, 0.05, 1.2, 0.05, 'Amorti'],
  },
  Air: {
    gravite: [14, 5, 30, 0.5, 'Gravité'],
    controleAir: [2.5, 0, 10, 0.5, 'Pivoter en l’air'],
    stabiliteAir: [4, 0, 15, 0.5, 'Se remettre à plat en l’air'],
  },
  Caméra: {
    distance: [7, 3, 15, 0.5, 'Distance'],
    hauteur: [2.8, 1, 8, 0.2, 'Hauteur'],
    suivi: [5, 1, 15, 0.5, 'Rapidité du suivi'],
    champ: [60, 40, 90, 1, 'Champ de vision'],
    champVitesse: [18, 0, 50, 1, 'Élargissement avec la vitesse'],
    secousse: [1, 0, 3, 0.1, 'Secousses'],
  },
  Son: {
    sonMoteur: [0.3, 0, 1, 0.05, 'Moteur'],
    sonChocs: [0.8, 0, 1, 0.05, 'Chocs'],
  },
};
