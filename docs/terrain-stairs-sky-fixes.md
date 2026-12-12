# Terrain, escaliers, textures et ciel — 12 décembre 2026

Les excavations des ruines entraient dans une montagne dont seules les surfaces naturelles avaient été générées. Le générateur calcule désormais la hauteur après excavation, avec une colonne de marge autour du chunk, pour construire les quatre falaises exposées. Le sol sous la cour reste mineable : la limite de chargement intérieur est placée au-dessus des fondations, et non sept blocs sous la forteresse. Les explosions terminent toutes leurs suppressions avant de reconstruire les parois du cratère. Le chargement intérieur reste local pour conserver les performances.

Le colimaçon du donjon dispose d'un passage plus large, de marches orientées dans le sens de la montée et d'une sortie sur le toit. Les deux escaliers des remparts sont larges de deux blocs ; leurs passages sont dégagés après la décoration. Les marches et paliers restent présents dans les ruines. Les orientations des escaliers partagés, du palais et du bateau pirate sont corrigées, ainsi que la détection de descente. Le passage des paramètres d'orientation du palais au menu de construction est réparé : une chaîne de direction était étalée comme un objet au lieu de devenir `facing`.

Les coordonnées UV des faces fusionnées suivent maintenant le haut du monde : l'herbe ne se retrouve plus sous la terre, et les longues parois ne dérivent plus vers une autre case de l'atlas. La neige utilise le son de destruction de la terre ; le sable le faisait déjà. Les images des deux modes de ville sont recadrées dans le bouton et reçoivent des titres localisés, sans marges grises ni deuxième étiquette Solo.

Le sommeil avance toujours l'heure, y compris après minuit, et publie immédiatement une horloge cohérente avec le ciel. Le ciel ignore la translation de la caméra dans son shader : son ancienne sphère de rayon 1 suivait la position avec un décalage d'une image. Le soleil est adouci, la lune comporte du relief, les étoiles sont lissées et le bleu du jour est renforcé. Le ciel reste un seul dessin avec la même petite texture partagée.

## Vérification

- `bun run typecheck` et construction isolée.
- 17 tests : `terrain-integrity`, `sleep-clock`, `performance`, `nature-visuals`, `christmas-mission`.
- Falaises sur les quatre côtés des trois types de ruine, aux frontières de chunks ; vraie boule de feu, cratères successifs, collisions du sol, sauvegarde/rechargement et poursuite du minage.
- Montée et descente avec les collisions du joueur : colimaçon/remparts, cinq étages parisiens, neuf étages de tour, villa et cinq ailes du palais, y compris les ruines.
- Navigateur Chromium isolé avec `--mute-audio` : quatre faces d'herbe échantillonnées sur le GPU (vert en haut, terre en bas), cratère avec fond solide et aucune exception ; le rendu du ciel avant/après une translation de 1 342 unités est identique pixel par pixel.
- Mesure locale 1 280 × 800, Intel RPL-U : 60,18 FPS immobile, 59,27 en déplacement, 60,05 en rotation ; respectivement 0, 1, 0 image de plus de 50 ms sur trois séquences de dix secondes. Résolution adaptative 0,625–0,75. Ce scénario n'est pas une garantie pour tous les mondes.

Script de contrôle visuel : `scripts/check-terrain-rendering.mjs`. Mesure locale : `.tmp/performance/terrain-sky-final.json`.
