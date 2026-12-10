# Project memory

## Product intent & audience

- Simulateur boursier pédagogique (React/Vite) : suivi de valeurs, historique de cours par valeur, tableau de marché, panneau de performance.
- Contenu déterministe généré à partir d'une graine (mèches reproductibles) ; persistance via localStorage, aucune base de données.

## Brand personality & voice

- Ton sérieux, professionnel, orienté finance ; interface sobre type plateforme de trading.

## Visual design & UX direction

- Thème sombre : fond noir bleu nuit, cartes bleu foncé, accents bleu acier, titre en dégradé bleu clair.
- Codes couleur marché : vert = hausse (clôture > ouverture), rouge = baisse ; bon contraste sur fond sombre.
- Graphique en chandeliers japonais (carte sous le tableau) : sélection de la valeur via menu déroulant ou clic sur une ligne du tableau ; survol d'une bougie → détail O·H·B·C ; ligne pointillée = dernier cours.
- Éviter les couleurs claires codées en dur : tous les composants (boutons, tableaux, formulaires, graphique de performance) doivent suivre le thème sombre.
- Attention : certains fichiers utilisent des fins de ligne Windows — préférer des scripts d'édition pour les modifications ciblées.

## Decisions, constraints & rationale

- Chandeliers construits de façon déterministe depuis la graine pour garantir la reproductibilité de l'affichage.
- Vérification par compilation + 16 tests après chaque refonte visuelle majeure.

## Open questions & assumptions

- Éventail d'indicateurs techniques (moyennes mobiles, volumes) non demandé pour l'instant.
- On suppose que le localStorage reste suffisant ; aucune exigence backend exprimée.