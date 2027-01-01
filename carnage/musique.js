// La musique, composée et fabriquée sur place : aucun fichier à charger. Des cordes pincées calculées, saturées, et une batterie ;
// chaque instrument entre quand la tension monte (0 : calme, 1 : on te traque), à la mesure suivante.
const HZ = 22050, E = 41.2; // un mi grave

// ---------- Les sons, calculés une fois ----------
const graver = (duree, f) => { const d = new Float32Array(Math.round(duree * HZ)); f(d); return d; };
function pincer(d, hz, tenue, depart = 0) { // une corde : un souffle qui tourne en rond et s'assourdit
  const n = Math.round(HZ / hz - 0.5), c = Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) c[i] = (c[i] + c[(i + 1) % n]) / 2; // attaque moins aigre
  for (let i = depart, j = 0; i < d.length; i++, j = (j + 1) % n) { d[i] += c[j]; c[j] = (c[j] + c[(j + 1) % n]) / 2 * tenue; }
}
function saturer(d, fort, aigu, grave, fin) { // l'ampli : on écrase, on coupe les deux bouts, on étouffe
  let a = 0, b = 0, c = 0, haut = 0;
  for (let i = 0; i < d.length; i++) { a += aigu * (Math.tanh(d[i] * fort) - a); b += aigu * (a - b); c += grave * (b - c); d[i] = (b - c) * Math.min(1, (d.length - i) / 400) * Math.exp(-i / HZ * fin); haut = Math.max(haut, Math.abs(d[i])); }
  for (let i = 0; i < d.length; i++) d[i] /= haut || 1;
}
const accord = (ton, duree, tenue, fin) => () => graver(duree, d => { for (const [k, retard] of [[0, 0], [7, 60], [12, 130]]) pincer(d, E * 2 * 2 ** ((ton + k) / 12), tenue, retard); saturer(d, 6, 0.55, 0.06, fin); });
const frappe = (duree, f) => () => graver(duree, d => { let p = 0, s = 0; for (let i = 0; i < d.length; i++) { const t = i / HZ, [hz, v, b, clair] = f(t), n = Math.random() * 2 - 1; p += hz / HZ * 2 * Math.PI; s += 0.35 * (n - s); d[i] = Math.tanh(Math.sin(p) * v + (clair ? n - s : n) * b) * Math.min(1, (d.length - i) / 200); } });
const SONS = {
  caisse: frappe(0.34, t => [50 + 220 * Math.exp(-t * 34), 1.6 * Math.exp(-t * 11), 0.5 * Math.exp(-t * 260)]),
  claire: frappe(0.3, t => [185 + 60 * Math.exp(-t * 40), 0.7 * Math.exp(-t * 24), 0.9 * Math.exp(-t * 15)]),
  charley: frappe(0.07, t => [1, 0, 0.9 * Math.exp(-t * 70), true]),
  cymbale: frappe(1.5, t => [1, 0, 0.8 * Math.exp(-t * 3), true]),
  basse: () => graver(0.9, d => { pincer(d, E * 2, 0.994); for (let i = 0, p = 0; i < d.length; i++) { p += E / HZ * 2 * Math.PI; d[i] += 0.3 * Math.sin(p) * Math.exp(-i / HZ * 3); } saturer(d, 7, 0.42, 0.03, 1.6); }),
  aigue: () => graver(2.2, d => { pincer(d, E * 4, 0.999); pincer(d, E * 4 * 1.006, 0.999); saturer(d, 6, 0.3, 0.03, 0.4); }),
  bourdon: () => graver(5.5, d => { for (const k of [2, 3, 4.01, 5.98]) for (let i = 0, p = 0; i < d.length; i++) { p += E * 2 * k / HZ * 2 * Math.PI; d[i] += Math.sin(p + 0.8 * Math.sin(p / 2)) * Math.sin(Math.PI * i / d.length) ** 2 / k; } saturer(d, 1.6, 0.3, 0.01, 0); }),
};
for (const ton of [0, 5, 10]) { SONS['etouffe' + ton] = accord(ton, 0.3, 0.97, 9); SONS['ouvert' + ton] = accord(ton, 1.5, 0.998, 0.7); } // trois hauteurs, le reste se rejoue un peu plus vite ou plus lent

// ---------- La partition : seize pas par mesure ; un chiffre = demi-tons au-dessus du ton (a = 10, c = 12), - = la note tient, . = silence ----------
const RIFFS = ['0.00.00.3.0.5.3-', '0.00.00.6-5-3.1-', '000.000.000.7-5-', '0--.3--.5--.6-5-', '0.000.0.1.000.3-', '5--.3--.1-----..'];
const COUPLETS = [[0, 0, 0, 1, 0, 0, 3, 1], [2, 2, 4, 1, 2, 2, 3, 5], [4, 0, 4, 1, 4, 0, 2, 5]], DECALAGES = [[0, 0, 0, 0, 3, 3, 0, 0], [0, 0, 5, 0, 0, 0, 3, 0], [0, 0, 0, 0, 5, 3, 0, 0]];
const CAISSES = ['x.......x.......', 'x..x..x.x..x..x.', 'x.xxx.xxx.xxx.xx'], CHANTS = ['c-..a-..7-..a-7-', 'c-c.f-..c-..a---', '7-..a-..c-..d-c-', '0-0.3-..5-..3---'];
const lire = c => c === '.' || c === '-' ? null : parseInt(c, 36);

