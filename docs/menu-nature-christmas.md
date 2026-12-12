# Menu, nature et mission de Noël

## Changements

- Barre des amis permanente **à gauche** sur ordinateur, tiroir à gauche sur mobile ; bouton Boutique conservé. Les dialogues restent cliquables au-dessus de la barre.
- Images des modes en `cover`, sans bandes latérales. Traductions françaises, anglaises et espagnoles des commandes ; légendes multijoueur et collection complète traduites même lorsque l’illustration contient un texte intégré.
- Création de monde : validation du démarrage à la résolution du verrouillage souris, avant son événement tardif. La protection contre les démarrages annulés reste en place.
- Chênes naturels et jeunes chênes : trois étages de feuilles denses, troncs à écorce. Les formes des sapins, arbres d’automne et de jungle sont conservées. Le bois brut des constructions reçoit également sa texture d’écorce.
- Eau bleue avec rides animées par le matériau ; aucun déplacement des sommets, ajout de volume ou modification du système d’inondation. Les faces contre le terrain et les faces entre eaux de types différents sont masquées.
- Ruines naturelles : brèches continues, toitures partielles, sommets endommagés, lianes accrochées à des murs existants, débris ; les modèles de construction complets restent disponibles.
- Béton : échantillonnage de l’atlas avec marge d’un demi-texel pour éliminer les couleurs des textures voisines aux raccords. Béton beige inclus dans les surfaces unies.
- Ciel : dégradé atmosphérique, nuages mobiles, soleil et halo, aube/crépuscule, lune texturée, étoiles et couverture nuageuse lors des précipitations. Un seul dessin de ciel et une texture de nuages partagée de 128 × 128 ; pas de rendu volumétrique ni post-traitement ajouté.
- Noël : départ dans la cabane, passage ouvert dans la muraille et chemin à marches d’un bloc. Continuer démarre la mission sans téléportation. Dix cadeaux dans la première case, livraisons avec E, chrono de cinq minutes démarrant après le dialogue, récompense unique pour dix livraisons, nouvelle tournée après réussite/échec. La souris reste libre pendant le dialogue et à la fin du temps. Sapin vert, neige aux teintes plus douces.

## Vérifications

- `bun run typecheck`
- `bun test tests/performance.test.ts tests/nature-visuals.test.ts tests/christmas-mission.test.ts`
- `bun scripts/build.ts .tmp/menu-fix-build`
- `bun scripts/check-menu-nature.mjs .tmp/menu-fix-build`, avec Chromium isolé lancé avec `--mute-audio --remote-debugging-port=9222`.
- Test navigateur : clics réels, création de monde, fenêtres superposées, mise en page mobile, traductions FR/EN/ES, acquisition tardive de souris pendant le dialogue, position inchangée après Continuer, cadeaux initiaux, expiration/reprise, shaders du ciel et de l’eau, rendu des ruines et uniformité du béton.
- Comparaison des blocs générés avant/après dans des échantillons de forêt de sapins, jungle et automne : aucune modification des formes.
- Compilation à blanc du serveur multijoueur avec `bunx wrangler deploy --dry-run --outdir .tmp/worker-release` ; son redéploiement est nécessaire pour accepter le nouveau bloc de tronc de chêne.

Les captures et mesures de travail sont dans `.tmp/` et ne sont pas publiées avec le jeu.

## Mesure sur le laptop

Chromium isolé et muet, GPU Intel RPL-U, 1280 × 800, scénario nature du script `benchmark-performance.mjs`, trois captures de 10 secondes : 60,2 FPS à l’arrêt, 57,8 FPS en déplacement continu et 60,2 FPS en rotation. Deux images de plus de 50 ms pendant le chargement en déplacement ; aucune dans les deux autres captures. Résolution dynamique de 0,625 à 0,75. Ces mesures locales ne garantissent pas le même débit dans toutes les parties. Résultats : `.tmp/performance/nature-sky-final.json`.
