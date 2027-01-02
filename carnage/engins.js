// Les quatre méga-boss, à leur vraie taille : une moissonneuse-batteuse, une excavatrice à godets, un tractopelle, un tombereau de mine. Des formes calculées (formes.js) : ni règle, ni scène.
// Devant, c'est x ; à droite, z ; le sol, y = 0. Chaque partie mobile est à part, autour de son propre axe.
import { nappe, tube, tour, boule, pave, decoupe, place, deux, alea } from './formes.js';
const { sin, cos, PI, hypot, atan2 } = Math, suite = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const FER = '#3a3532', NOIR = '#1a1716', ACIER = '#8f9499', CHROME = '#dfe3e6', VITRE = '#2a3a44', PHARE = '#fff1c4', ROUILLE = '#8a4a26', BANDE = '#f2c11f';
const mettre = (pieces, ou) => [pieces].flat(9).map(p => place(p, ou)); // plusieurs pièces d'un coup
const poutre = (a, b, e, c) => { // une barre carrée d'un point à un autre
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d), plat = hypot(d[0], d[2]);
  return place(pave([l, e, e, 0, 0, 0, c], 0), { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, a: atan2(d[1], plat), cap: -atan2(d[2], d[0]) });
};
const treillis = (a, b, l, h, n, c, e = 0.28) => { // une flèche de grue : quatre membrures et leurs croisillons
  const au = (t, s, u) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + u * h / 2, a[2] + (b[2] - a[2]) * t + s * l / 2];
  return [deux(s => deux(u => poutre(au(0, s, u), au(1, s, u), e, c))), suite(n, i => { const t = i / n, v = (i + 1) / n, u = i % 2 ? 1 : -1; return [deux(s => poutre(au(t, s, u), au(v, s, -u), e * 0.6, c)), poutre(au(t, -u, 1), au(v, u, 1), e * 0.55, c), poutre(au(v, -1, 1), au(v, 1, 1), e * 0.55, c)]; })];
};
const roue = (r, l, c, crans = 22) => [ // un pneu agraire, autour de z
  tour([[r * 0.55, -l / 2], [r * 0.9, -l / 2], [r * 0.98, -l * 0.36], [r * 0.98, l * 0.36], [r * 0.9, l / 2], [r * 0.55, l / 2]], NOIR, { n: 30, axe: 'z' }),
  tour([[0, -l * 0.3], [r * 0.3, -l * 0.3], [r * 0.56, -l * 0.44], [r * 0.56, l * 0.44], [r * 0.3, l * 0.3], [0, l * 0.3]], c, { n: 20, axe: 'z' }),
  suite(crans, i => deux(s => { const a = (i + (s > 0 ? 0 : 0.5)) / crans * 2 * PI; return place(pave([r * 0.1, r * 0.11, l * 0.56, 0, 0, 0, '#252120'], 0), { x: cos(a) * r, y: sin(a) * r, z: s * l * 0.24, a }); })),
  suite(8, i => deux(s => boule(cos(i * PI / 4) * r * 0.2, sin(i * PI / 4) * r * 0.2, s * l * 0.32, 0.07, 0.07, 0.05, ACIER, { n: 6, m: 4 }))),
];
const caisse = (profil, l, c, r = 0.25) => { // un volume tendu entre ses deux flancs, l'arête adoucie
  const m = [profil.reduce((s, p) => s + p[0], 0) / profil.length, profil.reduce((s, p) => s + p[1], 0) / profil.length], rentre = k => profil.map(([x, y]) => [m[0] + (x - m[0]) * k, m[1] + (y - m[1]) * k]), k = 1 - r / 3, fin = rentre(k);
  const rangs = [[fin, -l / 2], [profil, -l / 2 + r], [profil, l / 2 - r], [fin, l / 2]].map(([q, z]) => q.map(([x, y]) => [x, y, z]));
  const bande = rangs.slice(0, -1).flatMap((_, i) => profil.map((_, j) => { const q = (j + 1) % profil.length; return nappe([[rangs[i][j], rangs[i][q]], [rangs[i + 1][j], rangs[i + 1][q]]], c); }));
  return [bande, decoupe(fin, l / 2 - 0.02, l / 2, c), decoupe(fin, -l / 2, -l / 2 + 0.02, c)];
};
const echelle = (x, y0, y1, z, c = BANDE) => [deux(s => tube([[x + s * 0.3, y0, z, 0.05], [x + s * 0.3, y1, z, 0.05]], c, { n: 5 })), suite(Math.round((y1 - y0) / 0.4), i => tube([[x - 0.3, y0 + 0.2 + i * 0.4, z, 0.035], [x + 0.3, y0 + 0.2 + i * 0.4, z, 0.035]], c, { n: 4 }))];
const rambarde = (x0, x1, y, z, c = BANDE) => [tube([[x0, y + 1, z, 0.05], [x1, y + 1, z, 0.05]], c, { n: 5 }), tube([[x0, y + 0.5, z, 0.035], [x1, y + 0.5, z, 0.035]], c, { n: 4 }), suite(Math.ceil(Math.abs(x1 - x0) / 1.4) + 1, i => tube([[Math.min(x0 + i * 1.4, x1), y, z, 0.04], [Math.min(x0 + i * 1.4, x1), y + 1, z, 0.04]], c, { n: 4 }))];

