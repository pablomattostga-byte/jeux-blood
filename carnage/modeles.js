// Les modèles du jeu, dessinés avec formes.js : zombies, colosse, plantes, objets, bâtiments. Calcul pur, rien à charger.
// Chaque modèle se dessine en deux finesses : fin = 1 de près, 0 de loin. Les chocs, eux, suivent toujours les blocs de monde.js.
import { nappe, tube, tour, boule, pave, decoupe, place, deux, alea, pas } from './formes.js';
const { sin, cos, PI, abs, hypot, max } = Math, suite = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const FER = '#3a3532', ROUILLE = '#8a4a26', OS = '#e3d6b8', NOIR = '#1a1716';

// ---------- Zombies : face à +x, pieds à 0. os = [pivot x, pivot y, membre, tissu] : 1 et 2 les jambes, 3 et 4 les bras, 5 la tête ; tissu : 1 si sa couleur change d'un zombie à l'autre ----------
const PEAU = '#86a868', PEAU2 = '#66864f', CREUX = '#34452b', PLAIE = '#5e1f26', LINGE = '#b9b4ab', BRAIES = '#575062';
const lier = (pieces, os) => pieces.flat(9).filter(Boolean).map(p => ({ ...p, os: p.os ?? os }));
const main = (x, y, z, s, fin) => [boule(x + 0.05, y, z, 0.075, 0.035, 0.06, PEAU, { n: fin ? 8 : 5, m: fin ? 5 : 3 }),
  fin && suite(4, i => tube([[x + 0.09, y, z + (i - 1.5) * 0.03, 0.017], [x + 0.16, y + 0.012, z + (i - 1.5) * 0.038, 0.015], [x + 0.2, y - 0.045, z + (i - 1.5) * 0.04, 0.009]], i % 2 ? PEAU : PEAU2, { n: 4 })),
  fin && tube([[x + 0.03, y, z - s * 0.05, 0.02], [x + 0.1, y - 0.02, z - s * 0.095, 0.012]], PEAU, { n: 4 })];
