# Carnage : fiche du prototype

Course-destruction 3D pour téléphone, dans l'esprit de Carmageddon. Univers entièrement original : aucun nom, véhicule ni image repris.

## Ce qui fait le jeu
- **La course compte.** Elle donne une direction et une pression ; c'est elle qui rend le détour tentant.
- **Un monde assez ouvert.** On quitte la route pour explorer un peu, puis on y revient.
- **S'acharner.** Des voitures ratent, tombent, se retournent, et on va les achever.
- **Des zombies** à la place des piétons.
- **Un chrono large** : les tours, les sabliers, la Rallonge, chaque épave et les longs enchaînements le rechargent ; attaquer paie autant que rouler.

## Méthode : petit, moche, pas cher
Des cubes gris, une seule question par étape. On ne passe à la suivante que si le joueur répond oui, téléphone en main.

1. **Conduire est-il amusant, sans aucun but ?** Une voiture, un sol, une colline, un tremplin.
2. **Percuter, retourner et achever est-il jouissif ?** Une voiture à malmener.
3. **Zombies et chrono donnent-ils envie de continuer ?**
4. **Une boucle avec des détours donne-t-elle envie d'explorer ?**

Moche, mais pas mou : caméra, secousses et son des chocs existent en version simple dès l'étape 1.

Étapes 1, 2 et 3 : validées par le joueur. Étape 4 : construite, conduite et dérapage réglés avec lui. Ajoutés à sa demande, à juger : le choix entre quatorze véhicules (dix au garage, quatre à acheter après avoir détruit leur chef), une grille de départ de douze voitures au plus, trois de front et le joueur au beau milieu, à sa demande, jamais deux pareilles (`recruter`), lancée par un compte à rebours de 5 (`compte`), un style désert et ferraille (attirail en blocs, formes originales), des sols qui ralentissent hors de la route, sept caractères d'adversaires (`CARACTERES` dans `monde.js`, leur conduite dans `decider`), tous au volant des voitures du garage repeintes (`rival` dans `monde.js` : leur force vient de la fiche du joueur), un bouton Saut qui devient Figure en l'air (`voltiger`) et qui pousse la voiture à chaque figure différente d'un même vol (`varier`), huit sortes de zombies (`ZOMBIES` : errants, grimpeurs, traqueurs, gonflés, hurleurs, porteurs, kamikazes, colosses), de gros barils en dépôts loin de la route et une jauge que seuls les zombies entament, cinq passerelles qui coupent les virages (`PASSERELLES`), quinze caissons cachés qui donnent sept pouvoirs (`POUVOIRS`, `ouvrir`).

**Progression, à sa demande :** quatre modes, « Contre la montre », « Survie » (cinq vies, pas de chrono ; les sabliers y sont verts et réparent, trois donnent une vie), « Mission » et « Méga-boss ». Un circuit se gagne de trois façons, une seule suffit : tours, zombies (`but` dans `CIRCUITS`) ou plus un seul rival (`compterRivaux`) ; il ouvre sa mission, et la mission ouvre le circuit suivant. Un tour se valide au nombre de check-points passés (`arceaux` dans le code, 7 sur les 10 du circuit, `franchir`), dans n'importe quel ordre : un raté ne bloque rien, mais tourner autour des mêmes ne compte pas. Ils ne se voient pas dans le décor, à sa demande : juste un mot qui passe à l'écran. Le score devient des crédits, pour acheter des voitures au garage ou réparer en roulant. Les chocs, les zombies dangereux et les kamikazes usent la voiture ; à zéro elle explose et renaît ailleurs. Sauvegarde : `carnage-progres-2` (`progres` dans `regles.js`).

**Difficulté progressive, à sa demande :** un palier de 0 à 9 = le circuit + 2 × le niveau (`NIVEAUX` : Facile, Normal, Difficile, Enfer). `des` dit à quel palier arrive chaque rival et chaque zombie ; `DURETE` multiplie les réglages (agressivité, allure, solidité, dégâts). `NIVEAUX` porte aussi, à sa demande, ce qui durcit les courses en Difficile et en Enfer (temps de départ plus court, coureurs plus nombreux, plus rapides et vite relevés) et le nombre de tours en Survie. Au tout début : seulement les hordes et des adversaires faciles, sans chef. Gagner la course ouvre la mission et le même circuit au niveau au-dessus ; réussir la mission ouvre le circuit suivant (`debloquer`, `progres.courses`, `progres.ouverts`) ; les crédits montent avec le niveau.

