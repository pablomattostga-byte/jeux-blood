# jeux-blood

**Docteur Bocal** : un jeu de plateforme 2D en un niveau, jouable au doigt sur téléphone. Un génie du mal au cerveau sous verre traverse les toits, change les robots en cubes et affronte le Capitaine Mâchoire.

Le moteur est écrit en [Blood](https://github.com/anomalyco/blood) 0.0.27 et compilé en WebAssembly ; la page ne fait que dessiner.

| Action | Téléphone | Clavier |
|---|---|---|
| Courir | flèches | ← → ou A D |
| Sauter (tenir pour monter plus haut) | Saut | Espace, ↑ ou W |
| Tirer | Rayon | X, K ou Entrée |
| Pause | bouton en haut | P ou Échap |

## Construire

```sh
sh outils/installer-blood.sh
export PATH="$HOME/.blood/bin:$PATH"
outils/verifier.sh
```

Le jeu complet se trouve alors dans `build/docteur-bocal.html`, un seul fichier à ouvrir dans un navigateur.

La vérification utilise Node.js et Playwright. Le dossier `.claude/skills/blood/` vient du projet Blood (licence MIT, © 2026 Anomaly).