function tete(fin) { // un crâne creusé aux joues, l'arcade lourde, la mâchoire qui pend
  const n = fin ? 16 : 7, m = fin ? 11 : 5, X = 0.06, Y = 1.77;
  const crane = nappe(suite(m + 1, i => { const a = -PI / 2 + PI * i / m; return suite(n, j => {
    const b = j / n * 2 * PI, u = cos(a) * cos(b), v = sin(a), w = cos(a) * sin(b), devant = pas(0.15, 0.8, u);
    const k = 1 - 0.13 * devant * pas(-0.1, -0.35, v) * pas(0.25, 0.5, abs(w)) + 0.07 * devant * pas(0.05, 0.25, v) * pas(0.5, 0.3, v) - 0.1 * pas(-0.5, -1, v) * (1 - devant) + 0.05 * pas(0, -0.7, u);
    return [X + u * 0.185 * k, Y + v * 0.215 * k, -w * 0.158 * k];
  }); }), (x, y, z) => x > 0.14 && y > 1.74 && y < 1.83 && abs(z) > 0.025 ? PEAU2 : y > 1.9 && hypot(x, z - 0.06) < 0.1 ? PLAIE : PEAU, { tourne: true, envers: true });
  return [crane, fin && [
    ...deux(s => [boule(0.205, 1.8, s * 0.066, 0.036, 0.04, 0.042, CREUX, { n: 8, m: 5 }), boule(0.226, 1.797, s * 0.064, 0.02, s > 0 ? 0.019 : 0.014, 0.021, '#ffe27a', { n: 7, m: 4 }),
      tube([[0.2, 1.83, s * 0.02, 0.016], [0.23, 1.845, s * 0.065, 0.018], [0.18, 1.845, s * 0.12, 0.014]], PEAU2, { n: 5 }), boule(0.03, 1.77, s * 0.155, 0.035, 0.05, 0.016, PEAU2, { n: 6, m: 4 })]),
    boule(0.235, 1.745, 0, 0.024, 0.03, 0.02, PEAU2, { n: 6, m: 4 }),
    boule(0.185, 1.655, 0, 0.06, 0.055, 0.07, '#2a0f12', { n: 9, m: 5 }), // la bouche
    tube([[0.04, 1.63, -0.115, 0.028], [0.15, 1.575, -0.085, 0.034], [0.215, 1.56, 0, 0.036], [0.15, 1.575, 0.085, 0.034], [0.04, 1.63, 0.115, 0.028]], PEAU, { n: 6, lisse: 2 }),
    suite(5, i => tube([[0.232 - abs(i - 2) * 0.012, 1.695, (i - 2) * 0.027, 0.011], [0.236 - abs(i - 2) * 0.012, 1.66 + (i % 2) * 0.008, (i - 2) * 0.027, 0.008]], OS, { n: 4, bouts: 0.5 })),
    suite(4, i => tube([[0.222 - abs(i - 1.5) * 0.012, 1.585, (i - 1.5) * 0.03, 0.01], [0.226 - abs(i - 1.5) * 0.012, 1.618, (i - 1.5) * 0.03, 0.006]], OS, { n: 4, bouts: 0.5 })),
    suite(9, i => { const a = 1.9 + i * 0.36, h = 1.86 + 0.07 * alea(i); return tube([[X + cos(a) * 0.15, h, -sin(a) * 0.13, 0.026], [X + cos(a) * 0.19, h - 0.07, -sin(a) * 0.17, 0.022], [X + cos(a) * 0.19 - 0.02, h - 0.17 - 0.08 * alea(i + 9), -sin(a) * 0.165, 0.005]], '#2b2420', { n: 4 }); }), // ce qui reste de cheveux
  ], !fin && boule(0.19, 1.68, 0, 0.06, 0.06, 0.075, '#2a0f12', { n: 5, m: 3 }), !fin && deux(s => boule(0.2, 1.8, s * 0.07, 0.04, 0.035, 0.04, CREUX, { n: 4, m: 2 }))];
}
export function zombie(fin) {
  const n = fin ? 9 : 5, dechire = (q, f) => (a, k, t) => t > q ? 1 + 0.16 * sin(a * f) : 1;
  const jambe = s => lier([
    { ...tube([[0, 0.9, s * 0.1, 0.13, 0.135], [0.02, 0.66, s * 0.14, 0.11, 0.115], [0.045, 0.46, s * 0.15, 0.09], [0.02, 0.3, s * 0.155, 0.1], [-0.01, s > 0 ? 0.2 : 0.27, s * 0.155, 0.115]], BRAIES, { n, bouts: 0.15, creux: dechire(0.8, 4) }) },
    tube([[0.025, 0.36, s * 0.155, 0.06], [-0.01, 0.2, s * 0.155, 0.055, 0.06], [-0.02, 0.07, s * 0.155, 0.045]], PEAU2, { n: fin ? 7 : 4 }),
    s > 0 ? [tube([[-0.07, 0.07, s * 0.155, 0.06, 0.06], [0.05, 0.065, s * 0.16, 0.06, 0.055], [0.15, 0.045, s * 0.17, 0.062, 0.042]], '#2e2622', { n: fin ? 8 : 5 }), tour([[0.058, 0.07], [0.068, 0.12], [0.066, 0.21], [0.058, 0.22]], '#3a302a', { n: fin ? 9 : 5, x: -0.02, z: s * 0.155 })]
      : [tube([[-0.06, 0.045, s * 0.155, 0.042], [0.06, 0.04, s * 0.155, 0.046, 0.034], [0.13, 0.025, s * 0.16, 0.05, 0.022]], PEAU, { n: fin ? 7 : 4 })],
  ], [0, 0.86, s > 0 ? 1 : 2, 0]);
  const bras = s => { const h = s > 0 ? -0.09 : 0.02, z = s * 0.265; return lier([
    { ...tube([[-0.03, 1.43, s * 0.2, 0.085], [0.03, 1.42, z, 0.09], [0.15, 1.39 + h * 0.3, s * 0.3, 0.082], [0.25, 1.36 + h * 0.5, s * 0.305, 0.095]], LINGE, { n: fin ? 8 : 5, bouts: 0.3, creux: dechire(0.7, 3) }), os: [0, 1.42, s > 0 ? 3 : 4, 1] },
    tube([[0.16, 1.385 + h * 0.3, s * 0.3, 0.052], [0.33, 1.33 + h * 0.7, s * 0.31, 0.048], [0.42, 1.345 + h, s * 0.3, 0.052], [0.58, 1.39 + h, s * 0.27, 0.036], [0.64, 1.395 + h, s * 0.26, 0.032]], PEAU, { n: fin ? 7 : 4, lisse: fin ? 2 : 1 }),
    fin && s > 0 && [boule(0.47, 1.4 + h, 0.31, 0.06, 0.02, 0.022, PLAIE, { n: 6, m: 4 }), tube([[0.42, 1.405 + h, 0.315, 0.012], [0.54, 1.425 + h, 0.3, 0.012]], OS, { n: 5 })],
    main(0.64, 1.395 + h, s * 0.26, s, fin),
  ], [0, 1.42, s > 0 ? 3 : 4, 0]); };
  const torse = lier([
    { ...tube([[0.01, 0.8, 0, 0.18, 0.135], [0, 0.95, 0, 0.17, 0.125], [0.01, 1.1, 0, 0.19, 0.14], [-0.02, 1.27, 0, 0.225, 0.15], [-0.035, 1.4, 0, 0.215, 0.135], [-0.01, 1.48, 0, 0.13, 0.1]], LINGE, { n: fin ? 14 : 6, bouts: 0.3 }), os: [0, 0, 0, 1] },
    fin && { ...tube([[0.01, 0.92, 0, 0.18, 0.135], [0.01, 0.8, 0, 0.205, 0.16], [0.01, 0.7, 0, 0.22, 0.175]], LINGE, { n: 14, bouts: 0, creux: (a, k) => k > 1 ? 1 + 0.07 * sin(a * 7) : 1 }), os: [0, 0, 0, 1] }, // la chemise qui dépasse
    tube([[-0.01, 1.42, 0, 0.075], [0.03, 1.62, 0, 0.065]], PEAU2, { n: fin ? 8 : 5 }),
    fin && [ // le flanc ouvert, trois côtes
      boule(0.115, 1.15, 0.085, 0.05, 0.13, 0.095, PLAIE, { n: 9, m: 6 }), suite(3, i => tube([[0.09, 1.075 + i * 0.065, 0.19, 0.014], [0.165, 1.065 + i * 0.065, 0.11, 0.016], [0.17, 1.075 + i * 0.065, 0.02, 0.011]], OS, { n: 5, lisse: 2 })),
      deux(s => decoupe([[0.02, 1.49], [0.13, 1.44], [0.1, 1.36], [0.03, 1.43]], 0, 0.02, '#8f8a80', { plier: (a, y, e) => [0.105 + e - (y - 1.36) * 0.3, y, s * a] })), // le col
    ],
  ], [0, 0, 0, 0]);
  return [...deux(jambe), ...deux(bras), ...torse, ...lier(tete(fin), [0, 1.5, 5, 0])];
}
// Ce que certains portent en plus
const TETE = [0, 1.5, 5, 0];
export const YEUX = () => lier(deux(s => boule(0.232, 1.798, s * 0.066, 0.03, 0.022, 0.03, '#ffffff', { n: 6, m: 4 })), TETE); // des braises, qui brillent par elles-mêmes
export const PLUS = {
  enrage: fin => [ // la mâchoire décrochée, l'échine qui perce la peau, les côtes à nu
    ...lier([boule(0.23, 1.56, 0, 0.075, 0.15, 0.095, '#12060a', { n: 9, m: 6 }), suite(7, i => tube([[0.27 - abs(i - 3) * 0.018, 1.68, (i - 3) * 0.028, 0.014], [0.3 - abs(i - 3) * 0.018, 1.6 - (i % 2) * 0.03, (i - 3) * 0.026, 0.003]], OS, { n: 4 })), suite(6, i => tube([[0.26 - abs(i - 2.5) * 0.018, 1.44, (i - 2.5) * 0.03, 0.014], [0.29 - abs(i - 2.5) * 0.018, 1.52 + (i % 2) * 0.03, (i - 2.5) * 0.028, 0.003]], OS, { n: 4 }))], TETE),
    ...lier([suite(fin ? 7 : 4, i => { const y = 0.95 + i * (fin ? 0.1 : 0.18), l = 0.16 + 0.12 * sin(i * 0.5 + 0.4); return tube([[-0.14, y, 0, 0.035], [-0.17 - l * 0.6, y + 0.07, 0, 0.022], [-0.15 - l, y + 0.17, 0, 0.003]], OS, { n: 5 }); }),
    deux(s => suite(fin ? 4 : 2, i => tube([[-0.12, 1.08 + i * 0.09, s * 0.14, 0.014], [0.02, 1.05 + i * 0.09, s * 0.235, 0.018], [0.17, 1.03 + i * 0.09, s * 0.12, 0.011]], OS, { n: 4, lisse: 2 })))], [0, 0, 0, 0])],
  traqueur: fin => { const P = '#565c7a', N = '#2d3044', n = fin ? 14 : 7, m = fin ? 9 : 5; return [ // des épaules de bœuf, des bras jusqu'aux griffes, un cœur qui rougeoie, des crocs qui remontent ; les bras suivent ceux du modèle
    ...lier([boule(-0.1, 1.42, 0, 0.3, 0.25, 0.4, (x, y) => y < 1.3 ? P : N, { n: n + 4, m, creux: (b, a) => 1 + 0.05 * sin(b * 6 + a * 5) }),
      deux(s => suite(3, i => tube([[-0.05 + i * 0.1, 1.58 - i * 0.03, s * (0.33 + i * 0.03), 0.045], [-0.1 + i * 0.12, 1.76 - i * 0.06, s * (0.43 + i * 0.05), 0.022], [-0.15 + i * 0.13, 1.88 - i * 0.07, s * (0.45 + i * 0.06), 0.003]], OS, { n: 5 }))),
      suite(fin ? 5 : 3, i => tube([[-0.34 + i * 0.03, 1.2 + i * 0.12, 0, 0.05], [-0.52 + i * 0.03, 1.3 + i * 0.13, 0, 0.028], [-0.6 + i * 0.03, 1.45 + i * 0.14, 0, 0.004]], OS, { n: 5 })),
      boule(0.17, 1.2, 0, 0.07, 0.11, 0.11, '#ff5a1f', { n: 9, m: 6 }), suite(3, i => tube([[0.15, 1.1 + i * 0.1, 0.16, 0.022], [0.245, 1.1 + i * 0.1, 0.05, 0.022], [0.245, 1.12 + i * 0.1, -0.05, 0.022], [0.15, 1.13 + i * 0.1, -0.16, 0.022]], N, { n: 5, lisse: 2 }))], [0, 0, 0, 0]),
    ...deux(s => { const h = s > 0 ? -0.09 : 0.02; return lier([tube([[-0.06, 1.45, s * 0.26, 0.13], [0.03, 1.44, s * 0.34, 0.175], [0.16, 1.4 + h * 0.3, s * 0.36, 0.15], [0.29, 1.35 + h * 0.6, s * 0.35, 0.095], [0.4, 1.35 + h, s * 0.33, 0.13], [0.55, 1.38 + h, s * 0.3, 0.1], [0.68, 1.395 + h, s * 0.27, 0.07]], (x, y) => y > 1.45 ? N : P, { n: fin ? 11 : 6, lisse: fin ? 2 : 1 }),
      boule(0.76, 1.395 + h, s * 0.26, 0.13, 0.065, 0.11, P, { n: fin ? 9 : 5, m: fin ? 6 : 3 }), suite(4, i => tube([[0.82, 1.4 + h, s * 0.26 + (i - 1.5) * 0.055, 0.03], [0.96, 1.4 + h, s * 0.26 + (i - 1.5) * 0.075, 0.022], [1.05, 1.31 + h, s * 0.26 + (i - 1.5) * 0.07, 0.003]], OS, { n: 5 }))], [0, 1.42, s > 0 ? 3 : 4, 0]); }),
    ...lier(deux(s => [tube([[0.2, 1.6, s * 0.085, 0.022], [0.28, 1.64, s * 0.1, 0.018], [0.29, 1.76, s * 0.095, 0.003]], OS, { n: 5, lisse: 2 }), tube([[0.12, 1.6, s * 0.12, 0.05], [0.24, 1.57, s * 0.075, 0.05], [0.27, 1.57, 0, 0.05]], P, { n: 6, lisse: 2 })]), TETE)]; },
  gonfle: fin => [boule(0.1, 1.12, 0, 0.5, 0.52, 0.56, (x, y, z) => alea(Math.round(x * 9) + Math.round(y * 9) * 7 + Math.round(z * 9) * 13) > 0.7 ? '#9fbf35' : '#b5d83a', { n: fin ? 18 : 8, m: fin ? 12 : 5, creux: (b, a) => 1 + 0.03 * sin(b * 5 + a * 4) }),
    suite(fin ? 15 : 5, i => { const a = -0.5 + alea(i) * 1.5, b = i * 2.4, r = 0.06 + 0.07 * alea(i + 5); return boule(0.1 + cos(a) * cos(b) * 0.5, 1.12 + sin(a) * 0.52, cos(a) * sin(b) * 0.56, r, r, r, i % 3 ? '#e6f07a' : '#d8a23a', { n: fin ? 8 : 5, m: fin ? 5 : 3 }); })],
  hurleur: fin => [boule(0.25, 1.6, 0, 0.09, 0.17, 0.1, '#14080f', { n: 10, m: 6 }), suite(fin ? 15 : 6, i => { const a = PI * (0.42 + 1.16 * i / (fin ? 14 : 5)), h = 0.5 + 0.35 * alea(i); return tube([[0.05 + cos(a) * 0.1, 1.97, -sin(a) * 0.1, 0.05], [0.02 + cos(a) * 0.24, 1.9, -sin(a) * 0.22, 0.05], [-0.02 + cos(a) * 0.3, 1.9 - h * 0.6, -sin(a) * 0.27, 0.04], [-0.08 + cos(a) * 0.36, 1.9 - h, -sin(a) * 0.33, 0.008]], i % 2 ? '#f4f0ff' : '#cfc6e6', { n: fin ? 6 : 4, lisse: fin ? 2 : 1 }); })],
  porteur: fin => [caisson(fin).map(p => place(p, { k: 0.56, x: -0.55, y: 0.68 })), deux(s => tube([[-0.25, 1.7, s * 0.2, 0.035], [0.1, 1.55, s * 0.19, 0.035], [0.16, 1.2, s * 0.17, 0.035], [-0.2, 0.95, s * 0.2, 0.035]], '#4a3524', { n: 5, lisse: 2 }))],
  kamikaze: fin => [deux(s => [tour([[0, -0.45], [0.16, -0.45], [0.2, -0.41], [0.2, -0.41], [0.2, 0.41], [0.2, 0.41], [0.16, 0.45], [0, 0.45]], '#d42a1e', { n: fin ? 14 : 7, x: -0.48, y: 1.32, z: s * 0.23 }), [-0.22, 0.22].map(h => tour([[0.215, h - 0.05], [0.215, h + 0.05]], '#ffd23f', { n: fin ? 14 : 7, x: -0.48, y: 1.32, z: s * 0.23 }))]),
    tube([[-0.48, 1.75, 0.2, 0.03], [-0.5, 1.95, 0.1, 0.03], [-0.42, 2.1, -0.02, 0.03], [-0.5, 2.26, 0, 0.025]], '#1d1b1a', { n: 6, lisse: 3 }), boule(-0.5, 2.32, 0, 0.1, 0.1, 0.1, '#fff0b0', { n: 8, m: 5, creux: b => 1 + 0.3 * sin(b * 4) }), deux(s => tube([[-0.3, 1.5, s * 0.2, 0.03], [0.14, 1.4, s * 0.17, 0.03], [0.17, 1.05, s * 0.1, 0.03], [-0.3, 0.95, s * 0.2, 0.03]], NOIR, { n: 5, lisse: 2 }))],
};