export function creerMusique(ctx, sortie) {
  const volume = ctx.createGain(); volume.gain.value = 0; volume.connect(sortie);
  const pistes = {}; for (const nom of ['batterie', 'basse', 'guitare', 'chant', 'nappe']) { pistes[nom] = ctx.createGain(); pistes[nom].connect(volume); }
  const prets = {}, attente = Object.keys(SONS);
  let pas = 0, quand = 0, palier = 0, ambiance = null;
  function preparer() { const nom = attente.shift(); if (!nom) return true; const d = SONS[nom](), b = prets[nom] = ctx.createBuffer(1, d.length, HZ); b.getChannelData(0).set(d); return false; } // un par image, pour ne rien figer
  function jouer(nom, t, piste, fort, demi = 0, duree = 0) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = prets[nom]; s.playbackRate.value = 2 ** (demi / 12); g.gain.value = fort; s.connect(g); g.connect(pistes[piste]); s.start(t);
    if (duree) { g.gain.setValueAtTime(fort, t + duree); g.gain.linearRampToValueAtTime(0, t + duree + 0.03); s.stop(t + duree + 0.04); }
  }
  const gratter = (n, t, tenue, ton, seconde, fort) => { const k = n + ton, base = k < 3 ? 0 : k < 8 ? 5 : 10; if (tenue) jouer('ouvert' + base, t, 'guitare', fort, k - base, tenue * seconde * 0.98); else jouer('etouffe' + base, t, 'guitare', fort * 0.9, k - base); };
  function unPas(t, seconde, ton, tension) {
    const i = pas % 16, mesure = Math.floor(pas / 16), m = mesure % 8, partie = Math.floor(mesure / 8) % 3;
    if (i === 0) palier = tension < 0 ? -1 : tension < 0.3 ? 0 : tension < 0.55 ? 1 : tension < 0.8 ? 2 : 3; // on ne change d'allure qu'au début d'une mesure
    else if (tension > 0.8 && palier >= 0 && i % 4 === 0) palier = 3; // sauf quand ça chauffe d'un coup
    if (palier < 0) { // au garage, à la fin : un bourdon, quelques notes
      if (i === 0 && m % 2 === 0) jouer('bourdon', t, 'nappe', 0.3, ton + [0, 0, -2, 3][m >> 1]);
      const n = ['0...............', '......7.........', '0.........3.....', '....5...........'][mesure % 4][i]; if (lire(n) !== null) jouer('aigue', t, 'chant', 0.35, ton + lire(n));
      return;
    }
    const d = ton + DECALAGES[partie][m], riff = RIFFS[COUPLETS[partie][m]], n = lire(riff[i]); let tenue = 0; while (riff[i + tenue + 1] === '-') tenue++;
    if (i % 2 === 0 && (palier || i % 4 === 0)) jouer('charley', t, 'batterie', i % 4 ? 0.3 : 0.5);
    if (CAISSES[Math.max(0, palier - 1)][i] === 'x') jouer('caisse', t, 'batterie', 0.62);
    if (palier && (i === 4 || i === 12 || m === 7 && i > 9 && i % 2 === 0 || m === 7 && palier > 1 && i > 12)) jouer('claire', t, 'batterie', i === 4 || i === 12 ? 0.75 : 0.5);
    if (i === 0 && m % 4 === 0 && palier > 1) jouer('cymbale', t, 'batterie', 0.4);
    if (palier < 2) { if (i % 2 === 0) jouer('basse', t, 'basse', i % 4 ? 0.42 : 0.6, d + (i === 14 ? 3 : i === 10 && m % 2 ? 5 : 0) - 12 + 12 * (d < -4), seconde * 1.8); } else if (n !== null) jouer('basse', t, 'basse', 0.5, d + n - 12, seconde * (tenue + 1));
    if (palier === 1 && n !== null && tenue) gratter(n, t, tenue + 1, d, seconde, 0.45); // d'abord les seules notes tenues
    if (palier > 1 && n !== null) gratter(n, t, tenue && tenue + 1, d, seconde, 0.7);
    if (palier > 2 && m > 3) { const c = CHANTS[(m + partie) % 4], a = lire(c[i]); if (a !== null) { let l = 1; while (c[i + l] === '-') l++; jouer('aigue', t, 'chant', 0.45, ton + a + 12, l * seconde); } }
  }
  return { avancer(fort, tension, { tempo, ton }) { // à chaque image : écrit un quart de seconde d'avance
    const t = ctx.currentTime, seconde = 15 / (tension < 0 ? 84 : tempo);
    if (!preparer()) return;
    volume.gain.setTargetAtTime(fort, t, 0.15);
    if (!fort) { quand = 0; return; }
    if (ambiance !== tension < 0) { ambiance = tension < 0; pas = 0; if (quand) quand = Math.max(quand, t + 0.1); }
    if (quand < t) quand = t + 0.05; // au départ, ou après un arrêt
    for (; quand < t + 0.25; pas++, quand += seconde) unPas(quand, seconde, ton, tension);
  } };
}