// ---------- La moissonneuse-batteuse ----------
const MR = '#9c2a1c', MR2 = '#7c1f15', MC = '#d8cbb0';
function moissonneuse() {
  const corps = [
    caisse([[-7.4, 1.5], [3.4, 1.5], [3.4, 5.2], [2.2, 6.3], [-5.6, 6.3], [-7.8, 4.6]], 6, MR, 0.4), // le ventre
    caisse([[-5.2, 6.2], [1.9, 6.2], [2.6, 7.7], [-5.8, 7.7]], 5.2, MC, 0.3), suite(6, i => pave([6.9, 0.07, 0.1, -1.6, 7.72, -2 + i * 0.8, '#b3a688'], 0)), // la trémie, pleine de grain
    boule(-1.6, 7.5, 0, 3.3, 0.9, 2.2, '#d6a93f', { n: 16, m: 8, creux: (b, a) => 0.94 + 0.1 * alea(Math.round(b * 4) + Math.round(a * 4) * 7) }),
    caisse([[3.3, 5.2], [5.7, 5.2], [6.3, 7.1], [5.9, 9.1], [3.1, 9.1]], 3.6, MC, 0.3), // la cabine
    nappe([[[6.28, 6.9, 1.5], [6.28, 6.9, -1.5]], [[5.98, 8.8, 1.5], [5.98, 8.8, -1.5]]], VITRE), deux(s => decoupe([[3.5, 6.3], [5.7, 6.3], [6.0, 7.2], [5.7, 8.7], [3.5, 8.7]], s * 1.82 - 0.03, s * 1.82 + 0.03, VITRE)),
    pave([3.4, 0.25, 4, 4.5, 9.2, 0, MR2], 0.08), suite(6, i => pave([0.2, 0.3, 0.45, 6.2, 9.2, -1.6 + i * 0.64, PHARE], 0)), boule(3.6, 9.6, 1.5, 0.22, 0.25, 0.22, '#ff9a1f', { n: 8, m: 5 }),
    deux(s => [pave([10.8, 0.25, 0.12, -2, 3.2, s * 3.04, MC], 0), pave([5.4, 1.2, 0.1, -3.2, 4.5, s * 3.05, MR2], 0), suite(7, i => pave([0.3, 1, 0.1, -5.4 + i * 0.7, 4.5, s * 3.1, NOIR], 0)), pave([2.2, 1.4, 0.1, 1.5, 4.5, s * 3.06, MR2], 0), suite(3, i => suite(5, k => boule(-6.5 + k * 2.3, 1.75 + i * 1.3, s * 3.02, 0.06, 0.06, 0.05, ACIER, { n: 5, m: 3 })))]),
    echelle(3.1, 1.2, 5.2, 2.1), rambarde(-5.4, 2.4, 6.3, 2.75), rambarde(-5.4, 2.4, 6.3, -2.75), deux(s => pave([7.8, 0.12, 0.8, -1.5, 6.28, s * 2.7, FER], 0)),
    tube([[-3.6, 6.8, -2.4, 0.42], [-3.9, 8.5, -2.7, 0.42], [-6.5, 9.2, -3.1, 0.4], [-9.4, 9, -3.3, 0.38], [-10, 8.4, -3.3, 0.36]], MC, { n: 12, lisse: 3 }), // la vis de vidange, repliée
    deux(s => tube([[-6.9, 5.4, s * 1.9, 0.24], [-6.9, 7.6, s * 1.9, 0.24], [-7.3, 8.1, s * 1.9, 0.27]], FER, { n: 10, lisse: 2 })), // deux échappements, au-dessus du moteur
    // l'arrière : un moteur à nu derrière une grille cassée
    pave([0.3, 3.6, 5, -7.35, 3.2, 0, '#1f1a18'], 0), deux(s => pave([0.5, 3.9, 0.35, -7.75, 3.1, s * 2.6, MR2], 0.06)), pave([0.5, 0.35, 5.5, -7.75, 5.1, 0, MR2], 0.06), pave([0.5, 0.35, 5.5, -7.75, 1.3, 0, MR2], 0.06),
    suite(7, i => i === 4 ? place(pave([0.12, 2.3, 0.18, 0, 0, 0, FER], 0), { x: -8.1, y: 2.7, z: 1.2, r: 0.5 }) : pave([0.12, 3.5, 0.18, -7.9, 3.2, -2.1 + i * 0.7, FER], 0)),
    pave([2.2, 0.3, 2.6, 5.2, 2.6, 0, FER], 0.05), place(pave([4.4, 1.7, 3, 0, 0, 0, MR], 0.15), { x: 5.6, y: 2.7, z: 0, a: -0.42 }), deux(s => tube([[3.5, 1.5, s * 1.9, 0.16], [6.9, 1.6, s * 1.9, 0.16]], CHROME, { n: 8 })), // le convoyeur
    pave([1.2, 1, 7, 1.6, 1.9, 0, FER], 0.08), pave([0.8, 0.7, 5.4, -5.4, 1.2, 0, FER], 0.08), // les essieux
    // la barre de coupe : dix-huit mètres
    nappe([[[7.2, 0.5, 9], [7.2, 0.5, -9]], [[7, 1.2, 9], [7, 1.2, -9]], [[7.1, 2.7, 9], [7.1, 2.7, -9]]], MR), nappe([[[7.2, 0.5, 9], [7.2, 0.5, -9]], [[6.9, 1.2, 9], [6.9, 1.2, -9]], [[7, 2.7, 9], [7, 2.7, -9]]], MR2, { envers: true }), pave([3, 0.16, 18, 8.6, 0.42, 0, FER], 0),
    deux(s => [decoupe([[6.9, 0.35], [10.9, 0.3], [11.3, 0.7], [9.4, 2.2], [8, 2.9], [6.9, 2.9]], s * 9 - 0.12, s * 9 + 0.12, MR), tube([[10.6, 0.5, s * 9, 0.3], [12.4, 0.45, s * 9, 0.05]], ACIER, { n: 8 }), suite(4, i => place(pave([0.7, 0.35, 0.05, 0, 0, 0, i % 2 ? BANDE : NOIR], 0), { x: 7.5 + i * 0.7, y: 1.2, z: s * 9.15, a: 0.6 }))]),
    suite(45, i => place(decoupe([[0, -0.14], [0.75, 0], [0, 0.14]], -0.03, 0.03, ACIER), { x: 10.1, y: 0.42, z: -8.8 + i * 0.4, r: PI / 2 })), pave([0.3, 0.3, 18.2, 7, 2.85, 0, MC], 0.05), deux(s => pave([2.6, 0.22, 0.22, 8.2, 3.1, s * 8.6, MR2], 0)),
  ];
  const rabatteur = [tube([[0, 0, -8.7, 0.16], [0, 0, 8.7, 0.16]], ACIER, { n: 8 }), suite(6, k => { const a = k * PI / 3, x = cos(a) * 1.35, y = sin(a) * 1.35; // six barres hérissées de doigts
    return [tube([[x, y, -8.7, 0.07], [x, y, 8.7, 0.07]], MC, { n: 5 }), suite(5, i => poutre([0, 0, -8.6 + i * 4.3], [x, y, -8.6 + i * 4.3], 0.14, MR)), suite(30, i => poutre([x, y, -8.5 + i * 0.586], [x + cos(a - 0.5) * 0.5, y + sin(a - 0.5) * 0.5, -8.5 + i * 0.586], 0.05, ACIER))]; })];
  const pas = 1.5, vis = [tube([[0, 0, -8.7, 0.3], [0, 0, 8.7, 0.3]], ACIER, { n: 10 }), deux(s => nappe(suite(70, i => { const z = 0.4 + i * 8.2 / 69, a = z / pas * 2 * PI * s; return [[cos(a) * 0.28, sin(a) * 0.28, s * z], [cos(a) * 0.72, sin(a) * 0.72, s * z]]; }), '#b9bdc0')), deux(s => nappe(suite(70, i => { const z = 0.4 + i * 8.2 / 69, a = z / pas * 2 * PI * s; return [[cos(a) * 0.28, sin(a) * 0.28, s * z], [cos(a) * 0.72, sin(a) * 0.72, s * z]]; }), '#8f9499', { envers: true }))];
  return {
    fixes: [{ pieces: corps }], braise: [pave([0.2, 3.4, 4.9, -7.56, 3.2, 0, '#ffffff'], 0), suite(4, i => tour([[0, -0.1], [0.5, -0.1], [0.5, 0.1], [0, 0.1]], '#ffffff', { n: 12, axe: 'x', x: -7.7, y: 2.4 + (i % 2) * 1.5, z: i < 2 ? -1.2 : 1.2 }))],
    mobiles: [{ nom: 'rabatteur', ou: [9.5, 2.3, 0], pieces: rabatteur }, { nom: 'vis', ou: [7.9, 1.25, 0], pieces: vis }, ...deux(s => [{ nom: 'roue', r: 1.75, ou: [1.6, 1.75, s * 3.9], pieces: roue(1.75, 1.7, MC) }, { nom: 'roue', r: 1.05, ou: [-5.4, 1.05, s * 2.9], pieces: roue(1.05, 0.9, MC, 18) }])],
  };
}