// ---------- Le colosse ----------
const CUIR = '#8fa85a', CUIR2 = '#6d8446', VESTE = '#5d3f58';
export const colosse = () => [
  ...deux(s => lier([tube([[0, 1.5, s * 0.42, 0.45, 0.48], [0.05, 1, s * 0.56, 0.4], [0.08, 0.6, s * 0.6, 0.32], [0, 0.3, s * 0.6, 0.36]], '#4a4860', { n: 14, bouts: 0.3, creux: (a, k) => k > 2 ? 1 + 0.06 * sin(a * 6) : 1 }), boule(0.28, 0.72, s * 0.6, 0.14, 0.2, 0.2, ROUILLE),
    tube([[-0.25, 0.2, s * 0.6, 0.27, 0.2], [0.15, 0.2, s * 0.62, 0.3, 0.22], [0.55, 0.15, s * 0.65, 0.28, 0.14]], '#2c2523', { n: 12 }), [-1, 0, 1].map(i => boule(0.72, 0.12, s * 0.65 + i * 0.17, 0.1, 0.08, 0.075, '#57524c', { n: 7, m: 5 }))], [0, 1.35, s > 0 ? 1 : 2, 0])),
  ...lier([
    tube([[0.05, 1.05, 0, 0.72, 0.62], [0.2, 1.55, 0, 0.95, 0.85], [0.15, 2.05, 0, 1.02, 0.88], [-0.05, 2.6, 0, 1.15, 0.75], [-0.1, 3, 0, 0.95, 0.55], [0.1, 3.2, 0, 0.4, 0.35]], CUIR, { n: 20, bouts: 0.4, lisse: 2, teint: (i, j) => alea(i * 31 + j) > 0.82 ? CUIR2 : CUIR }),
    ...deux(s => tube([[0.55, 1.05, s * 0.55, 0.3, 0.14], [0.55, 1.7, s * 0.78, 0.36, 0.2], [0.35, 2.35, s * 0.8, 0.4, 0.22], [0, 2.95, s * 0.7, 0.34, 0.2]], VESTE, { n: 10, lisse: 2 })), tube([[-0.35, 1.05, 0, 0.8, 0.4], [-0.4, 1.9, 0, 1, 0.5], [-0.5, 2.7, 0, 1.05, 0.4]], VESTE, { n: 14 }),
    suite(7, i => tube([[1.05 - abs(i - 3) * 0.03, 1.3 + i * 0.17, -0.1, 0.03], [1.07 - abs(i - 3) * 0.03, 1.34 + i * 0.17, 0.12, 0.03]], '#2a1a1c', { n: 5 })), tube([[1.04, 1.28, 0.01, 0.02], [1.1, 1.8, 0.01, 0.02], [1, 2.35, 0.01, 0.02]], PLAIE, { n: 5, lisse: 3 }), // la grande couture
    tour([[0.8, -0.1], [0.84, -0.07], [0.84, 0.07], [0.8, 0.1]], '#3a2c22', { n: 20, x: 0.1, y: 1.12 }), tour([[0, -0.03], [0.17, -0.03], [0.2, 0], [0.17, 0.04], [0, 0.04]], '#b9a06a', { n: 12, axe: 'x', x: 0.95, y: 1.12 }),
    ...deux(s => [boule(-0.05, 3, s * 1.15, 0.5, 0.42, 0.5, CUIR2, { n: 12, m: 8 }), boule(-0.05, 3.1, s * 1.18, 0.5, 0.4, 0.5, FER, { n: 12, m: 7 }), [[0.25, 0.3], [-0.05, 0], [-0.35, 0.3]].map(([x, a]) => tube([[x, 3.38, s * 1.25, 0.1], [x * 1.25, 3.85, s * (1.42 - a * 0.2), 0.012]], OS, { n: 7 }))]),
  ], [0, 0, 0, 0]),
  ...lier([
    boule(0.5, 3.4, 0, 0.42, 0.44, 0.38, CUIR, { n: 16, m: 11, creux: (b, a) => 1 - 0.1 * pas(0.5, 1.2, a) + 0.06 * pas(0.3, 0, abs(a - 0.15)) * max(0, cos(b)) }), tube([[0.4, 3.18, -0.3, 0.13], [0.82, 3.1, -0.16, 0.15], [0.86, 3.09, 0.16, 0.15], [0.4, 3.18, 0.3, 0.13]], CUIR2, { n: 9, lisse: 3 }), boule(0.82, 3.26, 0, 0.1, 0.07, 0.2, '#2a0f12'),
    ...deux(s => [tube([[0.92, 3.14, s * 0.15, 0.055], [0.98, 3.42, s * 0.19, 0.01]], OS, { n: 7 }), boule(0.83, 3.5, s * 0.16, 0.08, 0.07, 0.085, CREUX), boule(0.885, 3.49, s * 0.155, 0.035, 0.03, 0.04, '#ffb02e'), tube([[0.84, 3.57, s * 0.02, 0.06], [0.9, 3.6, s * 0.16, 0.07], [0.78, 3.66, s * 0.3, 0.05]], CUIR2, { n: 7, lisse: 2 }), boule(0.45, 3.42, s * 0.4, 0.09, 0.13, 0.05, CUIR2)]), boule(0.93, 3.4, 0, 0.07, 0.08, 0.09, CUIR2),
    place(tour([[0.02, 0.3], [0.1, 0.18], [0.3, 0.06], [0.44, -0.06], [0.44, -0.06], [0.46, -0.14], [0.4, -0.14]], ROUILLE, { n: 14 }), { x: 0.42, y: 3.68, a: 0.2 }),
  ], [0.3, 3.1, 5, 0]),
];
export const brasColosse = () => deux(s => lier([ // au repère de l'épaule
  tube([[-0.05, 0.1, s * 1.35, 0.4], [0, -0.5, s * 1.62, 0.36], [0.05, -1, s * 1.68, 0.29], [0.05, -1.5, s * 1.66, 0.37], [0, -1.95, s * 1.65, 0.3]], CUIR, { n: 12, lisse: 2 }), boule(0, -2.15, s * 1.65, 0.42, 0.38, 0.4, CUIR2, { n: 12, m: 8 }),
  suite(4, i => boule(0.3, -2.22 + (i % 2) * 0.03, s * 1.65 + (i - 1.5) * 0.19, 0.16, 0.2, 0.11, CUIR, { n: 8, m: 6 })), suite(3, i => tour([[0.36, -0.06], [0.4, 0], [0.36, 0.06]], i % 2 ? FER : '#6b625a', { n: 12, x: 0.03, y: -1.62 - i * 0.13, z: s * 1.65 })),
  suite(6, i => { const a = i / 6 * 2 * PI; return tube([[0.03 + cos(a) * 0.36, -1.75, s * 1.65 + sin(a) * 0.36, 0.06], [0.03 + cos(a) * 0.58, -1.75, s * 1.65 + sin(a) * 0.58, 0.008]], OS, { n: 6 }); }),
], [0, 0, 0, 0]));

