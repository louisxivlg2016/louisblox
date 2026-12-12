# Mesures et optimisations — 12 décembre 2026

Mesures locales sur le laptop : Intel Core i5-1334U, 32 Go de RAM, GPU Intel RPL-U via ANGLE/Mesa, Chromium 159, fenêtre 1280 × 800. Le navigateur de test est isolé et muet. Le rendu utilise le GPU matériel, pas SwiftShader.

Chaque parcours comprend 10 secondes à l'arrêt, 10 secondes de déplacement à environ 10 blocs/s, puis 10 secondes de rotation de caméra, après stabilisation du chargement. Les mondes et les trajets sont identiques avant/après (graines 274393 pour la nature, 842600 pour la ville). Un profil CPU est enregistré par séquence. Les animaux et l'ordonnancement du navigateur restent variables. Ce sont des observations locales, pas une garantie pour chaque monde ou serveur ; blox.io n'a pas été instrumenté.

## Résultats en jeu

| Séquence | Avant | Après |
| --- | ---: | ---: |
| Exploration nature, FPS moyens | 54,5 | 59,4 |
| Exploration nature, durée d'image au 95e percentile | 33,3 ms | 16,8 ms |
| Exploration ville, FPS moyens | 45,7 | 57,9 |
| Exploration ville, durée d'image au 95e percentile | 50,0 ms | 16,8 ms |
| Exploration ville, images dépassant 50 ms sur 10 s | 12 | 0 |
| Rotation en ville, FPS moyens | 59,1 | 60,2 |
| Programmes graphiques compilés, fin du parcours ville | 108 | 23 |
| Géométries GPU résidentes, fin du parcours ville | 1 051 | 382 |

La définition n'a pas été sacrifiée pour ces résultats : l'ancien réglage tombait à un facteur de résolution de 0,35 après le chargement et y restait. Le nouveau reste au moins à 0,5 et remonte progressivement à 0,75 si la cadence le permet. Dans le parcours ville, il était à 0,625 pendant l'exploration, puis 0,75 pendant la rotation. Une image à 0,625 contient environ 3,2 fois plus de pixels qu'à 0,35.

Les profils avant/après montrent notamment la disparition du coût permanent des recherches de végétation et des recalculs complets des bornes des personnages. À l'arrêt, la nature reste à environ 60 FPS avec davantage de marge CPU. En ville, le budget restant comprend surtout le parcours des quelque 3 200 objets de la scène et la construction des nouveaux chunks. La physique, les contrôles et les collisions ne sont pas ralentis artificiellement.

## Causes isolées et corrections