// ---------- L'excavatrice à godets ----------
const EG = '#a9a08c', EG2 = '#7f7868', EB = '#3f5a6b';
function excavatrice() {
  const chenille = s => { const z = s * 5.5, L = 7.3, r = 1.5; return [
    suite(44, i => { const t = i / 44 * (4 * (L - r) + 2 * PI * r), d = 2 * (L - r); let x, y, a; if (t < d) { x = -(L - r) + t; y = 0.06; a = 0; } else if (t < d + PI * r) { const b = (t - d) / r - PI / 2; x = L - r + cos(b) * r; y = r + sin(b) * r; a = b + PI / 2; } else if (t < 2 * d + PI * r) { x = L - r - (t - d - PI * r); y = 2 * r; a = PI; } else { const b = (t - 2 * d - PI * r) / r + PI / 2; x = -(L - r) + cos(b) * r; y = r + sin(b) * r; a = b + PI / 2; } return place(pave([0.66, 0.26, 3.9, 0, 0, 0, i % 2 ? FER : '#4a443f'], 0), { x, y, z, a }); }),
    suite(7, i => tour([[0, -1.3], [0.85, -1.3], [0.85, 1.3], [0, 1.3]], EG2, { n: 14, axe: 'z', x: -5.2 + i * 1.73, y: 1.1, z })), pave([10.6, 1.2, 2.6, 0, 1.9, z, EG2], 0.1), pave([12, 0.3, 4.2, 0, 3.3, z, EG], 0.06), suite(9, i => pave([0.6, 0.32, 0.1, -4.8 + i * 1.2, 3.3, z + s * 2.12, i % 2 ? BANDE : NOIR], 0))]; };
  const base = [deux(chenille), pave([8.5, 2, 8, 0, 4, 0, EG2], 0.2), tour([[4.6, 4.8], [4.6, 6], [3.9, 6.3], [3.9, 7.3], [4.8, 7.5], [4.8, 7.9]], EG, { n: 32 }), suite(24, i => { const a = i * PI / 12; return pave([0.5, 1, 0.5, cos(a) * 4, 6.8, sin(a) * 4, FER, 0, -a], 0); })];
  const M = [1.5, 26, 0], tourelle = [
    pave([11, 0.8, 8, -0.5, 8.3, 0, EG], 0.1), caisse([[-4.5, 8.6], [3.6, 8.6], [3.6, 13.6], [2.4, 15], [-4.5, 15]], 6.6, EB, 0.35), suite(5, i => deux(s => pave([1, 1.1, 0.1, -3.6 + i * 1.5, 12.8, s * 3.31, VITRE], 0))), suite(3, i => deux(s => pave([1.5, 1.7, 0.12, -3.2 + i * 2.4, 10, s * 3.31, EG2], 0))),
    rambarde(-5.6, 4.6, 8.7, 3.9), rambarde(-5.6, 4.6, 8.7, -3.9), echelle(-4.8, 8.7, 15, 3.6), suite(2, i => tour([[0.5, 15], [0.5, 17], [0.62, 17.1], [0.62, 17.3]], FER, { n: 12, x: -3.4 + i * 1.6, z: -1.8 })),
    deux(s => [treillis([2.5, 15, s * 2.4], [1.5, 26, s * 1.1], 0.9, 0.9, 6, EG, 0.24), poutre([-4, 15, s * 2.4], [1.5, 26, s * 1.1], 0.34, EG)]), pave([1.4, 0.9, 3.4, 1.5, 26, 0, EG2], 0.1), boule(1.5, 27, 0, 0.35, 0.35, 0.35, '#ff3b2f', { n: 8, m: 5 }),
    treillis([3.5, 11.9, 0], [21, 10.4, 0], 2.4, 2.4, 9, EG, 0.34), pave([17.5, 0.25, 1.5, 12, 12.3, 0, FER], 0.04), suite(12, i => tour([[0.24, -0.8], [0.24, 0.8]], ACIER, { n: 8, axe: 'z', x: 4.5 + i * 1.35, y: 12.55, z: 0 })), rambarde(4, 19, 13.1, 1.25), // la flèche et son tapis
    deux(s => [tube([[...M.slice(0, 2), s * 1, 0.09], [20, 11.8, s * 1, 0.09]], FER, { n: 5 }), tube([[...M.slice(0, 2), s * 1, 0.09], [12, 13, s * 1, 0.09]], FER, { n: 5 }), tube([[...M.slice(0, 2), s * 1, 0.09], [-16.5, 11.4, s * 1.6, 0.09]], FER, { n: 5 })]),
    caisse([[17.6, 9], [21.2, 9.3], [22, 11], [20.6, 13], [17.6, 13.4]], 2.2, EB, 0.2), deux(s => [pave([7, 1.1, 0.5, 19.5, 7.6, s * 2.2, EG2, -0.55], 0.06), tour([[0, -0.3], [1.1, -0.3], [1.1, 0.3], [0, 0.3]], FER, { n: 16, axe: 'z', x: 21.5, y: 6, z: s * 2.3 })]),
    deux(s => treillis([-4, 11.2, s * 1.7], [-18, 11.2, s * 1.7], 0.7, 1.5, 8, EG, 0.3)), pave([13, 0.25, 4, -11, 10.3, 0, FER], 0.04), rambarde(-17.6, -5.6, 12, 2.1), rambarde(-17.6, -5.6, 12, -2.1), pave([1, 0.7, 12.4, -14.8, 11, 0, EG2], 0.08), pave([1, 0.7, 12.4, -17.2, 11, 0, EG2], 0.08), // le bras d'équilibre
  ];
  const poids = [ // un bloc de béton pendu à ses chaînes rouillées, lézardé
    pave([3.8, 5, 3.4, 0, 0, 0, '#b3aca0'], 0.18), suite(3, i => pave([3.9, 0.35, 3.5, 0, -1.8 + i * 1.8, 0, i % 2 ? '#a19a8e' : '#8f887c'], 0.05)), suite(8, i => deux(s => place(pave([0.34, 0.7, 0.04, 0, 0, 0, i % 2 ? '#c9341f' : '#ece5d5'], 0), { x: -1.5 + i * 0.43, y: -2.1, z: s * 1.76, a: 0.5 }))),
    deux(s => tube([[s * 0.4, 2.4, 1.73, 0.04], [s * 0.1, 1, 1.74, 0.05], [s * 0.7, 0.2, 1.74, 0.04], [s * 0.3, -1.3, 1.73, 0.02]], NOIR, { n: 4 })), deux(s => deux(t => suite(6, i => place(tour([[0.1, -0.1], [0.24, -0.1], [0.24, 0.1], [0.1, 0.1]], ROUILLE, { n: 8, axe: i % 2 ? 'x' : 'z' }), { x: s * 1.2, y: 2.6 + i * 0.36, z: t * 1.1 }))))];
  const godets = [tour([[3.2, -0.9], [3.6, -1], [3.6, 1], [3.2, 0.9]], EG2, { n: 40, axe: 'z' }), tour([[0, -1.1], [0.9, -1.1], [0.9, 1.1], [0, 1.1]], FER, { n: 18, axe: 'z' }), suite(10, k => { const a = k * PI / 5; return deux(s => poutre([cos(a) * 0.8, sin(a) * 0.8, s * 0.7], [cos(a) * 3.3, sin(a) * 3.3, s * 0.7], 0.32, EG)); }),
    suite(10, k => mettre([caisse([[3.4, -0.9], [5, -1.05], [5.3, 0.1], [4.6, 0.9], [3.4, 0.8]], 2.3, '#8a7f6c', 0.12), suite(4, i => place(decoupe([[0, -0.16], [0.75, 0], [0, 0.16]], -0.08, 0.08, CHROME), { x: 5.15, y: -1, z: -0.9 + i * 0.6, a: -1.1 })), pave([1.4, 0.16, 2, 4.3, -0.98, 0, NOIR], 0)], { a: k * PI / 5 }))];
  return { fixes: [{ pieces: base }], tourelle: [{ pieces: tourelle }], poids, mobiles: [{ nom: 'godets', tourelle: true, ou: [21.5, 6, 0], pieces: godets }] };
}