// ---------- Plantes ----------
const rocher = (x, y, z, r, k, c, n = 8, m = 5) => boule(x, y, z, r, r * 0.72, r * 0.86, c, { n, m, creux: (b, a) => 0.82 + 0.34 * alea(Math.round(b * 2.2) * 7 + Math.round(a * 2.5) * 13 + k) });
// un jalon à bandes orange et blanches, planté sur ce qui est dur près de la route : on le voit venir de loin, des deux côtés
const jalon = (x, z, y) => [pave([0.14, 3.6, 0.14, x, y + 0.9, z, '#3a3532'], 0), suite(4, i => pave([0.2, 0.42, 0.95, x, y + 1.25 + i * 0.42, z, i % 2 ? '#fff6e2' : '#ff6a1f'], 0))];
export const PLANTES = {
  cactus: fin => { // un saguaro cannelé, trois bras et une fleur
    const cote = (l, n) => tube(l, '#6f8f4a', { n: fin ? n : n / 2, lisse: fin ? 2 : 1, creux: fin ? a => 1 + 0.11 * cos(a * n / 2) : undefined, teint: (i, j) => fin && j % 2 ? '#4f6c34' : '#7f9f56' });
    return [cote([[0, -0.4, 0, 0.3], [0, 1, 0, 0.36], [0.02, 2.8, 0, 0.38], [0, 4.5, 0, 0.3]], 20), cote([[0.1, 1.9, 0, 0.2], [0.6, 1.85, 0.02, 0.2], [0.9, 2.15, 0.03, 0.22], [0.94, 2.8, 0.03, 0.23], [0.9, 3.5, 0.02, 0.18]], 14),
      cote([[-0.1, 1.4, 0, 0.18], [-0.52, 1.38, -0.1, 0.19], [-0.8, 1.65, -0.14, 0.2], [-0.84, 2.5, -0.14, 0.17]], 14), fin && cote([[0, 2.5, 0.1, 0.14], [0.03, 2.5, 0.5, 0.15], [0.03, 2.75, 0.66, 0.16], [0.02, 3.2, 0.66, 0.13]], 12),
      fin && [[0, 4.82, 0], [0.9, 3.7, 0.02], [0.12, 4.74, 0.14]].map(([x, y, z], i) => [suite(5, k => boule(x + cos(k * 1.26) * 0.07, y, z + sin(k * 1.26) * 0.07, 0.06, 0.035, 0.06, i ? '#e2437f' : '#ff8fb0', { n: 6, m: 4 })), boule(x, y + 0.03, z, 0.04, 0.04, 0.04, '#ffd23f', { n: 6, m: 4 })]), fin && suite(4, i => rocher(cos(i * 2) * 0.55, 0, sin(i * 2) * 0.55, 0.16 + 0.1 * alea(i), i, '#a58a68'))];
  },
  lampadaire: fin => { // tourné vers la rue (+x), un peu tordu
    const M = '#565c63'; return [tour([[0.26, -0.4], [0.26, 0.5], [0.18, 0.62], [0.12, 0.7]], '#3f444a', { n: fin ? 10 : 5 }), tube([[0, 0.5, 0, 0.11], [0.03, 3.6, 0.04, 0.09], [0.12, 5.6, 0.05, 0.075], [0.6, 6.5, 0.05, 0.065], [1.5, 6.75, 0.05, 0.06]], M, { n: fin ? 8 : 4, lisse: fin ? 3 : 1 }), pave([1.1, 0.16, 0.42, 1.85, 6.72, 0.05, M], fin ? 0.05 : 0), pave([0.85, 0.06, 0.3, 1.88, 6.62, 0.05, '#fff1c4'], 0),
      fin && [pave([0.3, 0.42, 0.04, 0.1, 2.4, 0.14, '#c9bfae'], 0.01), pave([0.16, 0.5, 0.2, -0.14, 1.5, 0, '#3f444a'], 0.02)]];
  },
  arbreMort: fin => { // un tronc tordu qui se divise quatre fois
    const o = [], pousse = (p, d, r, l, k, g) => {
      const q = p.map((v, i) => v + d[i] * l), m = p.map((v, i) => v + d[i] * l * 0.5 + (alea(g + i) - 0.5) * l * 0.22);
      o.push(tube([[...p, r], [...m, r * 0.82], [...q, k ? r * 0.66 : 0.012]], (x, y, z) => alea(Math.round(y * 7) + Math.round(x * 9)) > 0.6 ? '#8d8478' : '#6e6459', { n: max(4, (fin ? 9 : 5) - (4 - k)), lisse: fin && k > 2 ? 2 : 1, creux: k > 3 ? a => 1 + 0.1 * sin(a * 3) : undefined }));
      if (k) for (let i = 0; i < (k > 3 ? 3 : 2); i++) { const a = g * 1.7 + i * (k > 3 ? 2.1 : 2.9), e = 0.62 + 0.3 * alea(g + i * 3), n = [d[0] * 0.7 + cos(a) * e, d[1] * 0.7 + 0.28, d[2] * 0.7 + sin(a) * e], t = hypot(...n); if (fin || k > 2) pousse(q, n.map(v => v / t), r * 0.62, l * (0.6 + 0.2 * alea(g + i)), k - 1, g * 3 + i + 1); }
    };
    pousse([0, -0.3, 0], [0.08, 0.99, 0.05], 0.27, 1.7, 4, 2);
    return [o, suite(4, i => { const a = i * 1.6 + 0.3; return tube([[0, 0.45, 0, 0.16], [cos(a) * 0.3, 0.12, sin(a) * 0.3, 0.11], [cos(a) * 0.75, -0.1, sin(a) * 0.75, 0.03]], '#6e6459', { n: fin ? 6 : 4 }); })];
  },
};
// Ce qui traîne par terre, sans jamais gêner une roue
export const TRAINE = {
  pierre: () => [rocher(0, 0.02, 0, 0.26, 3, '#b9a68c'), rocher(0.3, 0, 0.16, 0.13, 8, '#a08c72', 6, 4), rocher(-0.2, 0, 0.27, 0.09, 5, '#c7b69c', 6, 4)],
  touffe: () => suite(8, i => { const a = i * 2.4, h = 0.3 + 0.28 * alea(i), e = 0.1 + 0.25 * alea(i + 4); return tube([[cos(a) * 0.05, -0.03, sin(a) * 0.05, 0.022], [cos(a) * e * 0.5, h * 0.7, sin(a) * e * 0.5, 0.016], [cos(a) * e, h, sin(a) * e, 0.003]], i % 3 ? '#b3a05c' : '#8f8248', { n: 3, bouts: 0, lisse: 1 }); }),
  crane: () => [boule(0, 0.13, 0, 0.17, 0.12, 0.12, OS, { n: 9, m: 6 }), tube([[0.1, 0.11, 0, 0.085], [0.34, 0.06, 0, 0.05]], OS, { n: 8 }), ...deux(s => [boule(0.1, 0.16, s * 0.09, 0.04, 0.035, 0.03, NOIR, { n: 6, m: 4 }), tube([[-0.05, 0.2, s * 0.08, 0.035], [-0.07, 0.25, s * 0.27, 0.03], [0.02, 0.4, s * 0.36, 0.006]], '#8a7a5c', { n: 6, lisse: 2 })]), suite(4, i => tube([[-0.35 - i * 0.13, 0, -0.17, 0.018], [-0.36 - i * 0.13, 0.17 - i * 0.02, 0, 0.02], [-0.35 - i * 0.13, 0, 0.17, 0.018]], OS, { n: 4, lisse: 2 }))],
};