**Épaves définitives, à sa demande :** un rival détruit ne revient plus ; quand il en reste moins de quatre, ils se rapprochent et attaquent davantage. Zombies, murs et autres voitures les affaiblissent, mais **seul le joueur les achève** (`achever`) : sous 15 % de vie, ils fument et se traînent.

**Tout le monde part de la grille, à sa demande :** personne n'arrive en cours de route, sauf un boss (les chefs de l'Arène, `renforcer`). Un rival semé n’est pas ramené d’un coup : il attend ou accélère, toujours dans le sens de la course (le joueur s’est plaint d’adversaires arrivant en face) ; une épave relancée repart loin derrière le joueur (`renaitre_loin`) ; coincé, il est remis à côté (`decoincer`).

**Une vraie course, à sa demande :** contre la montre, trois rivaux (`coureurs`) courent pour gagner. Le premier au bout de ses tours l'emporte, « … a fini avant toi » ; le détruire l'arrête. Un tour vaut pour eux ce qu'il vaut pour le joueur (7 check-points sur 10). Ils forcent quand ils sont derrière et lèvent un peu le pied loin devant (`allureCourse`). Pensé aussi pour un multijoueur possible : `parcours`, `place`, `meneur`.

**Se repérer, à sa demande :** minicarte transparente (`minicarte.js`) avec routes, pistes et adversaires, celui qui mène cerclé d'or ; voyant « Sens inverse » après une seconde à contresens (`contresens`).

**Missions, à sa demande :** une par circuit (`MISSIONS` dans `monde.js`) : rattraper le fuyard, faire sauter cinq dépôts, survivre deux minutes à la meute (ou la détruire), abattre le chef avant qu'il ne parte. Un seul objectif, un temps que rien ne rallonge (`animerMission`, `tempsMission`).

**Casse visible, à sa demande :** fumée claire, fumée noire, flammes ; la peinture noircit (`noircir`), une pièce s'arrache à 75, 50 et 25 % de vie (`perdre`, `arracher`). Un choc mortel assez fort coupe la voiture en deux (`coupure`, `couper`). En fin de partie, le plus beau crash repasse au ralenti (`film.js`, curseur `film`) ; un toucher le passe.

**Changer de circuit est immédiat, à sa demande :** un circuit bâti est gardé (`prets` dans `regles.js`, `decors` dans `dessin.js`), et les autres se préparent pendant que le joueur est au garage (`preparer` dans `jeu.js`).

**Zombies dangereux, à sa demande :** les grimpeurs (`enrage` dans le code) chassent en meute de quatre ou cinq, à quatre pattes, sautent sur la voiture (`bondir`) et la martèlent des deux bras (`mordre`) ; dérapage ou saut les éjecte. Le traqueur, gros et rapide, repère une voiture à portée, la poursuit et cogne (`traquer`, `cogner`) ; on le sème ou on l'abat à pleine vitesse.

**Mode bêta :** curseur `beta` de `reglages.js`, à 0 : tout se débloque en jouant. À 1, voitures, circuits, atelier et réparations sont ouverts et gratuits, dans une sauvegarde à part (`carnage-progres-beta`, `lireProgres`). La progression est repartie de zéro à sa demande ; celle d'avant dort dans `carnage-progres`.

**Aucune direction assistée, à sa demande :** la voiture vole là où on l'a lancée ; rien ne la ramène vers la route. On ne touche pas à la physique ni à la conduite sans lui demander d'abord. Une sortie de route après une rampe se règle par le décor : replacer la rampe, ou ajouter une piste là où l'on retombe. Une passerelle se pose là où un saut tout droit, même en turbo, retombe dessus, et où sa sortie rend la route dans l'axe ; elle ne couvre la route que sur quelques mètres. Elle est plus longue et plus risquée que la route : elle ne porte que du bon (sablier, caisson, zombies), jamais de baril ni de caisse. Les colosses restent au bord : jamais sur la chaussée (`ACCOTEMENT`). Les blocs durs sont rares, à cinq mètres au moins du bord (`RETRAIT`), jamais à l'extérieur d'un virage, et portent un jalon orange et blanc.