// ---------- Le tractopelle ----------
const TJ = '#d99a1c', TJ2 = '#a8740f';
function tractopelle() {
  const corps = [
    caisse([[-6, 1.6], [3.2, 1.6], [3.4, 3.1], [2.9, 4.6], [-1.8, 4.9], [-6, 4.6]], 3.5, TJ, 0.25), suite(6, i => deux(s => pave([0.18, 1.3, 0.1, 0.3 + i * 0.4, 3.6, s * 1.77, NOIR], 0))), pave([0.14, 1.9, 2.6, 3.35, 3.1, 0, NOIR], 0), suite(5, i => pave([0.1, 0.12, 2.5, 3.44, 2.4 + i * 0.36, 0, ACIER], 0)), // le capot et sa calandre
    caisse([[-3.6, 4.7], [0.6, 4.7], [0.9, 6.3], [0.5, 8], [-3.4, 8]], 3.4, '#2f2b2a', 0.25), nappe([[[0.94, 6, 1.45], [0.94, 6, -1.45]], [[0.62, 7.75, 1.45], [0.62, 7.75, -1.45]]], VITRE), deux(s => decoupe([[-3.3, 5.3], [0.4, 5.3], [0.7, 6.3], [0.35, 7.7], [-3.2, 7.7]], s * 1.73 - 0.02, s * 1.73 + 0.02, VITRE)), deux(s => pave([0.2, 3.2, 0.14, -1.4, 6.4, s * 1.77, TJ], 0)),
    pave([4.6, 0.3, 3.9, -1.5, 8.15, 0, TJ], 0.1), suite(4, i => pave([0.16, 0.34, 0.5, 0.82, 8.1, -1.4 + i * 0.93, PHARE], 0)), boule(-2.8, 8.55, -1.2, 0.24, 0.28, 0.24, '#ff9a1f', { n: 8, m: 5 }), tube([[-2, 4.7, 1.4, 0.16], [-2, 8.7, 1.4, 0.16], [-2.3, 9.1, 1.4, 0.18]], FER, { n: 9, lisse: 2 }),
    deux(s => [pave([4.4, 0.25, 1.5, -3.6, 4.75, s * 2.3, TJ2], 0.08), pave([1.4, 0.3, 1.3, -6, 1.2, s * 1.9, FER], 0.06), echelle(-0.8, 1.2, 4.6, s * 1.95), suite(5, i => place(pave([0.5, 0.3, 0.06, 0, 0, 0, i % 2 ? NOIR : BANDE], 0), { x: -5.4 + i * 0.6, y: 2.1, z: s * 1.8, a: 0.6 }))]),
    pave([1, 0.9, 5, 2.4, 1.5, 0, FER], 0.08), pave([1.1, 1, 4.6, -3.9, 2, 0, FER], 0.08), pave([1.2, 3, 1.6, -6.5, 2.9, 0, TJ2], 0.1), deux(s => [pave([0.6, 2.6, 0.5, -6.4, 1.6, s * 2.1, FER], 0.06), pave([1.5, 0.3, 1.2, -6.4, 0.3, s * 2.1, FER], 0.05)]), // le tablier arrière et ses stabilisateurs
  ];
  const godet = [ // le bouclier : sa lame devant, neuf mètres de large
    nappe([[1.9, -1.5], [0.4, -1.55], [-0.9, -1.2], [-1.35, -0.2], [-1.1, 0.9], [-0.3, 1.6]].map(([x, y]) => [[x, y, 4.5], [x, y, -4.5]]), TJ2), nappe([[1.9, -1.62], [0.35, -1.7], [-1.05, -1.32], [-1.52, -0.2], [-1.25, 1], [-0.3, 1.74]].map(([x, y]) => [[x, y, 4.5], [x, y, -4.5]]), TJ, { envers: true }),
    deux(s => decoupe([[1.9, -1.62], [0.35, -1.7], [-1.05, -1.32], [-1.52, -0.2], [-1.25, 1], [-0.3, 1.74], [0.2, 0.9], [1.2, -0.7]], s * 4.5 - 0.1, s * 4.5 + 0.1, TJ)), pave([0.7, 0.2, 9.3, 1.8, -1.6, 0, ACIER], 0.04), suite(11, i => pave([0.9, 0.24, 0.36, 2.4, -1.58, -4.3 + i * 0.86, CHROME, -0.08], 0.03)),
    suite(6, i => pave([0.14, 2.3, 0.3, -1.5, 0.1, -3.9 + i * 1.56, TJ2, 0.1], 0)), suite(16, i => place(pave([0.34, 0.55, 0.05, 0, 0, 0, i % 2 ? NOIR : BANDE], 0), { x: -0.95, y: 1.38, z: -4.2 + i * 0.56, cap: PI / 2, a: 0.02 })),
  ];
  const bras = [pave([3.9, 0.75, 0.6, -1.95, 0, 0, TJ2], 0.1), tour([[0, -0.9], [0.45, -0.9], [0.45, 0.9], [0, 0.9]], FER, { n: 12, axe: 'z' })]; // vers l'arrière, autour de son pied
  const avant = [caisse([[-0.6, -0.5], [0.3, -0.6], [3.4, 3.2], [3, 4], [1.6, 3.4], [-0.4, 0.8]].map(([x, y]) => [-x, y]), 0.9, TJ, 0.1), mettre([pave([0.7, 3.6, 0.7, 0, -1.7, 0, TJ], 0.08), caisse([[-0.9, -3.4], [0.7, -3.4], [0.9, -4.6], [-0.2, -5], [-1.3, -4.4]], 1.5, FER, 0.1), suite(4, i => pave([0.2, 0.6, 0.2, 0.8, -4.8, -0.55 + i * 0.37, CHROME, 0.3], 0))], { x: -3.3, y: 3.6 }), deux(s => tube([[0, 1, s * 0.3, 0.14], [-2, 3.6, s * 0.3, 0.14]], CHROME, { n: 7 }))];
  return {
    fixes: [{ pieces: corps }], godet, levier: bras, pelle: avant, verin: [tube([[0, 0, 0, 0.3], [0.5, 0, 0, 0.3]], FER, { n: 12 }), tube([[0.5, 0, 0, 0.19], [1, 0, 0, 0.19]], '#f4f7f9', { n: 12 })],
    mobiles: [...deux(s => [{ nom: 'roue', r: 1.9, ou: [-3.9, 1.9, s * 2.6], pieces: roue(1.9, 1.3, TJ, 20) }, { nom: 'roue', r: 1.35, ou: [2.4, 1.35, s * 2.55], pieces: roue(1.35, 1, TJ, 18) }])],
  };
}