- **Cache de terrain saturé.** L'éviction redémarrait un itérateur `Map` à chaque ajout et parcourait de nombreuses entrées supprimées. Sur quatre lots successifs de 65 536 coordonnées, les temps étaient 30, 319, 1 743 et 1 766 ms ; avec une file circulaire bornée, 39, 41, 34 et 47 ms. Même somme de hauteurs : 4 949 764. La capacité mémoire et le relief restent identiques.
- **Personnages.** Chaque membre conservait les sommets inutilisés du corps entier. Les géométries sont compactées sans modifier les triangles, UV ou normales. La peau de la tête ne met à jour que les sommets affectés et utilise une sphère englobante conservative précalculée. Les épaules restent fixes.
- **Maillage des chunks.** Les recherches de faces voisines utilisent maintenant des indices numériques par plan, au lieu de reconstruire de longues chaînes. Sur quatre fixtures, construction de 4,62 → 2,24 ms, 2,53 → 1,30 ms, 2,72 → 1,48 ms et 1,00 → 0,60 ms. Comparaison exacte des faces, UV, couleurs et normales avec l'ancienne version.
- **Éclairage en ville.** Le nombre de lumières changeait à l'apparition de chaque chunk, provoquant des compilations synchrones. Un ensemble fixe de huit lumières ponctuelles suit maintenant les sources proches. Les luminaires éloignés conservent leur aspect lumineux ; leurs contributions d'éclairage dynamique peuvent être omises au-delà du budget. Les projecteurs directionnels des véhicules sont conservés.
- **Géométries et textures persistantes.** Les petits éléments cubiques partagent un seul cube au lieu d'allouer une géométrie non libérée pour chacun. Les matériaux personnels des avatars et l'ancien atlas saisonnier libèrent leurs ressources graphiques.
- **Recherches répétées.** Les recherches de végétation et de toit sont mémorisées et invalidées immédiatement quand le terrain change. La simulation d'eau parcourt son index dédié, pas tous les blocs du monde.
- **Sauvegardes.** Le rafraîchissement de l'index ne relit plus toutes les photos et tous les blocs des autres mondes. Avec 20 mondes synthétiques (2 000 modifications et photo de 150 Ko chacun), le calcul d'une sauvegarde passe de 8,98 à 0,49 ms et les données relues de 3,76 Mo à 0,18 Mo. Ce microbenchmark utilise un stockage mémoire : il mesure le traitement JSON, pas la latence disque. Les modifications sont regroupées sur 250 ms ; la sauvegarde périodique est unique, toutes les cinq secondes. Les sauvegardes immédiates à la sortie et la protection contre une révision plus récente sont conservées.
- **Version publiée.** React et JSX sont explicitement construits en mode production. Aucun `jsxDEV` ne subsiste dans les fichiers JavaScript livrés.

| Costume | Sommets avant → après | Calcul de tête avant → après |
| --- | ---: | ---: |
| Lapin | 21 992 → 2 910 | 1,23 → 0,12 ms |
| Œuf de Pâques | 37 112 → 4 786 | 1,80 → 0,18 ms |
| Roi | 171 336 → 21 438 | 8,63 → 0,52 ms |

Ces temps de tête sont des microbenchmarks de 120 changements de pose, distincts des FPS du jeu complet. Les modèles GLB, textures, reliefs, distances de terrain et règles de jeu n'ont pas été réduits.

## Vérifications et reproduction

```sh
bun test tests/performance.test.ts
bun run typecheck
bun scripts/build.ts .tmp/perf-build
```

Lancer un navigateur **dédié**, sans réutiliser son profil personnel :

```sh
chromium --headless=new --no-sandbox --disable-dev-shm-usage \
  --use-gl=angle --use-angle=gl --mute-audio \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/louisblox-performance-browser about:blank
```

Puis, séquentiellement :

```sh
bun scripts/benchmark-performance.mjs .tmp/perf-build nature nature
bun scripts/benchmark-performance.mjs .tmp/perf-build city city
```

Le script sert uniquement sur `127.0.0.1:5185`, crée puis ferme son onglet de test, initialise son stockage local et écrit métriques et profils CPU dans `.tmp/performance/`. Il journalise le GPU réellement utilisé. Ne pas comparer des résultats SwiftShader à des résultats GPU matériel. Pour conserver des noms de fonctions lisibles dans les profils, construire avec `minify: { whitespace: true, syntax: true, identifiers: false }` en gardant les deux réglages de production de `scripts/build.ts`.

Les vérifications couvrent aussi l'eau, les révisions du terrain, l'intégrité des épaules, la saturation des caches, les photos des sauvegardes et le refus d'écraser une révision plus récente. Les parcours navigateur vérifient les costumes, la conduite, la boutique et Noël → menu → créatif. Les résultats bruts et comparaisons géométriques détaillées sont conservés localement dans `.tmp/performance/`.

Le réseau d'une partie multijoueur chargée, les créations arbitrairement grandes et toutes les combinaisons d'effets ne sont pas exhaustivement reproduits par ces mesures. Les variations de température, de batterie et de charge des autres applications peuvent aussi changer les FPS. La mémoire JavaScript instantanée fluctue avec le ramasse-miettes ; elle ne suffit pas seule à conclure à une fuite.
