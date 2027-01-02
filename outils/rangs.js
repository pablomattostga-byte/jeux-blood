// Dit où se trouve chaque nombre de l'état du jeu en mémoire, d'après les structures de carnage/blood/ : { structure: [octets, { champ: [décalage, type] }] }.
// Un type est « f64 », « u32 », « u64 », une autre structure, ou [type, combien]. La page lit ainsi l'état sur place, sans qu'aucun rang soit écrit à la main.
'use strict';
const fs = require('fs'), path = require('path');
const dossier = path.join(__dirname, '../carnage/blood'), textes = {}, rangs = {};
for (const f of fs.readdirSync(dossier).filter(f => f.endsWith('.blood') && !f.includes('_tests'))) {
  const texte = fs.readFileSync(path.join(dossier, f), 'utf8'), espace = texte.match(/^namespace (\S+)/m)[1];
  for (const [, nom, corps] of texte.matchAll(/@repr\(C\)\n(?:@\w+\(.*\)\n)*(?:pub |priv )?struct (\w+) \{\n([^}]*)\}/g)) textes[`${espace}.${nom}`] = [espace, corps];
}
const NOMBRES = { f64: 8, u64: 8, u32: 4 };
function lire(type, espace) { // rend [type, octets, alignement]
  const liste = type.match(/^\[(.+); (\d+)\]$/);
  if (liste) { const [t, octets, serre] = lire(liste[1], espace); return [[t, +liste[2]], octets * liste[2], serre]; }
  if (NOMBRES[type]) return [type, NOMBRES[type], NOMBRES[type]];
  const nom = type.includes('.') ? type : `${espace}.${type}`;
  const [octets, , serre] = mesurer(nom);
  return [nom, octets, serre];
}
function mesurer(nom) {
  if (rangs[nom]) return rangs[nom];
  if (!textes[nom]) throw new Error(`structure inconnue : ${nom}`);
  const [espace, corps] = textes[nom], champs = {}; let ici = 0, large = 1;
  for (const [, ouvert, champ, type] of corps.matchAll(/^ {4}(pub )?(\w+): (.+)$/gm)) {
    const [t, octets, serre] = lire(type.trim(), espace);
    ici = Math.ceil(ici / serre) * serre; if (ouvert) champs[champ] = [ici, t];
    ici += octets; large = Math.max(large, serre);
  }
  return rangs[nom] = [Math.ceil(ici / large) * large, champs, large];
}
mesurer('regles.Jeu'); mesurer('regles.Assise');
process.stdout.write(`export const RANGS = ${JSON.stringify(Object.fromEntries(Object.entries(rangs).map(([n, [octets, champs]]) => [n, [octets, champs]])))};\n`);