// ---------- Le tombereau ----------
const BJ = '#e0a81e', BJ2 = '#b07d12', BJ3 = '#f0bd3a';
function tombereau() {
  const corps = [
    deux(s => [pave([12.4, 1.1, 0.7, -0.4, 2.7, s * 1.5, FER], 0.06), pave([5.2, 0.5, 2.2, 3.5, 4.3, s * 3.35, BJ2], 0.08), pave([0.9, 1.9, 2.3, 1.1, 3.4, s * 3.3, BJ2], 0.08), pave([3, 1.5, 1.3, -0.4, 2.3, s * 3.7, BJ], 0.14), suite(4, i => pave([0.1, 1.5, 0.1, -1.5 + i * 0.75, 2.3, s * 4.37, BJ2], 0))]), // le châssis, les ailes, les réservoirs
    tour([[0, -2.6], [0.75, -2.6], [0.95, -1.2], [1.25, -0.7], [1.25, 0.7], [0.95, 1.2], [0.75, 2.6], [0, 2.6]], FER, { n: 18, axe: 'z', x: -3.7, y: 2.05 }), pave([0.8, 0.8, 6, 3.7, 2.05, 0, FER], 0.08), // les ponts
    caisse([[2.2, 2.9], [5.7, 2.9], [5.9, 6.1], [2.2, 6.1]], 4.5, BJ, 0.15), pave([1, 0.9, 8.9, 6, 1.75, 0, BJ], 0.16), suite(18, i => place(pave([0.5, 0.94, 0.06, 0, 0, 0, i % 2 ? NOIR : BANDE], 0), { x: 6.52, y: 1.75, z: -4.25 + i * 0.5, cap: PI / 2, a: 0 })), // le capot, le pare-chocs
    deux(s => [pave([0.4, 3.7, 0.5, 6, 4.3, s * 2.45, BJ3], 0.1), pave([0.5, 1.5, 1.5, 5.9, 3.2, s * 3.55, BJ], 0.14), tour([[0, -0.1], [0.5, -0.1], [0.56, 0.1], [0.44, 0.14], [0.4, 0.02], [0, 0.02]], CHROME, { n: 16, axe: 'x', x: 6.2, y: 3.2, z: s * 3.55 })]), pave([0.4, 0.5, 5.4, 6, 6, 0, BJ3], 0.1), pave([0.3, 0.3, 5.4, 6.05, 2.5, 0, FER], 0),
    suite(11, i => poutre([6.08, 2.55, -2.05 + i * 0.41], [6.16, 5.85, -2.05 + i * 0.41], 0.13, FER)), suite(3, i => pave([0.16, 0.16, 4.5, 6.2, 3.3 + i * 0.85, 0, ACIER], 0)), // la calandre : des barreaux devant le feu
    pave([4.6, 0.3, 8.9, 3.9, 6.35, 0, BJ2], 0.06), rambarde(1.8, 6, 6.5, 4.3), rambarde(1.8, 6, 6.5, -4.3), tube([[6.1, 7.5, -1.3, 0.05], [6.1, 7.5, 4.3, 0.05]], BANDE, { n: 5 }), tube([[6.1, 7, -1.3, 0.035], [6.1, 7, 4.3, 0.035]], BANDE, { n: 4 }), suite(5, i => tube([[6.1, 6.5, -1.3 + i * 1.4, 0.04], [6.1, 7.5, -1.3 + i * 1.4, 0.04]], BANDE, { n: 4 })),
    caisse([[2.7, 6.5], [5.4, 6.5], [5.7, 7.4], [5.3, 9], [2.7, 9]], 2.6, BJ, 0.16).map(l => mettre(l, { z: -2.8 })), nappe([[[5.68, 7.4, -1.7], [5.68, 7.4, -3.9]], [[5.34, 8.75, -1.7], [5.34, 8.75, -3.9]]], VITRE), deux(s => decoupe([[3.2, 7.4], [5.3, 7.4], [5, 8.7], [3.2, 8.7]], -2.8 + s * 1.33 - 0.02, -2.8 + s * 1.33 + 0.02, VITRE)), // la cabine, perchée à gauche
    pave([1.4, 1.5, 1.8, 3.8, 7.2, 2.4, '#8a847c'], 0.1), suite(5, i => pave([0.06, 1.2, 1.5, 4.54, 7.2, 2.4, i % 2 ? NOIR : FER], 0)), deux(s => tube([[2.3, 5.8, s * 1.1, 0.26], [2.1, 9.4, s * 1.1, 0.26]], FER, { n: 10 })),
    suite(10, i => pave([0.5, 0.1, 0.9, 6.5, 2.5 + i * 0.42, 4 - i * 0.02, FER], 0)), deux(s => tube([[6.75, 2.4, 4 + s * 0.45, 0.05], [6.6, 7.4, 4 + s * 0.45, 0.05]], BANDE, { n: 5 })), boule(4.2, 9.2, -2.8, 0.26, 0.32, 0.26, '#ff9a1f', { n: 8, m: 5 }),
    deux(s => tube([[-2.2, 2.9, s * 1, 0.34], [-0.2, 4.5, s * 1, 0.3]], CHROME, { n: 10 })), pave([0.4, 1.4, 5, -6.5, 2.9, 0, FER], 0.06), deux(s => pave([0.1, 0.4, 0.7, -6.74, 2.9, s * 1.9, '#c4241a'], 0)),
  ];
  const B = ([x, y]) => [x + 5.5, y - 4.6], flanc = [[-7.1, 5.4], [-7.4, 8.4], [1.9, 10.1], [1.9, 4.7], [1.2, 4.2], [-6.9, 4.9]];
  const benne = [
    deux(s => [decoupe(flanc.map(B), s * 4.4 - 0.16, s * 4.4 + 0.16, BJ), suite(7, i => { const x = -6.6 + i * 1.35, y = 8.4 + (x + 7.4) * 0.183; return poutre([...B([x, 5 - (x + 6.9) * 0.1]), s * 4.64], [...B([x, y]), s * 4.64], 0.3, BJ2); }), poutre([...B([-7.4, 8.45]), s * 4.5], [...B([2, 10.15]), s * 4.5], 0.42, BJ3), poutre([...B([-7, 5]), s * 4.5], [...B([1.4, 4.3]), s * 4.5], 0.34, BJ2)]),
    nappe([[1.3, 4.1], [-6.9, 4.9], [-7.3, 5.4]].map(p => [[...B(p), 4.5], [...B(p), -4.5]]), BJ2, { envers: true }), nappe([[1.6, 4.6], [-6.9, 5.2]].map(p => [[...B(p), 4.4], [...B(p), -4.4]]), FER),
    pave([0.4, 5.8, 9, 7.3, 2.6, 0, BJ], 0.08), suite(6, i => pave([0.24, 5.6, 0.34, 7.56, 2.6, -3.9 + i * 1.56, BJ2], 0)), pave([5.2, 0.34, 9.3, 9.9, 5.6, 0, BJ, 0.1], 0.1), pave([0.4, 0.6, 9.3, 12.35, 5.85, 0, BJ3], 0.1), suite(18, i => pave([0.06, 0.5, 0.5, 12.58, 5.85, -4.25 + i * 0.5, i % 2 ? NOIR : BANDE], 0)), suite(5, i => pave([5, 0.24, 0.24, 9.9, 5.85, -3.8 + i * 1.9, BJ2, 0.1], 0)),
  ];
  const charge = suite(20, i => boule(-1 + (i % 5) * 1.65 + 0.4 * alea(i), 3.5 + 1.2 * alea(i + 30) + (i % 5) * 0.28, -3.2 + Math.floor(i / 5) * 2.1 + 0.5 * alea(i + 60), 1.1 + 0.5 * alea(i + 90), 0.95, 1.15, i % 3 ? '#b7a68c' : '#9c8b70', { n: 7, m: 5, creux: (b, a) => 0.8 + 0.3 * alea(Math.round(b * 3) * 7 + Math.round(a * 3) * 3 + i) })); // la pierre
  return {
    fixes: [{ pieces: corps }], benne: [benne, charge], braise: [pave([0.1, 3.4, 4.5, 5.98, 4.2, 0, '#ffffff'], 0)], feux: [deux(s => tour([[0, -0.03], [0.42, -0.03], [0.42, 0.03], [0, 0.05]], '#ffffff', { n: 16, axe: 'x', x: 6.3, y: 3.2, z: s * 3.55 })), suite(5, i => pave([0.14, 0.34, 0.7, 6.16, 6.5, -1 + i * 1.2, '#ffffff'], 0))],
    mobiles: deux(s => [{ nom: 'roue', r: 2.05, ou: [3.7, 2.05, s * 3.75], pieces: roue(2.05, 1.5, BJ, 20) }, { nom: 'roue', r: 2.05, ou: [-3.7, 2.05, s * 3.3], pieces: roue(2.05, 2.5, BJ, 20) }]),
  };
}
// ---------- Le convoi : un camion blindé, et les deux motos qu'il cache ----------
const CB = '#4d5a3c', CB2 = '#3b452e', CJ = '#e0a81c';
export const camion = () => [
  pave([11.6, 0.5, 1.5, 0, 0.95, 0, FER], 0.05), caisse([[-6, 1.1], [4.2, 1.1], [4.2, 3.1], [3.5, 3.75], [-5.5, 3.75], [-6, 3.2]], 2.9, CB, 0.16), // la caisse
  suite(6, i => deux(s => [pave([1.45, 1.9, 0.12, -5.1 + i * 1.68, 2.2, s * 1.48, i % 2 ? CB2 : '#566445'], 0.03), suite(4, k => boule(-5.1 + i * 1.68 + (k % 2 ? 0.58 : -0.58), k < 2 ? 1.45 : 2.95, s * 1.55, 0.06, 0.06, 0.03, ACIER, { n: 5, m: 3 }))])), // les plaques et leurs rivets
  deux(s => [suite(12, i => place(pave([0.5, 0.36, 0.05, 0, 0, 0, i % 2 ? NOIR : CJ], 0), { x: -5.6 + i * 0.84, y: 1.22, z: s * 1.56, a: 0.4 })), pave([1.3, 0.28, 0.06, -3.2, 3.2, s * 1.47, NOIR], 0), pave([1.3, 0.28, 0.06, 1, 3.2, s * 1.47, NOIR], 0)]), // la bande de danger, les meurtrières
  caisse([[4.3, 0.9], [6.5, 0.9], [6.6, 1.9], [6, 2.9], [4.3, 2.95]], 2.7, CB2, 0.16), deux(s => pave([1.1, 0.5, 0.05, 5.1, 2.4, s * 1.36, VITRE], 0)), nappe([[[6.46, 2.14, 1.1], [6.46, 2.14, -1.1]], [[6.12, 2.72, 1.05], [6.12, 2.72, -1.05]]], VITRE), suite(5, i => poutre([6.52, 2.05, -1 + i * 0.5], [6.1, 2.82, -1 + i * 0.5], 0.06, FER)), // la cabine, son pare-brise grillagé
  decoupe([[6.5, 0.45], [7.9, 0.4], [6.7, 1.7]], -1.5, 1.5, '#6d7178'), suite(5, i => poutre([6.7, 1.68, -1.3 + i * 0.65], [7.95, 0.46, -1.3 + i * 0.65], 0.12, CJ)), // l'étrave
  tour([[0, 3.7], [1, 3.7], [0.95, 4.2], [0.7, 4.4], [0, 4.45]], CB2, { n: 14, x: -1 }), deux(s => tube([[-0.5, 4.1, s * 0.22, 0.1], [1.7, 4.3, s * 0.22, 0.08]], NOIR, { n: 7 })), // la tourelle
  suite(5, i => tube([[-5 + i * 2, 3.7, 0, 0.1], [-5.2 + i * 2, 4.5, 0, 0.01]], ACIER, { n: 5 })).filter((_, i) => i !== 2), deux(s => tube([[4.1, 2.8, s * 1.1, 0.12], [3.9, 4.5, s * 1.1, 0.12]], CHROME, { n: 8 })), pave([0.12, 2, 1.1, -6.05, 2.2, 0.62, CB2], 0.03), pave([0.12, 2, 1.1, -6.05, 2.2, -0.62, CB2], 0.03), suite(2, i => boule(5.2, 3.1, i ? 0.7 : -0.7, 0.2, 0.2, 0.2, '#ff9a1f', { n: 7, m: 4 })), deux(s => pave([0.08, 0.24, 0.4, -6.1, 1.2, s * 1.15, '#c4241a'], 0)),
];
export const roueCamion = () => roue(0.66, 0.5, '#6d7178', 12);
export const moto = () => [ // petite, blindée, sans pilote : un bouclier devant, deux grosses roues
  deux(s => tour([[0.24, -0.16], [0.44, -0.16], [0.5, -0.07], [0.5, 0.07], [0.44, 0.16], [0.24, 0.16], [0.24, -0.16]], NOIR, { n: 18, axe: 'z', x: s * 0.85, y: 0.5 })), deux(s => tour([[0, -0.1], [0.26, -0.1], [0.26, 0.1], [0, 0.1]], CJ, { n: 10, axe: 'z', x: s * 0.85, y: 0.5 })),
  pave([1.1, 0.5, 0.42, -0.05, 0.72, 0, CB2], 0.08), pave([0.95, 0.26, 0.36, -0.35, 1.1, 0, NOIR], 0.08), boule(0.25, 1.12, 0, 0.42, 0.2, 0.22, CB, { n: 10, m: 6 }), // le moteur, la selle, le réservoir
  decoupe([[0.95, 0.75], [1.3, 0.5], [1.12, 1.25], [0.7, 1.5]], -0.42, 0.42, '#6d7178'), deux(s => decoupe([[-1, 0.7], [1, 0.62], [0.8, 1.05], [-0.8, 1.1]], s * 0.34 - 0.04, s * 0.34 + 0.04, CJ)), suite(3, i => tube([[1.2, 0.75, (i - 1) * 0.28, 0.05], [1.75, 0.7, (i - 1) * 0.28, 0.005]], CHROME, { n: 5 })),
  tube([[0.72, 1.35, -0.45, 0.04], [0.72, 1.42, 0.45, 0.04]], FER, { n: 5 }), deux(s => tube([[-0.2, 0.45, s * 0.3, 0.07], [-1.35, 0.72, s * 0.3, 0.09]], CHROME, { n: 7 })), boule(1.08, 1.12, 0, 0.06, 0.14, 0.14, '#fff1c4', { n: 8, m: 5 }),
];
export const ENGINS = [null, moissonneuse, excavatrice, tractopelle, tombereau];

