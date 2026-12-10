# SimuBourse

Simulation de marché pour un cours de finance. Un élève passe des ordres sur un univers fictif, suit son portefeuille et compare sa performance à un indice équipondéré. Les prix sont simulés : la même graine reproduit le même chemin, donc une classe peut comparer des décisions plutôt que la chance.

## Lancer

Prérequis : Node.js 22 ou plus récent.

```bash
npm install
npm test
npm run dev
```

Ouvrir l'adresse affichée par Vite, en général `http://localhost:5173`.

## Séance

| Entrée | Règle | Défaut |
| --- | --- | --- |
| Capital initial | 1 000 € à 100 000 000 €, au centime | 100 000 € |
| Graine | Entier de 1 à 1 000 000 000 | 2026 |
| Frais | 0 à 100 points de base (1 pb = 0,01 %) | 10 pb |

La séance tient dans le navigateur (`localStorage`). « Nouvelle séance » la remplace.

Les cours de départ sont identiques pour toutes les graines. La graine ne change que les séances suivantes.

## Moteur

Le code testable est dans `src/engine`. Il ne dépend pas de l'interface.

| Fonction | Entrée | Sortie |
| --- | --- | --- |
| `createSession` | capital, graine, frais | séance au jour 0, tout en cash |
| `previewOrder` | séance + ordre | erreurs, prix d'exécution estimé, frais, impact cash |
| `placeOrder` | séance + ordre | nouvelle séance et ordre exécuté, ouvert ou rejeté |
| `cancelOrder` | séance + identifiant | séance avec l'ordre ouvert annulé |
| `advanceDays` | séance + 1 à 252 jours | clôtures tirées par mouvement brownien géométrique |
| `markCloses` | séance + cours de clôture en centimes pour chaque symbole | même traitement des ordres, sans nouveau tirage |
| `performance` | séance | valeur, rendements, P&L, drawdown, lignes |

Les montants internes sont des entiers en centimes. Un ordre rejeté pour manque de cash ou de titres est conservé dans le carnet, avec le motif. Une saisie invalide (quantité, symbole, prix) lève `InputError` et ne modifie pas la séance.

Règles d'exécution :

- ordre au marché : exécuté tout de suite au dernier cours ;
- ordre limite déjà franchi : exécuté tout de suite, au meilleur des deux prix ;
- ordre limite en attente : examiné à la clôture suivante, du plus ancien au plus récent ;
- achat : cash suffisant, frais compris, sinon l'ordre reste ouvert si la limite n'était pas encore marchéable, ou est rejeté s'il l'était ;
- vente : pas de vente à découvert ni d'exécution partielle ;
- le coût d'achat inclut les frais ; une vente totale solde tout le coût résiduel.

Le prix suit un mouvement brownien géométrique quotidien (252 séances par an) :

`S(t) = S(t-1) × exp((μ − σ²/2) Δt + σ √Δt Z)`

`μ` et `σ` sont la dérive et la volatilité annuelles de chaque valeur, dans `src/engine/universe.ts`. Les émetteurs sont fictifs.

L'indice part de 100 et vaut la moyenne équipondérée des ratios cours / cours initial.

## Vérifier

```bash
npm test
npm run build
```
