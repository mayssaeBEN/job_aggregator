# Étude produit et proposition de valeur

## Problème utilisateur

Les candidats consultent plusieurs plateformes pour trouver une offre adaptée.
Les formats, les intitulés et les critères diffèrent selon les sources, ce qui
rend la recherche longue et les comparaisons difficiles.

## Utilisateurs visés

- étudiants et jeunes diplômés cherchant un stage, une alternance ou un CDI ;
- développeurs souhaitant filtrer rapidement par lieu, contrat et télétravail ;
- administrateurs chargés de contrôler les utilisateurs et les offres publiées.

## Besoins principaux

1. retrouver plusieurs sources dans une seule interface ;
2. rechercher et combiner des filtres cohérents ;
3. conserver les offres intéressantes dans des favoris ;
4. renseigner un profil et comprendre pourquoi une offre est recommandée ;
5. connaître la provenance et l'état d'une offre.

## Concurrents et alternatives

| Solution | Point fort | Limite observée | Réponse du projet |
| --- | --- | --- | --- |
| LinkedIn Jobs | volume d'offres et réseau professionnel | expérience centrée sur son propre catalogue | agrégation de plusieurs sources avec provenance |
| Indeed | moteur de recherche très large | formats et qualité variables selon les annonces | normalisation avant affichage et filtrage |
| Welcome to the Jungle | présentation des entreprises | catalogue plus éditorial et moins généraliste | recherche technique simple et recommandations explicables |
| Recherche manuelle sur plusieurs sites | accès direct à chaque source | répétition des recherches et comparaison lente | une interface, des filtres communs et des favoris |

Cette comparaison est qualitative : elle sert à positionner le MVP et ne
constitue pas une mesure exhaustive du marché.

## Proposition de valeur

Job Aggregator rassemble des offres de plusieurs sources, les transforme dans
un format commun et aide le candidat à trouver rapidement les annonces adaptées
à son profil. La recommandation reste lisible : le score est accompagné de
raisons comme les compétences, le lieu, le contrat et le télétravail.

## Hypothèse et mesure du succès

**Hypothèse :** une recherche centralisée, filtrable et explicable réduit le
temps nécessaire pour identifier des offres pertinentes.

Le MVP est considéré utile si un utilisateur peut :

- trouver une offre avec une recherche et plusieurs filtres ;
- ouvrir son détail et identifier sa source ;
- l'ajouter aux favoris ;
- compléter son profil et obtenir des recommandations justifiées ;
- terminer ce parcours sans erreur bloquante.

Les preuves actuelles sont la recette automatisée de 13 contrôles, les tests du
frontend et du backend, le benchmark de recherche et le scénario de
démonstration. Une future mesure produit pourrait comparer le temps nécessaire
pour sélectionner trois offres avec et sans agrégateur.