// ---------- Le blé : une gerbe par carré de trois mètres ----------
const PAILLE = ['#dcb452', '#c99d3f', '#e6c46a', '#b98a35'];
export const bloc = () => [nappe([[[-1.5, 1.05, 1.5], [0, 1.2, 1.5], [1.5, 1.05, 1.5]], [[-1.5, 1.2, 0], [0, 1.02, 0], [1.5, 1.2, 0]], [[-1.5, 1.05, -1.5], [0, 1.2, -1.5], [1.5, 1.05, -1.5]]].map(l => l.map(([x, y, z]) => [x, y, z])), PAILLE[0], { envers: true, teint: (i, j) => PAILLE[(i * 2 + j) % 3] }),
  deux(s => [nappe([[[-1.5, 0, s * 1.5], [1.5, 0, s * 1.5]], [[-1.5, 1.1, s * 1.5], [1.5, 1.1, s * 1.5]]], PAILLE[1], { envers: s > 0, teint: i => i ? PAILLE[1] : '#6e5426' }), nappe([[[s * 1.5, 0, -1.5], [s * 1.5, 0, 1.5]], [[s * 1.5, 1.1, -1.5], [s * 1.5, 1.1, 1.5]]], PAILLE[1], { envers: s < 0, teint: i => i ? PAILLE[1] : '#6e5426' })])];
