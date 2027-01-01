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

Étapes 1, 2 et 3 : validées par le joueur. Étape 4 : construite, conduite et dérapage réglés avec lui. Ajoutés à sa demande, à juger : le choix entre quatorze véhicules (dix au garage, quatre à gagner sur les chefs), une grille de départ de douze voitures au plus, un style désert et ferraille (attirail en blocs, formes originales), des sols qui ralentissent hors de la route, sept caractères d'adversaires (`CARACTERES` dans `monde.js`, leur conduite dans `decider`), tous au volant des voitures du garage repeintes (`rival` dans `monde.js` : leur force vient de la fiche du joueur), un bouton Saut qui devient Figure en l'air (`voltiger`) et qui pousse la voiture à chaque figure différente d'un même vol (`varier`), huit sortes de zombies (`ZOMBIES` : errants, grimpeurs, traqueurs, gonflés, hurleurs, porteurs, kamikazes, colosses), de gros barils en dépôts loin de la route et une jauge que seuls les zombies entament, cinq passerelles qui coupent les virages (`PASSERELLES`), quinze caissons cachés qui donnent sept pouvoirs (`POUVOIRS`, `ouvrir`).

**Progression, à sa demande :** deux modes, « Contre la montre » et « Survie » (cinq vies, pas de chrono). Un circuit se gagne de trois façons, une seule suffit : tours, épaves ou zombies (`but` dans `CIRCUITS`) ; il ouvre le suivant. Un tour se valide au nombre d'arceaux passés (`arceaux`, 7 sur les 10 du circuit, `franchir`), dans n'importe quel ordre : un arceau raté ne bloque rien, mais tourner autour des mêmes ne compte pas. Le score devient des crédits, pour acheter des voitures au garage ou réparer en roulant. Les chocs, les zombies dangereux et les kamikazes usent la voiture ; à zéro elle explose et renaît ailleurs. Sauvegarde : `carnage-progres-2` (`progres` dans `regles.js`).

**Difficulté progressive, à sa demande :** un palier de 0 à 9 = le circuit + 2 × le niveau (`NIVEAUX` : Facile, Normal, Difficile, Enfer). `des` dit à quel palier arrive chaque rival et chaque zombie ; `DURETE` multiplie les réglages (agressivité, allure, solidité, dégâts). Au tout début : seulement les hordes et des adversaires faciles, sans chef. Gagner un circuit ouvre le suivant au même niveau et le même circuit au niveau au-dessus (`debloquer`, `progres.ouverts`) ; les crédits montent avec le niveau.

**Zombies dangereux, à sa demande :** les grimpeurs (`enrage` dans le code) chassent en meute de quatre ou cinq, à quatre pattes, sautent sur la voiture (`bondir`) et la martèlent des deux bras (`mordre`) ; dérapage ou saut les éjecte. Le traqueur, gros et rapide, repère une voiture à portée, la poursuit et cogne (`traquer`, `cogner`) ; on le sème ou on l'abat à pleine vitesse.

**Mode bêta :** curseur `beta` de `reglages.js`, à 0 : tout se débloque en jouant. À 1, voitures, circuits, atelier et réparations sont ouverts et gratuits, dans une sauvegarde à part (`carnage-progres-beta`, `lireProgres`). La progression est repartie de zéro à sa demande ; celle d'avant dort dans `carnage-progres`.

**Routes secondaires, à sa demande :** des pistes de terre (`CHEMINS_…` dans `monde.js`, `baliser`) traversent le milieu du circuit ou en font le tour par l'extérieur : fanions et arceau turquoise (il compte pour le tour), caisses, zombies, sablier, parfois un tremplin. Les adversaires hargneux t'y suivent (`pister`, réglage `suiveurs`), le kamikaze arrive par l'autre bout. Une piste court aussi sous chaque passerelle, pour qui en tombe. Les passerelles ont des bords relevés (`LARGEUR`, `REBORD`, `PENCHE` dans `regles.js`).

**Atelier :** par voiture, trois niveaux de moteur, de pare-chocs et de blindage (`ATELIER` dans `monde.js` : prix et effets) ; chaque niveau se voit sur la voiture (`attirail`).

**Pouvoir propre à chaque voiture, à sa demande :** `special` dans `VEHICULES`, décrit dans `SPECIAUX`, joué par `OEUVRES` (`regles.js`) : Rage, Puce sauteuse, Onde de choc, Court-circuit, Mâchoires, Traînée de feu, Cortège, puis Tourbillon, Dard, Coup de vent, Couperet, Piétinement, Moisson et Boulet. Les pièces qui bougent sont dans `MOBILES` (`carrosseries.js`), animées par `actionner` (`dessin.js`). Il s'achète à l'atelier (`prixSpecial`) une fois les trois pièces au maximum, et se charge au score de la partie (`scoreSpecial`, 15 000 points : il doit rester exceptionnel) ; ce qu'il rapporte ne le recharge pas. Les chefs se servent du leur contre le joueur (`pouvoirChef`).

