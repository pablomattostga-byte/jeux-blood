# Carnage : fiche du prototype

Course-destruction 3D pour téléphone, dans l'esprit de Carmageddon. Univers entièrement original : aucun nom, véhicule ni image repris.

## Ce qui fait le jeu
- **La course compte.** Elle donne une direction et une pression ; c'est elle qui rend le détour tentant.
- **Un monde assez ouvert.** On quitte la route pour explorer un peu, puis on y revient.
- **S'acharner.** Des voitures ratent, tombent, se retournent, et on va les achever.
- **Des zombies** à la place des piétons.
- **Un chrono large** : seuls les tours, les sabliers et la Rallonge le rechargent, le chaos rapporte des points.

## Méthode : petit, moche, pas cher
Des cubes gris, une seule question par étape. On ne passe à la suivante que si le joueur répond oui, téléphone en main.

1. **Conduire est-il amusant, sans aucun but ?** Une voiture, un sol, une colline, un tremplin.
2. **Percuter, retourner et achever est-il jouissif ?** Une voiture à malmener.
3. **Zombies et chrono donnent-ils envie de continuer ?**
4. **Une boucle avec des détours donne-t-elle envie d'explorer ?**

Moche, mais pas mou : caméra, secousses et son des chocs existent en version simple dès l'étape 1.

Étapes 1, 2 et 3 : validées par le joueur. Étape 4 : construite, conduite et dérapage réglés avec lui. Ajoutés à sa demande, à juger : le choix entre quatre véhicules, une grille de départ de douze voitures, un style désert et ferraille (attirail en blocs, formes originales), des sols qui ralentissent hors de la route, sept caractères d'adversaires (`CARACTERES` dans `monde.js`, leur conduite dans `decider`), un bouton Saut qui devient Figure en l'air (`voltiger`), sept sortes de zombies (`ZOMBIES` : errants, enragés, gonflés, hurleurs, porteurs, kamikazes, colosses), de gros barils en dépôts loin de la route et une jauge que seuls les zombies entament, cinq passerelles qui coupent les virages (`PASSERELLES`), quinze caissons cachés qui donnent sept pouvoirs (`POUVOIRS`, `ouvrir`).

**Progression, à sa demande :** deux modes, « Contre la montre » et « Survie » (cinq vies, pas de chrono). Un circuit se gagne de trois façons, une seule suffit : tours, épaves ou zombies (`but` dans `CIRCUITS`) ; il ouvre le suivant. Le score devient des crédits, pour acheter des voitures au garage ou réparer en roulant. Les chocs, les zombies dangereux et les kamikazes usent la voiture ; à zéro elle explose et renaît ailleurs. Sauvegarde : `carnage-progres` (`progres` dans `jeu.js`).

**Affichage :** tout ce qui s'écrit longe les bords, les pédales sont des contours transparents ; rien au milieu.

## Technique
- JavaScript, sans Blood et sans étape de construction. Three.js pour l'image, cannon-es (`RaycastVehicle`) pour la physique, chargés depuis cdn.jsdelivr.net en versions fixées.
- Tout dans `carnage/` : `reglages.js` (toutes les valeurs à régler, rien d'autre), `monde.js` (circuits, types d'objets, objets posés, véhicules à choisir, adversaires : des données, rien d'autre), `jeu.js`, `index.html`.
- **Monde reçu de l'éditeur** (`ajouts`, `retraits`) : ajouter les `ajouts` à la liste d'objets du circuit concerné (`OBJETS_DUNES`, …) ; un retrait vise soit une ligne de cette liste, à supprimer, soit un objet semé par la graine, à exclure du remplissage.
- **Curseurs dans le jeu** pour chaque valeur de `reglages.js`, et un bouton qui copie les valeurs. Le joueur règle lui-même et colle le résultat.
- Blood : à rediscuter seulement si le prototype plaît.

## Budget
- Ne rien ajouter qui ne serve pas la question de l'étape. Pas de décor.
- Contrôle : la page démarre sans erreur et répond au doigt, en un seul script. Une capture au plus. Le ressenti se juge par le joueur.
- Un réglage reçu : modifier `reglages.js`, republier ce seul fichier, répondre en deux phrases.
- Grouper les appels d'outils. Ne pas relire un fichier déjà lu. Pas de sous-agent, pas de recherche web.

## Un grand jeu avec peu de code
- **Une seule sorte d'objet** : forme, masse, solidité, récompense. Voiture, zombie, caisse et bus sont des lignes de données, pas du code.
- **Une seule voiture**, déclinée en adversaires par ses réglages.
- **Un monde généré** : la route est une liste de points ; le relief et le remplissage viennent d'une formule et d'une graine.
- **Un éditeur dans le jeu** à l'étape 4 : le joueur pose lui-même tremplins, zombies et bâtiments, puis copie le résultat.
- **Modèles 3D libres (CC0)** à la place des cubes, seulement une fois les quatre étapes validées. Noter la source et la licence.