export const epis = () => suite(44, i => { // des tiges fines et leurs épis, qui dépassent du bloc
  const x = (alea(i) - 0.5) * 3, z = (alea(i + 50) - 0.5) * 3, h = 1.35 + 0.4 * alea(i + 100), a = alea(i + 150) * 6.3, p = 0.18 + 0.15 * alea(i + 200), c = PAILLE[i % 4], X = cos(a) * p, Z = sin(a) * p, l = 0.05, dx = -sin(a) * l, dz = cos(a) * l;
  const f = [[[x - dx * 0.5, 0.5, z - dz * 0.5], [x + dx * 0.5, 0.5, z + dz * 0.5]], [[x + X * 0.4 - dx * 0.5, h - 0.3, z + Z * 0.4 - dz * 0.5], [x + X * 0.4 + dx * 0.5, h - 0.3, z + Z * 0.4 + dz * 0.5]], [[x + X * 0.7 - dx * 1.5, h - 0.12, z + Z * 0.7 - dz * 1.5], [x + X * 0.7 + dx * 1.5, h - 0.12, z + Z * 0.7 + dz * 1.5]], [[x + X, h, z + Z], [x + X, h, z + Z]]];
  return nappe(f, c);
});
export const chaume = () => suite(9, i => place(pave([1.5, 0.05, 0.14, 0, 0, 0, PAILLE[i % 4]], 0), { x: (alea(i + 7) - 0.5) * 2, y: 0.05 + 0.02 * (i % 3), z: (alea(i + 31) - 0.5) * 2.2, cap: alea(i) * 3.1 }));