**Routes secondaires, à sa demande :** des pistes de terre (`CHEMINS_…` dans `monde.js`, `baliser`) traversent le milieu du circuit ou en font le tour par l'extérieur : fanions turquoise, un check-point qui compte pour le tour, caisses, zombies, sablier, parfois un tremplin. Les adversaires hargneux t'y suivent (`pister`, réglage `suiveurs`), le kamikaze arrive par l'autre bout. Une piste court aussi sous chaque passerelle, pour qui en tombe. Les passerelles ont des bords relevés (`LARGEUR`, `REBORD`, `PENCHE` dans `blood/circuits.blood`).

**Atelier :** par voiture, trois niveaux de moteur, de pare-chocs et de blindage (volontairement modeste, à sa demande : 22 % de dégâts en moins au maximum, pour que les autres voitures gardent leur intérêt) (`ATELIER` dans `monde.js` : prix et effets) ; chaque niveau se voit sur la voiture (`attirail`). À sa demande, toucher une pièce la montre d'abord montée, avec son effet, et un second bouton achète (`apercu` dans `interface.js`) ; toucher le pouvoir le joue pour de vrai sur des voitures d'essai, sans rien gagner (`essayer` dans `regles.js`). La couleur s'y choisit, voiture par voiture (`peintures`) : huit libres, cinq à gagner.

**Fin de partie, à sa demande :** un bilan (`bilan`) avec score, record, crédits, et ce qui vient de s'ouvrir, puis « Rejouer » ou « Menu principal ».

**Pouce gauche, à sa demande :** au sol, une simple barre gauche-droite ; en l'air elle devient un rond fléché qui dit la figure choisie (`placerPouce`).

**Pouvoir propre à chaque voiture, à sa demande :** `special` dans `VEHICULES`, décrit dans `SPECIAUX`, joué par `oeuvrer` (`blood/speciaux.blood`) : Rage, Puce sauteuse, Onde de choc, Court-circuit, Mâchoires, Traînée de feu, Cortège, puis Tourbillon, Dard, Coup de vent, Couperet, Piétinement, Moisson et Boulet. Les pièces qui bougent sont dans `MOBILES` (`carrosseries.js`), animées par `actionner` (`dessin.js`). Il s'achète à l'atelier (`prixSpecial`) une fois les trois pièces au maximum, et se charge tout seul (`recharge`, 90 s) et plus vite avec les points (`scoreSpecial`, 10 000) : au score seul, c'était trop long ; ce qu'il rapporte ne le recharge pas. Les chefs se servent du leur contre le joueur (`pouvoirChef`).

**Image, à sa demande (« rendu cinématographique ») :** fait sans toucher aux règles. `ambiances.js` décrit chaque ambiance (soleil, ciel, brume, étalonnage) sans connaître les circuits ; un circuit en nomme une (`ambiance` dans `CIRCUITS`). `image.js` les applique et compose l'image (occlusion, flou de vitesse, rayons, miroir), avec quatre qualités (`QUALITES` : basse, légère, moyenne par défaut, haute) et un curseur par effet (groupe « Image »). `matieres.js` ajoute aux matériaux bruit, relief, rugosité, eau, neige, lumière qui traverse et phares ; un circuit nomme son `revetement` (asphalte, beton, terre, glace) et son `eau`. `particules.js` dessine en deux appels tout ce que les règles jettent, et choisit l'aspect selon le sol et la couleur. Si le téléphone peine, la boucle baisse d'abord la finesse, puis la qualité.

