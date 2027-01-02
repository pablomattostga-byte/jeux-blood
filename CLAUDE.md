# jeux-blood

Réponds en français, court.

**Projet en cours : le prototype `carnage/`, règles en Blood, image, son et page en JavaScript.** Lis `CONCEPT.md`. Pour toucher à `carnage/blood/`, lis aussi le skill Blood et les « Conventions » ci-dessous, puis lance `outils/noyau-carnage.sh` ; sinon, rien d'autre, ni `outils/verifier.sh`. Le joueur autorise le push direct sur `main`.

# Docteur Bocal, en Blood (terminé, seulement si on te le demande)

Blood est en pré-alpha : la version est fixée à 0.0.27 (`package.blood`, `outils/installer-blood.sh`, skill). Ne change de version que si on te le demande, et change alors les trois ensemble.

## Avant d'écrire du code
- Lis le skill `.claude/skills/blood/SKILL.md` ; ses dossiers `references/` et `examples/` détaillent la syntaxe et les pièges. Ne devine jamais la syntaxe.
- `blood` introuvable : `sh outils/installer-blood.sh`, puis `export PATH="$HOME/.blood/bin:$PATH"`.
- Cherche l'existant avant d'écrire un utilitaire : `blood pkg search <mot>`, `blood map --sig 'std.*<mot>*'`.

## Boucle de travail
1. Éditer, puis `blood test`. Recommencer.
2. Avant de dire qu'une tâche est finie : `outils/verifier.sh` doit passer en entier (`blood test`, `blood check`, `blood lint`, compilation native, compilation WebAssembly, joueur automatique, page assemblée, test sur téléphone simulé).
3. Un échec se montre tel quel. Ne jamais retirer ni affaiblir un test pour faire passer le contrôle.

## Conventions
- `needs { ... }` : obligatoire sur toute fonction qui utilise un service (fichiers, horloge, hasard, terminal…), absent des fonctions de calcul pur. Même principe pour `fails { ... }`.
- Logique du jeu en fonctions pures, testées sans navigateur ; les services se remplacent dans les tests avec `provide { ... }`.
- Toute règle générale (« la balle ne sort jamais ») mérite un test de propriété (`seed: u64, mut random: std.Tape`).

## Organisation
- `jeu/niveau.blood` : la carte du niveau en texte (légende en tête). `jeu/moteur.blood` : toutes les règles, en fonctions pures. `jeu/moteur_tests.blood` : leurs tests.
- `web/web.blood` : fonctions exportées vers le navigateur (`jeu_*`, déjà autorisées dans `ffi.symbols`). La page garde l'adresse d'un `Jeu` et appelle `jeu_pas` 60 fois par seconde. Si l'ordre de `jeu_vue` change, changer `NOMS` dans la page et les lectures de `outils/joueur-automatique.js`.
- `web/index.html` : dessin, sons, commandes. Aucune règle du jeu ici.
- `outils/joueur-automatique.js` : prouve que le niveau est faisable et que chaque ampoule est accessible. À relancer après tout changement de carte ou de physique.
- `outils/assembler.js` : produit `build/docteur-bocal.html`, le jeu en un seul fichier. `build/` est hors git.
- Personnages originaux seulement : le dépôt est public, ne pas reprendre de noms ni de dessins de films ou de jeux existants.
