# jeux-blood

Jeux et applications en [Blood](https://github.com/anomalyco/blood) 0.0.27, en natif et dans le navigateur (WebAssembly).

```sh
sh outils/installer-blood.sh
export PATH="$HOME/.blood/bin:$PATH"
outils/verifier.sh
```

Pour voir la page après la vérification : `python3 -m http.server 8000`, puis http://localhost:8000/web/.

Le test du navigateur utilise Node.js et Playwright. Le dossier `.claude/skills/blood/` vient du projet Blood (licence MIT, © 2026 Anomaly).