**Chefs :** un par circuit (Broyeuse, Brasier, Corbillard, Massue : les lignes de `VEHICULES` avec `trophee`, `chef` donnant sa masse, sa solidité et son allure d'adversaire). Il fonce sur le joueur, sa vie s'affiche sous les buts, il ne revient pas une fois détruit, et sa voiture peut alors s'acheter, à sa demande (`abattus`, 9 000 à 14 000 crédits ; avant, elle était donnée) : celles déjà gagnées restent acquises.

**Invités, à sa demande :** sur Les Dunes, `invites: 2` ajoute sur la grille deux voitures d'un palier plus haut. Pas en mission.

**L'Enfer, à sa demande :** très très dur, une victoire sur dix au plus, mais toujours possible : aucun coup bien placé n'est sans effet. Ne pas l'adoucir parce qu'un essai échoue.

**Rivaux passés par l'atelier, à sa demande :** un cran de blindage par difficulté (`blinder`), visible sur la carrosserie ; chacun vaut `blindageRivaux` % de solidité en plus. Les chefs sont déjà au maximum. Le fuyard résiste encore plus (`fuyard` dans `NIVEAUX`), et en Difficile et en Enfer aucun pouvoir ne le détruit d'un seul coup (`coriace`).

**Rival attitré, à sa demande :** hors mission, le rival que tu as le plus abîmé et laissé filer revient (`designer`, `affuter` dans `carriere.js`) : repeint en noir, marqué des pièces perdues, plus solide et plus rapide à chaque fuite (force 1 à 5), avec un surnom et une prime. Il ne meurt que de ta main.

**Défis, à sa demande :** trois par circuit (`DEFIS` dans `monde.js`), des crédits chacun (`creditDefi`) ; les trois donnent une peinture (`PEINTURES`). Bouton « Défis » au garage.

**L'Arène, à sa demande :** cinquième circuit, ouvert par la mission de la Cité. Un seul mode, la finale : les quatre chefs, deux à la fois, chacun avec son pouvoir. Gagnée : feu d'artifice, bilan de carrière, peinture « Nuit royale ».

**Quatre méga-boss, à sa demande :** à l'échelle du monde réel, seuls face au joueur, ouverts avec le niveau Enfer puis l'un après l'autre (`megas`). Pas de circuit à eux : chacun a son lieu au milieu d'un circuit existant (`lieu` dans `CIRCUITS`, `lieux.blood`), blé dans les Dunes, carrière dans le Canyon, chantier dans la Cité, digue de sel dans la Saline. Le décor y est toujours planté et l'on y roule en course ; le boss et la clôture ne viennent que dans le quatrième mode, « Méga-boss » (`progres.mission` = 2). Règles dans `megaboss.blood`, formes dans `engins.js`, dessin dans `megaboss.js`. Le jeu ne dit jamais leur point faible : il se voit, et se tromper d'endroit coûte cher. À sa demande, la prime n'est entière que la première fois à chaque difficulté (`domptes`), puis un quart (`repriseBoss`). Une voiture coincée dans la tôle d'un boss qui roule est lâchée sur le côté au bout de quelques mètres (`relacher`).
- Difficulté, à sa demande : en Facile, chacun apprend son métier au joueur. Au-dessus, tous soufflent moins longtemps, visent mieux et jettent de quoi écarter ; à partir de Difficile ils remettent ça une fois (deux balayages, deux coups de godet, deux charges), et viennent avec un acolyte, deux en Enfer. Le Tombereau n'en a qu'un, en Enfer : il faut pouvoir prendre ses rampes.
- La Moissonneuse, champ de blé : l'avant broie tout ; après une charge, son moteur arrière rougeoie et s'ouvre. Le blé cache, et elle le fauche. Avec le niveau de difficulté, elle souffle moins longtemps, tourne mieux, crache des bottes sur qui la suit ; en Difficile elle enchaîne deux charges et un acolyte l'accompagne, deux en Enfer.
- L'Excavatrice, carrière : elle ne se déplace pas, elle balaie et lance des rochers (cercles rouges) ; les rampes mènent à ses trois contrepoids.
- Le Tractopelle, chantier : le godet est un bouclier ; quand il le lève pour frapper, ses vérins sont à découvert.
- Le Tombereau, saline, le dernier et le plus dur, à sa demande : un camion-benne de mine jaune, presque cubique. Il prend du champ, allume ses phares, puis charge de face. Une seule chose l'arrête : lui rentrer dedans pendant sa charge avec le pouvoir « Poids lourd », que donnent tous les caissons de son terrain, en l'air au bout de quatre rampes. Chaque choc dépense le pouvoir ; les caissons reviennent cinq secondes après. Qui le suit de trop près reçoit son chargement de pierres.

**L'intérieur de la carte, à sa demande** (`interieur.blood`, `convoi.js`, réglages « Intérieur de la carte ») : un camion blindé y fait sa ronde, trois nids de zombies gardés par un colosse rechargent le pouvoir de la voiture, un raccourci muré s'ouvre au baril jusqu'à la fin de la course, et une caisse larguée donne un pouvoir de caisson deux fois plus long. Le dernier à frapper le convoi, joueur ou rival, gagne au hasard l'Escorte, l'Aimant ou la Frappe ; le joueur y gagne aussi crédits et temps. Emplacements par circuit : `dedans(...)` dans `monde.js`. Ni convoi ni caisse pendant les missions, ni dans l'Arène.

**Bassins, à sa demande :** un par circuit (`bassins` dans `CIRCUITS`), creusé dans le relief (`creuser` dans `terrain.blood`), avec caissons, sablier, caisses, barils ou horde. L'eau freine chaque voiture selon sa fiche (`eau` dans `monde.js` ; réglage `eau`), sauf l'Anguille, deux fois plus rapide, dont les éclairs frappent tout ce qui trempe ; la Bourrasque n'y perd rien. Barre « Eau » au garage.

**Deux boosts à l'arrêt, à sa demande :** sur les chapeaux de roues, Dérapage tenu à l'arrêt fait patiner et pivoter la voiture, et charge jusqu'au palier 2 au plus, deux fois plus lent à atteindre (`sur_place` dans `conduite.blood`, réglage `pivot`). Au départ, le gaz pris juste après le « 3 » et tenu donne le palier 2, plus tard le palier 1, trop tôt rien (`elan_du_depart` dans `partie.blood`).

**Un avantage permanent par voiture, à sa demande :** `atouts.blood`, annoncé par le `mot` de chaque voiture ; il ne s'achète pas et ne dépend pas du pouvoir. Guillotine : pointe plus haute mais bornée, collée à la route, et au-dessus de 85 % de sa pointe les zombies ne l'arrêtent plus, un colosse est coupé en deux. Mastodonte : à l'aise hors piste, écrase les rivaux affaiblis. Massue : sa boule suit l'élan, sur le côté en dérapage, par-dessus la cabine et droit devant si elle pile au-dessus de 54 km/h ; la marche arrière est alors ralentie 2,5 s. Pas de bouton de frappe (avis partagé par le joueur) : les gestes de conduite suffisent. Équilibre vérifié par des courses automatiques avant et après.

**Rage de la Teigne, à sa demande :** tant qu'elle dure, 80 % des dégâts reçus sont absorbés (réglage `armureRage`). Ses coups font trois fois plus mal (`coupRage`). À sa demande aussi, le bond de la Puce retourne les voitures d'à côté et l'arc de l'Anguille frappe plus fort : c'étaient les pouvoirs les plus faibles.

**Obstacles lisibles, à sa demande :** murets à bandes rouges et blanches, conteneurs sans teinte claire, pour trancher sur le sel et le sable.

**Conseils de la première course :** `CONSEILS` dans `carriere.js` : départ, dérapage, saut, figure, pivot à l’arrêt, pouvoir ; chacun disparaît quand le geste est fait. **Vibrations** sur les gros chocs (Android seulement).

**La Cité, à sa demande :** quatrième circuit, urbain, en quadrillage de rues à l'américaine. `PLAN_CITE` dit ce qu'il y a dans chaque pâté de maisons (tours, pavillons et jardins, boutiques et parking, chantier, parc), `MAILLES` où passent les rues, `loger` (`blood/circuits.blood`) les bâtit. La course suit la ligne jaune ; toutes les autres rues se roulent aussi, et les poursuivants y tournent aux carrefours (`pister`). Un circuit ajouté s'ouvre à qui avait déjà gagné le précédent (`lireProgres`).

**Obstacles, à sa demande :** rochers, murets et conteneurs le long des routes (`obstacles` dans `CIRCUITS`, `semer`). Une voiture poussée contre eux, ou contre un mur, est écrasée : prime et dégâts en plus (`ecraser`, réglage `ecrasement`).

**Musique et bruitages, à sa demande :** des enregistrements libres de droits (CC0 et domaine public), choisis sur le net et préparés pour le jeu ; `sons/SOURCES.md` crédite chacun. Un morceau par circuit (`musique` dans `CIRCUITS`), étouffé au calme, qui s'ouvre avec le danger (`pression` dans `sons.js`) et s'efface sous une explosion. Moteur, pneus, chocs, explosions et zombies sont dans `sons/bruits.mp3`, découpés par `bruits.js`. Curseurs `sonMusique`, `sonMoteur`, `sonZombies`.

**Modèles 3D :** tous originaux et calculés par le code, aucun fichier 3D à charger. `formes.js` (calcul pur) façonne tubes, boules, nappes et pavés adoucis ; `modeles.js` en fait les zombies, le décor et les objets, `carrosseries.js` les voitures et leurs pièces d'atelier. Deux finesses par modèle : détaillé de près, simple au loin et pour les adversaires. Dans `monde.js`, `modele` (véhicules) et `plante` (circuits) disent lequel montrer ; les chocs utilisent toujours les blocs.

**Affichage :** tout ce qui s'écrit longe les bords, les pédales sont des contours transparents ; rien au milieu.

## Technique
- **Toutes les règles sont en Blood, à sa demande** (`carnage/blood/`) : circuits, physique, conduite, adversaires, zombies, colosses, objets, dégâts, pouvoirs, score, missions, défis, crédits, garage. Chaque fichier dit en tête ce qu'il contient. `etat.blood` décrit l'état du jeu, d'un seul tenant (`Jeu`) ; `echo.blood` la file de ce que les règles annoncent ; `exports.blood` ce que la page peut appeler. Restent en JavaScript, parce que le navigateur l'exige ou que ce ne sont pas des règles : l'image, le son, la page et ses mots, la sauvegarde sur le téléphone, les tables de `monde.js` et de `reglages.js`.
- **Comment la page et Blood se parlent :** `pont.js` ouvre `noyau.js` (les règles compilées), y copie les tables (le « livre ») et lit l'état sur place, sans copie. Ajouter un champ ou une table : `etat.blood`, puis `outils/rangs.js` (où chaque champ est rangé) et `pont.js`. Un seul hasard, de graine `graine` : même graine, mêmes gestes, même partie.
- Après tout changement en Blood : `outils/noyau-carnage.sh` (tests, contrôle, compilation), qui réécrit `carnage/noyau.js` ; ce fichier est gardé dans git, et la page marche sans rien construire.
- **Physique** : `blood/physique.blood` refait ce dont le jeu se sert dans cannon-es (boîtes, relief, contacts, sommeil, roues). `physique.js` ne garde que les vecteurs et les rotations du dessin. Défaut de cannon-es gardé exprès : en pente, une roue peut perdre le sol un court instant.
- Three.js pour l'image, chargé depuis cdn.jsdelivr.net en version fixée.
- Tout dans `carnage/` : `reglages.js` (toutes les valeurs à régler, rien d'autre), `monde.js` (circuits, types d'objets, objets posés, véhicules à choisir, adversaires : des données, rien d'autre), `formes.js`, `modeles.js` et `carrosseries.js` (formes 3D, calcul pur), `index.html`, et le code :
  - `regles.js` : aucune règle, le guichet de celles de Blood : il les appelle, met des mots sur ce qu'elles annoncent, garde la progression. Ni scène, ni page, ni son : il tourne aussi sous Node.
  - `dessin.js` (scène, modèles, éclats, caméra), `sons.js`, `minicarte.js`, `interface.js` (compteurs, garage, commandes, curseurs, éditeur) : ils lisent les règles et n'en contiennent aucune.
  - `film.js` (le ralenti final). `jeu.js` : la boucle. À chaque image : `pas` (règles) ou `passer` (le film), `dessiner`, `sonContinu`, `afficher`.
  - Les règles n'appellent jamais l'écran : elles annoncent (`note`, `jeter`, `bosseler`, `annoncer`…) et chaque fichier s'y branche avec `brancher({ … })`. Sans branchement, l'annonce se perd sans erreur.
- **Monde reçu de l'éditeur** (`ajouts`, `retraits`) : ajouter les `ajouts` à la liste d'objets du circuit concerné (`OBJETS_DUNES`, …) ; un retrait vise soit une ligne de cette liste, à supprimer, soit un objet semé par la graine, à exclure du remplissage.
- **Curseurs dans le jeu** pour chaque valeur de `reglages.js`, et un bouton qui copie les valeurs. Le joueur règle lui-même et colle le résultat.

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
