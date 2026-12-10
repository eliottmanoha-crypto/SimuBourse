# Project memory

## Product intent & audience

- Simulateur boursier pédagogique (React/Vite) : suivi de valeurs, historique de cours par valeur, tableau de marché, panneau de performance.
- Contenu déterministe généré à partir d'une graine (mèches reproductibles) ; persistance via localStorage, aucune base de données classique.
- Trois modes de séance, choisis à l'ouverture d'une « Nouvelle séance » :
  - **Libre** : capital infini — aucun refus d'achat pour manque de cash, le solde ne diminue plus ; P&L latent/réalisé seul indicateur pertinent.
  - **Standard** : preset de base inchangé (100 000 €, graine 2026, 10 pb).
  - **Salle partagée** : les participants connectés pilotent le marché — chacun saisit un nom + code de salle (ex. SALLE01), vote par valeur de −200 à +200 pb ; les votes sont stockés dans Supabase (table créée via migration), totaux rafraîchis automatiquement sur tous les navigateurs de la salle ; bouton « Séance suivante (salle) » applique la somme des votes aux cours au lieu du tirage aléatoire. Badge d'en-tête rappelant le mode actif.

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
- Mode « salle » : client Supabase + module dédié (moteur de mode + panneau) ; choix assumé du vote non authentifié — suffisant pour un contexte classe, verrouillable plus tard.
- Le mode est un nouveau champ de la session sauvegardée ; les anciennes sessions locales repartent sur une séance standard sans perte (tout se recrée d'un clic).

## Open questions & assumptions

- Éventail d'indicateurs techniques (moyennes mobiles, volumes) non demandé pour l'instant.
- Authentification/anti-double-vote en mode salle : non demandé, à verrouiller si besoin.
- La session sauvegardée d'une ancienne version peut être ignorée (nouveau champ « mode ») — vérifier le ressenti utilisateur.