**Image, à sa demande (« rendu cinématographique ») :** fait sans toucher aux règles. `ambiances.js` décrit chaque ambiance (soleil, ciel, brume, étalonnage) sans connaître les circuits ; un circuit en nomme une (`ambiance` dans `CIRCUITS`). `image.js` les applique et compose l'image (occlusion, flou de vitesse, rayons, miroir), avec quatre qualités (`QUALITES` : basse, légère, moyenne par défaut, haute) et un curseur par effet (groupe « Image »). `matieres.js` ajoute aux matériaux bruit, relief, rugosité, eau, neige, lumière qui traverse et phares ; un circuit nomme son `revetement` (asphalte, beton, terre, glace) et son `eau`. `particules.js` dessine en deux appels tout ce que les règles jettent, et choisit l'aspect selon le sol et la couleur. Si le téléphone peine, la boucle baisse d'abord la finesse, puis la qualité.

**Chefs :** un par circuit (Broyeuse, Brasier, Corbillard, Massue : les lignes de `VEHICULES` avec `trophee`, `chef` donnant sa masse, sa solidité et son allure d'adversaire). Il fonce sur le joueur, sa vie s'affiche sous les buts, il ne revient pas une fois détruit, et sa voiture, qui n'est pas à vendre, est alors gagnée.

**La Cité, à sa demande :** quatrième circuit, urbain. `rues` trace des rues droites à partir de coins, `loger` (`regles.js`) aligne tours, immeubles, boutiques, lampadaires et voitures garées le long des rues et des ruelles, avec des passages entre les façades ; les caissons et les dépôts sont dans les cours. Un circuit ajouté s'ouvre à qui avait déjà gagné le précédent (`lireProgres`).

**Musique, à sa demande :** composée et fabriquée par `musique.js` (cordes et batterie calculées, aucun fichier). `pression` (`sons.js`) mesure le danger : rival qui attaque, traqueur, chef proche, fin du chrono, vitesse ; les instruments entrent un à un. Calme au garage. Curseur `sonMusique`, bouton dans le menu.

**Modèles 3D :** tous originaux et calculés par le code, aucun fichier 3D à charger. `formes.js` (calcul pur) façonne tubes, boules, nappes et pavés adoucis ; `modeles.js` en fait les zombies, le décor et les objets, `carrosseries.js` les voitures et leurs pièces d'atelier. Deux finesses par modèle : détaillé de près, simple au loin et pour les adversaires. Dans `monde.js`, `modele` (véhicules) et `plante` (circuits) disent lequel montrer ; les chocs utilisent toujours les blocs.

**Affichage :** tout ce qui s'écrit longe les bords, les pédales sont des contours transparents ; rien au milieu.

## Technique
- JavaScript, sans Blood et sans étape de construction. Three.js pour l'image, cannon-es (`RaycastVehicle`) pour la physique, chargés depuis cdn.jsdelivr.net en versions fixées.
- Tout dans `carnage/` : `reglages.js` (toutes les valeurs à régler, rien d'autre), `monde.js` (circuits, types d'objets, objets posés, véhicules à choisir, adversaires : des données, rien d'autre), `formes.js`, `modeles.js` et `carrosseries.js` (formes 3D, calcul pur), `index.html`, et le code :
  - `regles.js` : toutes les règles (circuit, physique, conduite, adversaires, zombies, dégâts, score, garage). Ni scène, ni page, ni son : il tourne aussi sous Node. De three, seulement le calcul (vecteurs, rotations, courbes, teintes).
  - `dessin.js` (scène, modèles, éclats, caméra), `sons.js`, `musique.js`, `interface.js` (compteurs, garage, commandes, curseurs, éditeur) : ils lisent les règles et n'en contiennent aucune.
  - `jeu.js` : la boucle. À chaque image : `pas` (règles), `dessiner`, `sonContinu`, `afficher`.
  - Les règles n'appellent jamais l'écran : elles annoncent (`note`, `jeter`, `bosseler`, `annoncer`…) et chaque fichier s'y branche avec `brancher({ … })`. Sans branchement, l'annonce se perd sans erreur.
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
- **Modèles 3D libres (CC0)** à la place des cubes, demandés par le joueur : en place, source et licence plus haut.
