# jeux-blood : jeux et applications en Blood

Réponds en français. Blood est en pré-alpha : la version est fixée à 0.0.27 (`package.blood`, `outils/installer-blood.sh`, skill). Ne change de version que si on te le demande, et change alors les trois ensemble.

## Avant d'écrire du code
- Lis le skill `.claude/skills/blood/SKILL.md` ; ses dossiers `references/` et `examples/` détaillent la syntaxe et les pièges. Ne devine jamais la syntaxe.
- `blood` introuvable : `sh outils/installer-blood.sh`, puis `export PATH="$HOME/.blood/bin:$PATH"`.
- Cherche l'existant avant d'écrire un utilitaire : `blood pkg search <mot>`, `blood map --sig 'std.*<mot>*'`.

## Boucle de travail
1. Éditer, puis `blood test`. Recommencer.
2. Avant de dire qu'une tâche est finie : `outils/verifier.sh` doit passer en entier (`blood test`, `blood check`, `blood lint`, compilation native, compilation WebAssembly, test dans Chromium).
3. Un échec se montre tel quel. Ne jamais retirer ni affaiblir un test pour faire passer le contrôle.

## Conventions
- `needs { ... }` : obligatoire sur toute fonction qui utilise un service (fichiers, horloge, hasard, terminal…), absent des fonctions de calcul pur. Même principe pour `fails { ... }`.
- Logique du jeu en fonctions pures, testées sans navigateur ; les services se remplacent dans les tests avec `provide { ... }`.
- Toute règle générale (« la balle ne sort jamais ») mérite un test de propriété (`seed: u64, mut random: std.Tape`).

## Organisation
- `main.blood` : logique et tests. `web/web.blood` : fonctions exportées vers le navigateur.
- Une nouvelle fonction exportée : `@export("nom")` et `"nom"` dans `ffi.symbols` de `package.blood`. La compilation part de l'espace de noms `jeux_blood.web` et garde tous ses exports.
- `web/index.html` : page et dessin (JavaScript minimal). `build/` : résultats, hors git.