// ---------- Objets ----------
const bois = ['#b98a55', '#a67844', '#c2945f', '#9a6d3c'], planche = (b, k, fin) => pave([...b.slice(0, 6), bois[k % 4], ...b.slice(6)], fin ? 0.025 : 0);
function caisson(fin) {
  const r = fin ? undefined : 0, V = '#8a5cff', B = '#2b2540';
  return [pave([1.24, 1.24, 1.24, 0, 1.2, 0, V], fin ? 0.1 : 0), [-1, 1].flatMap(h => [-1, 1].flatMap(s => [pave([1.46, 0.2, 0.2, 0, 1.2 + h * 0.63, s * 0.63, B], r), pave([0.2, 0.2, 1.46, s * 0.63, 1.2 + h * 0.63, 0, B], r), pave([0.2, 1.46, 0.2, h * 0.63, 1.2, s * 0.63, B], r)])),
    ...[0, 1, 2, 3].map(k => { const c = k * PI / 2; return [place(boule(0, 0, 0, 0.05, 0.27, 0.27, '#f4f0ff', { n: fin ? 12 : 6, m: fin ? 6 : 3 }), { x: cos(c) * 0.63, y: 1.2, z: -sin(c) * 0.63, cap: c }), fin && place(decoupe([[0.06, 0.2], [-0.13, -0.02], [0, -0.02], [-0.06, -0.2], [0.13, 0.03], [0, 0.03]], 0, 0.03, V, { plier: (x, y, z) => [z, y, x], centre: [0, 0] }), { x: cos(c) * 0.67, y: 1.2, z: -sin(c) * 0.67, cap: c })]; })].flat(9).filter(Boolean);
}
// De loin, d'un pavé collé à une façade on ne garde que la face qu'on voit, tournée vers +x.
const facette = ([l, h, e, x, y, z, c]) => nappe([1, -1].map(a => [1, -1].map(b => [x + l / 2, y + a * h / 2, z + b * e / 2])), c);
export const OBJETS = {
  caisse: fin => [pave([1.28, 1.28, 1.28, 0, 0.7, 0, '#5c4127'], 0), suite(3, i => deux(s => [planche([1.36, 0.4, 0.07, 0, 0.24 + i * 0.46, s * 0.64], i + (s > 0), fin), planche([0.07, 0.4, 1.36, s * 0.64, 0.24 + i * 0.46, 0], i + 2 + (s > 0), fin)])), suite(4, i => planche([0.32, 0.07, 1.36, (i - 1.5) * 0.345, 1.345, 0], i, fin)),
    deux(s => deux(t => pave([0.16, 1.4, 0.16, s * 0.62, 0.7, t * 0.62, '#8a5f34'], fin ? 0.03 : 0))), deux(s => pave([1.5, 0.15, 0.05, 0, 0.7, s * 0.69, '#8a5f34', s * 0.72], fin ? 0.02 : 0)), fin && deux(s => deux(t => [0.14, 1.26].map(y => boule(s * 0.62, y, t * 0.705, 0.03, 0.03, 0.02, FER, { n: 5, m: 3 }))))],
  baril: fin => { const n = fin ? 24 : 9, R = '#d42a1e'; return [
    tour([[0.72, 0.04], [0.8, 0], [0.84, 0.04], [0.82, 0.1], [0.8, 0.14], [0.8, 0.62], [0.84, 0.68], [0.84, 0.74], [0.8, 0.8]], R, { n }), tour([[0.8, 0.8], [0.805, 0.8], [0.805, 1.4], [0.8, 1.4]], '#f2e6d0', { n }), tour([[0.8, 1.4], [0.84, 1.46], [0.84, 1.52], [0.8, 1.58], [0.8, 2.06], [0.84, 2.12], [0.84, 2.17], [0.8, 2.2], [0.75, 2.17], [0.74, 2.1]], R, { n }), tour([[0.75, 2.1], [0, 2.1]], '#8f1c14', { n }),
    tour([[0.14, 2.1], [0.14, 2.19], [0.14, 2.19], [0, 2.19]], FER, { n: 8, x: 0.42, z: 0.2 }), fin && suite(3, k => { const a = k * 2.1 + 0.5; return place(decoupe([[0, 0.24], [-0.1, 0.06], [-0.17, 0.1], [-0.19, -0.1], [-0.08, -0.24], [0.08, -0.24], [0.19, -0.08], [0.14, 0.12], [0.07, 0.03]], 0, 0.02, NOIR, { plier: (x, y, z) => [z - x * x * 0.6, y, x], centre: [0, -0.08] }), { x: cos(a) * 0.805, y: 1.1, z: -sin(a) * 0.805, cap: a }); }), // la flamme noire : danger
    fin && suite(5, i => { const a = i * 1.3; return tube([[cos(a) * 0.805, 1.42, -sin(a) * 0.805, 0.03], [cos(a) * 0.815, 1.42 - 0.12 - 0.15 * alea(i), -sin(a) * 0.815, 0.012]], R, { n: 5 }); })]; },
  sablier: fin => { const n = fin ? 18 : 8, OR = '#ffd23f'; return [[0.9, 2.65].map(y => tour([[0, -0.12], [0.75, -0.12], [0.86, -0.06], [0.86, 0.06], [0.75, 0.12], [0, 0.12]], OR, { n, y })), tour([[0.4, 1.02], [0.6, 1.12], [0.62, 1.3], [0.45, 1.58], [0.12, 1.77], [0.12, 1.79], [0.45, 1.98], [0.62, 2.26], [0.6, 2.44], [0.4, 2.54]], '#fff3c0', { n }), suite(4, i => { const a = i * PI / 2 + 0.78; return tour([[0.05, 1], [0.1, 1.15], [0.06, 1.4], [0.09, 1.77], [0.06, 2.15], [0.1, 2.4], [0.05, 2.55]], '#c9922a', { n: 7, x: cos(a) * 0.74, z: sin(a) * 0.74 }); }), pave([0.35, 70, 0.35, 0, 38, 0, '#ffe88a'], 0)]; },
  caisson,
  immeuble: fin => { // dix-sept mètres de béton fatigué, 14 m de côté
    const C = '#8d8a94', S = '#6f6b74', V = '#2a3038', r = fin ? 0.06 : 0, o = [pave([13.5, 20, 13.5, 0, 6.9, 0, C], 0), pave([14, 4.2, 14, 0, -1.6, 0, S], r), [4.6, 8.4, 12.2].map(y => pave([14, 0.3, 14, 0, y, 0, '#a39fa8'], r)), pave([14.3, 0.5, 14.3, 0, 16.6, 0, '#5f5b66'], r), deux(s => [pave([14.1, 0.8, 0.35, 0, 17, s * 6.9, '#77737e'], r), pave([0.35, 0.8, 13.5, s * 6.9, 17, 0, '#77737e'], r)])];
    for (let f = 0; f < 4; f++) for (let e = 0; e < 4; e++) for (let i = 0; i < 4; i++) {
      const k = f * 31 + e * 7 + i, x = (i - 1.5) * 3.1, y = [2.9, 6.5, 10.3, 14.3][e], t = { cap: f * PI / 2 }, b = (...d) => place(fin ? pave(d, 0) : facette(d), t), t3 = alea(k);
      if (!e && i === 1) { o.push(b(0.3, 3, 2.1, 6.72, 1.7, x, '#4a3a30'), b(0.4, 0.3, 2.6, 6.85, 3.3, x, S)); continue; } // l'entrée
      o.push(b(0.12, 2.1, 1.7, 6.74, y, x, t3 > 0.85 ? '#e8b55a' : V));
      if (fin) o.push(place(pave([0.34, 0.16, 2.1, 6.86, y - 1.15, x, '#b5b1ba']), t), b(0.2, 0.14, 1.9, 6.8, y + 1.1, x, S), b(0.18, 2.1, 0.09, 6.78, y, x, '#4c4a55'), deux(s => b(0.2, 2.2, 0.12, 6.8, y, x + s * 0.9, S)));
      if (t3 < 0.22) o.push([-0.55, 0.05, 0.6].map((h, q) => place(fin ? pave([0.07, 0.34, 2.1, 6.9, y + h, x, bois[(k + q) % 4]], 0.02) : facette([0.07, 0.34, 2.1, 6.9, y + h, x, bois[(k + q) % 4]]), t))); // condamnée
      else if (fin && t3 > 0.7 && e) o.push(place(pave([0.7, 0.6, 0.9, 7.05, y - 0.8, x, '#c9c5bb']), t)); // un climatiseur
    }
    if (fin) o.push(suite(14, i => { const a = i * 0.9, d = 7.2 + alea(i) * 0.9, q = abs(cos(a)) > abs(sin(a)) ? 1 / abs(cos(a)) : 1 / abs(sin(a)); return rocher(cos(a) * d * q, 0, sin(a) * d * q, 0.3 + 0.5 * alea(i + 3), i, i % 2 ? '#8d8a94' : '#77737e'); }));
    o.push(tour([[0, 1.3], [1.5, 1.3], [1.5, 1.3], [1.55, 1.9], [1.5, 3.6], [1.5, 3.6], [0, 4.5]], '#7a5136', { n: fin ? 16 : 8, x: -3.4, y: 16.8, z: 3 }), deux(s => deux(t => tube([[-3.4 + s, 16.8, 3 + t, 0.09], [-3.4 + s * 0.9, 18.2, 3 + t * 0.9, 0.09]], FER, { n: 5 }))), pave([2.2, 1.3, 1.8, 3, 17.4, -2.5, '#9a969f'], r), tube([[4.5, 16.8, 4.5, 0.05], [4.5, 21, 4.5, 0.03]], FER, { n: 5 }), tube([[4.1, 20, 4.5, 0.03], [4.9, 20, 4.5, 0.03]], FER, { n: 4 }));
    return o;
  },
  tour: fin => { // trente-sept mètres de bureaux vides, 16 m de côté : bandes de vitres, piliers, un coin arraché
    const C = '#a7a2a0', V = '#27313a', r = fin ? 0.06 : 0, n = 9, o = [pave([15.2, 42, 15.2, 0, 15.6, 0, V], 0), pave([16, 5.4, 16, 0, 0.6, 0, '#6d6966'], r), pave([16.4, 1.2, 16.4, 0, 36.7, 0, '#77726f'], r), pave([7, 2.6, 6, -1.5, 38.4, 1, '#8a8583'], r), tube([[5.5, 37, -5, 0.12], [5.5, 46, -5, 0.05]], FER, { n: 5 }), boule(5.5, 46, -5, 0.22, 0.22, 0.22, '#ff2f16', { n: 6, m: 4 })];
    for (let i = 0; i < n; i++) o.push(pave([16, 1.5, 16, 0, 5 + i * 3.7, 0, C], 0)); // un plancher par étage
    o.push(deux(s => deux(t => pave([1.5, 36, 1.5, s * 7.4, 18.5, t * 7.4, '#8f8a88'], 0))));
    for (let f = 0; f < 4; f++) {
      const t = { cap: f * PI / 2 }, b = (...d) => place(fin ? pave(d, 0) : facette(d), t);
      if (fin) for (let i = 0; i < 5; i++) o.push(b(0.35, 31, 0.3, 7.9, 20.5, (i - 2) * 2.5, '#8f8a88'));
      for (let i = 0; i < (fin ? 12 : 5); i++) { const k = alea(f * 17 + i), e = Math.floor(alea(f * 29 + i * 3) * 8), z = (Math.floor(alea(f * 11 + i * 5) * 5) - 2) * 2.5; o.push(b(0.12, 1.9, 2.0, 7.62, 6.85 + e * 3.7, z, k > 0.55 ? '#e8c06a' : k > 0.25 ? '#3d4c58' : '#0d1013')); } // allumée, reflet, brisée
      o.push(b(0.3, 3.2, 3.6, 7.95, 1.5, 0, '#1d2329'), b(0.9, 0.3, 4.6, 8, 3.4, 0, '#55514f'));
    }
    return o;
  },
  boutique: fin => { // quatre vitrines de chaque côté, stores de toile, rideaux de fer ; le toit, à six mètres, est plat
    const M = '#b59f8c', r = fin ? 0.05 : 0, STORES = ['#b8412f', '#2f7d74', '#d8a032', '#5a4a86', '#3f6fa3', '#a8553a', '#6f8a3c', '#c96a8a'], o = [pave([26, 9, 12, 0, 1.5, 0, M], 0), pave([26.4, 0.5, 12.4, 0, 5.9, 0, '#7d6c5e'], r), pave([26.2, 0.9, 12.2, 0, 0, 0, '#6a5f57'], r), pave([2.4, 1.2, 1.8, -7, 6.6, 2, '#9a969f'], r), pave([1.6, 0.9, 1.6, 6, 6.5, -2.5, '#8a8583'], r)];
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
      const k = i + (s > 0 ? 4 : 0), x = (i - 1.5) * 6.3, c = STORES[k], ferme = alea(k + 2) > 0.55, b = (l, h, e, u, y, z, t, a = 0) => pave([l, h, e, x + u, y, s * (6 + z), t, a], 0);
      o.push(b(5, 2.7, 0.14, 0, 1.75, 0.02, ferme ? '#7f858a' : '#1b2229'), b(5.5, 0.8, 0.22, 0, 3.9, 0.08, c), nappe(suite(fin ? 9 : 3, j => { const u = x - 2.7 + 5.4 * j / (fin ? 8 : 2); return [[u, 3.5, s * 6.05], [u, 3.1, s * 6.5], [u, 2.85, s * 6.5]]; }), c, { envers: s > 0, teint: j => j % 2 ? '#e9dfcc' : c }), nappe(suite(2, j => { const u = x - 2.7 + 5.4 * j; return [[u, 3.5, s * 6.05], [u, 3.1, s * 6.5], [u, 2.85, s * 6.5]]; }), '#3a342f', { envers: s < 0 }));
      if (fin) o.push(ferme ? suite(8, j => b(5, 0.06, 0.06, 0, 0.55 + j * 0.34, 0.1, '#5c6166')) : [b(0.12, 2.7, 0.1, -0.9, 1.75, 0.1, '#8a8078'), b(1.6, 0.9, 0.08, 1, 1.1, 0.08, alea(k) > 0.5 ? '#e8c06a' : '#3d4c58')], suite(5, j => b(0.34, 0.42, 0.06, -1.6 + j * 0.8, 3.9, 0.2, alea(k * 5 + j) > 0.2 ? '#f2e6d0' : c)), b(1.2, 1.0, 0.1, -1.4, 5, 0.03, '#2a3038'), b(1.2, 1.0, 0.1, 1.4, 5, 0.03, alea(k + 9) > 0.6 ? '#e8b55a' : '#2a3038'));
    }
    return o;
  },
  pavillon: fin => { // une maison de banlieue, treize mètres sur neuf : bardage, perron, garage, toit à deux pentes ; la façade regarde +z
    const M = '#e9e4d8', B = '#f7f3ea', T = '#4f4a4c', r = fin ? 0.05 : 0, o = [pave([13, 5.2, 9, 0, 0.5, 0, M], 0), pave([13.2, 1.4, 9.2, 0, -0.5, 0, '#8a857d'], 0)];
    const pan = (x0, x1, y0, y1, d, z = 0) => [[[x0, y0, z + d], [x0, y1, z], [x0, y0, z - d]], [[x1, y0, z + d], [x1, y1, z], [x1, y0, z - d]]];
    o.push(nappe(pan(-7.1, 7.1, 2.85, 5.7, 5.2), T, { teint: (i, j) => j === 1 ? '#6a6265' : T }), nappe(pan(-7.1, 7.1, 2.8, 5.6, 5.2), '#2f2b2c', { envers: true }), deux(s => nappe([[[s * 6.5, 3, 4.4], [s * 6.5, 3, -4.4]], [[s * 6.5, 5.5, 0], [s * 6.5, 5.5, 0]]], M, { envers: s > 0 })));
    const baie = (x, y, l, h, z = 4.5, s = 1) => [pave([l + 0.3, h + 0.3, 0.1, x, y, s * z, B], 0), pave([l, h, 0.16, x, y, s * z, alea(x * 3 + y + s) > 0.6 ? '#e8c06a' : '#2c3a44'], 0)];
    o.push(baie(-5, 1.5, 1.5, 1.3), baie(-2.7, 1.5, 1.5, 1.3), baie(-3, 1.5, 2.4, 1.3, 4.5, -1), baie(3, 1.5, 1.6, 1.3, 4.5, -1), pave([1.1, 2.2, 0.16, -0.4, 1, 4.52, '#8c3f34'], 0)); // fenêtres, porte
    o.push(pave([4.2, 2.5, 0.16, 4, 1.1, 4.52, B], 0), pave([5, 0.25, 0.2, 4, 2.5, 4.55, '#c9c2b2'], 0)); // le garage
    o.push(pave([4.6, 0.25, 1.9, -1.2, 0, 5.3, '#a8a39a'], r), pave([5, 0.18, 2.2, -1.2, 2.7, 5.4, T], r), [-3.3, 0.9].map(x => pave([0.18, 2.6, 0.18, x, 1.35, 6.2, B], 0)), pave([0.9, 2.6, 0.9, 4.2, 5.4, -1.6, '#8f5a48'], r)); // perron, cheminée
    if (fin) o.push(suite(4, i => pave([4.1, 0.05, 0.05, 4, 0.2 + i * 0.6, 4.62, '#c2bcae'], 0)), suite(9, i => deux(s => pave([13.04, 0.03, 0.03, 0, 0.1 + i * 0.32, s * 4.51, '#c9c3b6'], 0))), pave([1.5, 0.1, 1, 0.1, -0.1, 6.6, '#a8a39a']), boule(-5, 0.2, 5.2, 0.9, 0.55, 0.5, '#5f7a3c', { n: 8, m: 5 }), boule(2, 0.2, 5, 0.5, 0.5, 0.5, '#6d8844', { n: 7, m: 5 }), pave([1, 0.15, 1, 4.2, 6.8, -1.6, '#6d6966']));
    return o;
  },
  feuillu: fin => { const f = (x, y, z, r, c, k) => boule(x, y, z, r, r * 0.86, r, c, { n: fin ? 11 : 6, m: fin ? 7 : 4, creux: (b, a) => 0.84 + 0.3 * alea(Math.round(b * 2.5) * 5 + Math.round(a * 3) * 11 + k) }); // un arbre de jardin
    return [tube([[0, -0.3, 0, 0.3], [0.05, 1, 0, 0.2], [0, 3, 0.05, 0.15]], '#6b4a33', { n: fin ? 8 : 4 }), f(0, 4, 0, 1.75, '#6c8541', 1), f(0.9, 3.4, 0.6, 1.15, '#5b7338', 4), f(-0.8, 3.5, -0.6, 1.2, '#7a914a', 7), fin && f(0.1, 5, -0.2, 1.1, '#82994e', 9)]; },
  muret: fin => { // un séparateur de voies, cinq mètres, à larges bandes rouges et blanches sur un pied noir : il se voit sur le sel comme sur le bitume
    const P = [[0.45, -0.6], [0.45, 0.25], [0.2, 0.55], [0.14, 1.3], [-0.14, 1.3], [-0.2, 0.55], [-0.45, 0.25], [-0.45, -0.6]], L = suite(6, i => -2.5 + i);
    return [nappe(L.map(x => P.map(([z, y]) => [x, y, z])), '#aaa59c', { teint: (i, j) => j < 1 || j > 6 ? '#26211f' : i % 2 ? '#f2ead8' : '#e2481c' }), deux(s => nappe([P.slice(0, 4).map(([z, y]) => [s * 2.5, y, z]), P.slice(4).reverse().map(([z, y]) => [s * 2.5, y, z])], '#8d8880', { envers: s < 0 })),
      jalon(0, 0, 1.2), fin && [pave([0.35, 0.16, 0.3, -1.3, 1.34, 0, '#3a3532']), boule(1.7, 1.4, 0, 0.12, 0.12, 0.12, '#ffb02e', { n: 8, m: 5 })]];
  },
  rocher: fin => [rocher(0, 0.55, 0, 2.35, 3, '#ffffff', fin ? 15 : 8, fin ? 10 : 5), rocher(1.5, 0.1, 1.2, 1.05, 8, '#dcd6d0', fin ? 10 : 6, fin ? 7 : 4), rocher(-1.3, 0, -1.3, 0.9, 5, '#e8e2da', fin ? 9 : 5, fin ? 6 : 4), jalon(0, 0, 1.2)],
  conteneur: fin => { // neuf mètres de tôle ondulée ; sa couleur change d'un exemplaire à l'autre
    const r = fin ? 0.04 : 0, o = [pave([8.9, 2.5, 2.3, 0, 1.3, 0, '#d9d4cc'], 0), deux(s => deux(t => [pave([0.2, 2.8, 0.2, s * 4.4, 1.2, t * 1.15, '#b8b2a8'], r), pave([9, 0.18, 0.16, 0, 1.3 + s * 1.28, t * 1.17, '#b8b2a8'], r)])), deux(s => deux(t => pave([0.06, 2.2, 0.06, 4.5, 1.3, s * (0.15 + 0.35 * (t > 0)), '#8f8a82'], 0)))];
    if (fin) o.push(suite(20, i => deux(s => pave([0.2, 2.4, 0.08, -4 + i * 0.42, 1.3, s * 1.17, i % 2 ? '#cfc9c0' : '#e2ddd5'], 0))), deux(s => pave([0.1, 2.2, 1, -4.5, 1.3, s * 0.55, '#c9c3ba'])));
    return o;
  },
  gradin: fin => { // face à l'arène (vers -z) : un mur de tôles, quatre marches, et une foule de morts debout
    const foule = ['#7d9a55', '#93a862', '#6b8a5e', '#a39a68'], habits = ['#7a3b2e', '#3f5a73', '#8a7a4a', '#55464f', '#9a5a2e'];
    return [pave([13.5, 3, 0.4, 0, 0.5, -3.3, '#6e4a33'], 0), suite(fin ? 9 : 5, i => pave([0.12, 3, 0.1, -6 + i * (fin ? 1.5 : 3), 0.5, -3.55, '#8a6a4c'], 0)), pave([13.5, 0.25, 0.5, 0, 2.05, -3.3, '#c8542a'], 0),
      suite(4, k => pave([13.5, 1.1 + k * 1.3, 1.7, 0, (1.1 + k * 1.3) / 2, -2.3 + k * 1.6, k % 2 ? '#4d4641' : '#5a524b'], 0)),
      suite(4, k => suite(8, i => { const t = alea(k * 8 + i), x = -6 + i * 1.7 + t * 0.5, y = 1.1 + k * 1.3, z = -2.3 + k * 1.6, h = 1.15 + 0.25 * alea(i * 3 + k), c = foule[Math.floor(t * 4)];
        return t < 0.14 ? [] : [pave([0.55, h, 0.4, x, y + h / 2, z, habits[Math.floor(alea(i + k * 11) * 5)]], 0), fin ? boule(x, y + h + 0.24, z, 0.22, 0.27, 0.24, c, { n: 7, m: 5 }) : pave([0.4, 0.45, 0.4, x, y + h + 0.24, z, c], 0), deux(s => alea(i * 7 + k + s) < 0.45 ? pave([0.14, 0.8, 0.14, x + s * 0.36, y + h + 0.25, z, c, s * 0.3], 0) : [])]; })),
      pave([13.5, 9, 0.4, 0, 4, 3.3, '#57493d'], 0)];
  },
  projecteur: fin => [deux(s => deux(t => pave([0.25, 20, 0.25, s * 0.9, 9, t * 0.9, '#5d5751'], 0))), suite(fin ? 9 : 4, i => deux(s => [pave([2, 0.14, 0.14, 0, 1 + i * (fin ? 2.2 : 5), s * 0.9, '#77706a'], 0), pave([0.14, 0.14, 2, s * 0.9, 1 + i * (fin ? 2.2 : 5), 0, '#77706a'], 0)])),
    pave([0.5, 3, 5, 1, 19.5, 0, '#35312e', -0.25], 0), suite(3, i => suite(2, j => pave([0.2, 1, 1.2, 1.35, 18.8 + j * 1.3, -1.6 + i * 1.6, '#fff6d8', -0.25], 0)))],
  hangar: fin => { // tôle ondulée ; le toit reste plat, on atterrit dessus
    const T = '#a39a90', onde = (L, n, f) => { const q = []; for (let i = 0; i <= n; i++) q.push(f(-L / 2 + L * i / n, i % 2 ? 0.07 : 0)); return q; }, mur = (L, D, t) => place(nappe(onde(L, fin ? L * 2.5 : L, (u, e) => [[u, -3.5, D - e], [u, 3.3, D - e]]), T, { envers: false, teint: (i, j) => i % 2 ? '#857c73' : j ? '#aea59b' : '#8f6b50' }), t), r = fin ? 0.06 : 0;
    return [mur(24, 9, {}), mur(24, 9, { cap: PI }), mur(18, 12, { cap: PI / 2 }), mur(18, 12, { cap: -PI / 2 }), nappe(onde(24.6, fin ? 60 : 24, (u, e) => [[u, 3.5 - e * 0.6, 9.3], [u, 3.5 - e * 0.6, -9.3]]), '#8a8178', { teint: i => i % 2 ? '#7b726a' : '#978e84' }),
      deux(s => [pave([24.8, 0.4, 0.25, 0, 3.32, s * 9.25, '#6b4a34'], r), pave([0.25, 0.4, 18.6, s * 12.25, 3.32, 0, '#6b4a34'], r), deux(t => pave([0.5, 7, 0.5, s * 11.9, 0, t * 8.9, '#6b4a34'], r))]),
      deux(s => [pave([0.2, 5.4, 7.4, s * 12.05, -0.8, 0, '#6f7f86'], r), pave([0.15, 0.3, 7.4, s * 12.2, 1.8, 0, FER], r), pave([0.15, 0.3, 7.4, s * 12.2, -3, 0, FER], r), pave([0.15, 5.2, 0.25, s * 12.2, -0.7, 0, FER], r), deux(t => place(pave([0.12, 0.28, 6, 0, 0, 0, '#ffb02e'], r && 0.03), { x: s * 12.2, y: -0.6, z: t * 1.85, r: t * 0.98 }))]), fin && suite(5, i => deux(s => [pave([2.2, 1, 0.12, -8 + i * 4, 1.6, s * 9.02, '#2a3038'], 0), pave([2.5, 0.14, 0.3, -8 + i * 4, 1, s * 9.08, '#6b4a34'])]))];
  },
  bocage: fin => { // un talus, une haie épaisse et trois peupliers
    const f = (x, y, z, r, h, c, k) => boule(x, y, z, r, h, r * 0.9, c, { n: fin ? 9 : 6, m: fin ? 7 : 4, creux: (b, a) => 0.82 + 0.34 * alea(Math.round(b * 2.5) * 5 + Math.round(a * 3) * 11 + k) });
    return [nappe([[-7.2, 0], [7.2, 0]].map(([x]) => [[x, -0.5, -3], [x, 0.9, -1.4], [x, 1, 1.5]]), '#77683c'), nappe([[-7.2, 0], [7.2, 0]].map(([x]) => [[x, -0.5, -3], [x, 0.9, -1.4], [x, 1, 1.5]]), '#77683c', { envers: true }), suite(fin ? 6 : 4, i => f(-6.2 + i * (fin ? 2.5 : 4.1), 1.9 + 0.4 * alea(i), 0.2 * (i % 2), 2 + 0.5 * alea(i + 3), 1.7, i % 2 ? '#56672f' : '#64763a', i)),
      suite(3, i => { const x = -4.8 + i * 4.8 + alea(i) * 0.8, h = 12 + 3.5 * alea(i + 9); return [tube([[x, 0, 1.4, 0.3], [x + 0.1, h * 0.5, 1.4, 0.16]], '#6b5a42', { n: fin ? 7 : 4 }), f(x, h * 0.56, 1.4, 1.35, h * 0.42, i % 2 ? '#6c7f3c' : '#5c7035', i + 20), fin && f(x + 0.3, h * 0.4, 1.1, 1.3, h * 0.26, '#75893f', i + 30)]; })];
  },
  falaise: fin => { // un front de taille : trois gradins de roche, l'un au-dessus de l'autre
    const n = fin ? 13 : 6, K = ['#b8a080', '#a48c70', '#94795c', '#c4ae90'], rangs = suite(n, i => { const x = -7.3 + 14.6 * i / (n - 1), e = k => (i % (n - 1) ? 0.9 * (alea(i * 7 + k) - 0.5) : 0); return [[x, -0.5, -3.4 + e(1)], [x, 2.4, -3.1 + e(2)], [x, 5.6 + e(3) * 0.4, -2.7 + e(4)], [x, 5.8, -1.3], [x, 8.8, -1 + e(5)], [x, 11.8 + e(6) * 0.4, -0.7 + e(7)], [x, 12, 0.6], [x, 15, 0.9 + e(8)], [x, 17.8 + e(9) * 2, 1.2 + e(10)], [x, 18, 4]]; });
    return [nappe(rangs, K[0], { envers: true, teint: (i, j) => j === 3 || j === 6 ? '#d0bb9c' : K[(j + Math.round(alea(i * 3 + j) * 1.4)) % 4] }), fin && suite(5, i => rocher(-6 + i * 3 + alea(i), 0, -3.9 + alea(i + 4) * 0.5, 0.5 + 0.5 * alea(i + 8), i, K[i % 4]))];
  },
  palissade: fin => { // des bardages de chantier, leurs contreforts et leurs bandes ; derrière, une grue
    const r = fin ? 0.04 : 0;
    return [suite(6, i => pave([2.34, 4.6, 0.12, -6 + i * 2.4, 2, 0, ['#d8d4c8', '#c9c4b6', '#d8d4c8', '#5f7f96', '#c9c4b6', '#d8d4c8'][i]], r)), pave([14.4, 0.5, 0.18, 0, 3.6, -0.06, '#e2611c'], 0), suite(12, i => pave([0.6, 0.5, 0.2, -6.6 + i * 1.2, 0.5, -0.06, i % 2 ? '#f2ead8' : '#e2481c'], 0)), suite(7, i => [pave([0.16, 5, 0.3, -7.2 + i * 2.4, 2, 0.1, FER], 0), fin && tube([[-7.2 + i * 2.4, 3.6, 0.2, 0.06], [-7.2 + i * 2.4, 0, 1.9, 0.06]], FER, { n: 4 })]), suite(7, i => pave([1.5, 0.7, 0.9, -6.6 + i * 2.2, 0.1, -0.5, i % 2 ? '#a5a09a' : '#948f89'], r)),
      fin && suite(3, i => boule(-4.8 + i * 4.8, 4.5, 0, 0.14, 0.18, 0.14, '#ffb02e', { n: 7, m: 4 }))];
  },
  nid: fin => { // un terrier de terre noire et de planches, hérissé de pieux ; une gueule éclairée de chaque côté
    const n = fin ? 20 : 9, tas = nappe(suite(fin ? 9 : 5, i => { const u = i / (fin ? 8 : 4), h = -0.3 + 3 * u; return suite(n, j => { const a = j / n * 2 * PI, k = (2.9 - 1.9 * u * u) * (0.86 + 0.28 * alea(Math.round(a * 3) + i * 7)) * (u === 1 ? 0.3 : 1); return [cos(a) * k, h + 0.25 * alea(j * 3 + i), -sin(a) * k]; }); }), (x, y) => y > 2 ? '#7a4a3e' : y > 1 ? '#64433a' : '#7d6250', { tourne: true, envers: true });
    return [tas, suite(fin ? 13 : 7, i => { const a = i * 2.4, r = 2 + 0.6 * alea(i), h = 2.4 + 1.5 * alea(i + 9); return tube([[cos(a) * r, 0, sin(a) * r, 0.13], [cos(a) * (r + 0.5), h * 0.6, sin(a) * (r + 0.5), 0.11], [cos(a) * (r + 0.9), h, sin(a) * (r + 0.9), 0.02]], i % 3 ? '#6b4a2e' : '#573b24', { n: fin ? 6 : 4 }); }),
      suite(fin ? 9 : 4, i => place(pave([2, 0.12, 0.42, 0, 0, 0, ['#7a5636', '#6b4a2e', '#573b24'][i % 3]], 0), { x: cos(i * 1.9) * 1.8, y: 0.9 + (i % 4) * 0.5, z: sin(i * 1.9) * 1.8, a: 0.5 * (alea(i) - 0.5), cap: i * 1.3 })),
      suite(4, i => { const a = i * PI / 2 + 0.4; return [boule(cos(a) * 2.25, 0.85, sin(a) * 2.25, 0.75, 0.85, 0.75, '#120b0c', { n: fin ? 10 : 6, m: 5 }), boule(cos(a) * 2.62, 0.8, sin(a) * 2.62, 0.42, 0.5, 0.42, '#b6f04a', { n: 7, m: 4 })]; }),
      fin && suite(6, i => { const a = i * 1.05 + 0.2, r = 2.9; return [boule(cos(a) * r, 0.22, sin(a) * r, 0.24, 0.22, 0.2, OS, { n: 8, m: 5 }), tube([[cos(a + 0.3) * r, 0.1, sin(a + 0.3) * r, 0.06], [cos(a + 0.5) * r, 0.12, sin(a + 0.5) * (r + 0.4), 0.06]], OS, { n: 5 })]; }),
      tube([[0, 2.2, 0, 0.1], [0.1, 5.2, 0, 0.07]], '#573b24', { n: 5 }), pave([0.05, 1, 1.5, 0.1, 4.6, 0.8, '#8c1d16'], 0), boule(0.1, 5.35, 0, 0.3, 0.34, 0.28, OS, { n: fin ? 10 : 6, m: 5 })];
  },
  barrage: fin => [suite(7, i => [pave([1.94, 1.5, 1.7, -6 + i * 2, 0.55, 0, i % 2 ? '#a39d96' : '#8f8a84'], fin ? 0.1 : 0), i < 6 && pave([1.94, 1.3, 1.4, -5 + i * 2, 1.95, 0.05 * (i % 3), i % 2 ? '#98928b' : '#aaa49c'], fin ? 0.1 : 0)]), // des blocs empilés, des chevrons orange, des barbelés
    suite(14, i => deux(s => place(pave([0.62, 1, 0.06, 0, 0, 0, i % 2 ? '#f2ece0' : '#e2611c'], 0), { x: -6.4 + i * 0.98, y: 0.75, z: s * 0.9, a: 0.5 }))), pave([13.4, 0.5, 0.3, 0, 2.85, 0, '#e2611c'], fin ? 0.05 : 0), suite(7, i => pave([0.7, 0.52, 0.34, -5.7 + i * 1.9, 2.85, 0, '#f2ece0'], 0)),
    fin && suite(40, i => tube([[-6.6 + i * 0.33, 3.3 + 0.3 * sin(i * 1.6), 0.3 * cos(i * 1.6), 0.025], [-6.27 + i * 0.33, 3.3 + 0.3 * sin(i * 1.6 + 1.6), 0.3 * cos(i * 1.6 + 1.6), 0.025]], '#8f9499', { n: 3 })), deux(s => boule(s * 6.6, 3.35, 0, 0.26, 0.3, 0.26, '#ff9a1f', { n: 8, m: 5 }))],
  digue: fin => { // un talus de sel, retenu par des madriers goudronnés ; un poteau orange tous les cinq mètres
    const n = fin ? 11 : 5, rangs = suite(n, i => { const x = -7.3 + 14.6 * i / (n - 1), e = k => (i % (n - 1) ? 0.9 * (alea(i * 5 + k) - 0.5) : 0); return [[x, -0.5, -3.2], [x, 1.8, -2.4 + e(1)], [x, 4.4 + e(2), -1 + e(3)], [x, 5.6 + e(4), 0.4], [x, 4.6 + e(5), 2], [x, -0.5, 4]]; });
    return [nappe(rangs, '#f2ece0', { envers: true, teint: (i, j) => j < 2 ? '#cfc3ae' : (i + j) % 3 ? '#f2ece0' : '#e2d9c8' }), suite(3, i => pave([14.4, 0.55, 0.3, 0, 0.3 + i * 0.66, -3.3 + i * 0.16, i % 2 ? '#4a3a2e' : '#3b2f27'], fin ? 0.05 : 0)), suite(4, i => pave([0.4, 3.4, 0.4, -5.4 + i * 3.6, 1, -3.45, '#e2611c'], 0)), fin && suite(4, i => pave([0.44, 0.4, 0.44, -5.4 + i * 3.6, 2.3, -3.45, '#f6efe0'], 0))];
  },
  botte: fin => [tour([[0, -0.82], [0.86, -0.82], [0.92, -0.7], [0.92, 0.7], [0.86, 0.82], [0, 0.82]], '#d9b860', { n: fin ? 22 : 10, axe: 'x', y: 0.9 }), deux(s => suite(fin ? 4 : 1, i => tour([[0.14 + i * 0.2, s * 0.83], [0.2 + i * 0.2, s * 0.85], [0.26 + i * 0.2, s * 0.83]], '#b58f3f', { n: fin ? 18 : 8, axe: 'x', y: 0.9 }))), fin && suite(3, i => tour([[0.93, -0.5 + i * 0.5 - 0.02], [0.94, -0.5 + i * 0.5], [0.93, -0.5 + i * 0.5 + 0.02]], '#8c6b2c', { n: 20, axe: 'x', y: 0.9 })), fin && suite(14, i => { const a = alea(i) * 6.3, x = (alea(i + 20) - 0.5) * 1.5; return tube([[x, 0.9 + sin(a) * 0.9, cos(a) * 0.9, 0.015], [x + 0.12, 0.9 + sin(a + 0.1) * 1.08, cos(a + 0.1) * 1.08, 0.008]], '#e9cf85', { n: 3 }); })],
  rampe: (fin, { blocs }) => { // la même courbe que les blocs qui cognent, d'un seul tenant
    const n = blocs.length, clair = blocs[1][6], sombre = blocs[0][6], dos = []; let x = 0, y = 0; dos.push([0, 0]);
    for (let k = 0; k < n; k++) { const a = (k + 0.5) * 0.043; x += cos(a) * 2; y += sin(a) * 2; dos.push([x, y]); }
    const bande = (k, z0, z1, h, c) => nappe([dos[k], dos[k + 1]].map(([x, y]) => [[x, y + h, z1], [x, y + h, z0]]), c);
    return [dos.slice(1).map((_, k) => bande(k, -5, 5, 0.01, k % 2 ? clair : sombre)), deux(s => [nappe(dos.map(([x, y]) => s > 0 ? [[x, -2, 4.9], [x, y, 4.9]] : [[x, y, -4.9], [x, -2, -4.9]]), '#57504a'), tube(dos.map(([x, y]) => [x, y - 0.02, s * 4.95, 0.13]), ROUILLE, { n: fin ? 8 : 4 }), dos.slice(1).map(([x, y]) => tube([[x, -0.5, s * 5, 0.08], [x, y - 0.1, s * 5, 0.08]], FER, { n: 5 })), fin && suite(n - 1, k => tube([[dos[k][0], -0.2, s * 5, 0.05], [dos[k + 1][0], dos[k + 1][1] - 0.1, s * 5, 0.05]], FER, { n: 4 }))]),
      nappe([[[x, y, 4.9], [x, y, -4.9]], [[x, -2, 4.9], [x, -2, -4.9]]], '#46403b'), fin && suite(3, i => tube([[x + 0.02, 0.2 + i * y * 0.36, -4.9, 0.07], [x + 0.02, 0.2 + i * y * 0.36, 4.9, 0.07]], FER, { n: 5 })), fin && suite(n, k => deux(s => boule(dos[k][0] + 0.3, dos[k][1] + 0.03, s * 4.5, 0.07, 0.05, 0.07, FER, { n: 6, m: 3 })))];
  },
};
export const fanion = couleur => { // la toile ondule, l'envers se voit aussi
  const toile = suite(9, i => { const t = i / 8; return suite(4, j => [0.22 * sin(t * 6) * t, 6.9 - j * (0.6 - 0.12 * t) - 0.25 * t * t, 0.1 + t * 2.6]); });
  return [tour([[0.15, -0.5], [0.13, 3], [0.1, 7]], FER, { n: 8 }), boule(0, 7.1, 0, 0.17, 0.17, 0.17, '#ffb02e', { n: 8, m: 5 }), nappe(toile, couleur), nappe(toile, couleur, { envers: true }), [1.2, 2].map(y => tour([[0.17, y], [0.2, y + 0.1], [0.17, y + 0.2]], ROUILLE, { n: 8 }))];
};
export const eclat = () => [boule(0, 0, 0, 0.55, 0.55, 0.55, '#ffffff', { n: 6, m: 4, creux: (b, a) => 0.78 + 0.4 * alea(Math.round(b * 3) + Math.round(a * 3) * 5) })];
export const chair = () => [nappe(suite(9, i => { const a = -PI / 2 + PI * i / 8, e = v => Math.sign(v) * abs(v) ** 0.6; return suite(12, j => { const b = j / 12 * 2 * PI; return [e(cos(a)) * e(cos(b)) * 0.52, e(sin(a)) * 0.52, -e(cos(a)) * e(sin(b)) * 0.52]; }); }), '#ffffff', { tourne: true, envers: true })];
