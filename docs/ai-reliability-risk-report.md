# Rapport fiabilité, biais et cas limites — 26 juillet

## Résultat

Le périmètre testé couvre la collecte, la préparation du dataset, le profil calculable
et les recommandations. Les scénarios critiques disposent d'un comportement de repli
ou d'un rejet traçable.

## Matrice des risques

| Risque | Impact | Protection | Risque résiduel |
| --- | --- | --- | --- |
| Une source HTTP est indisponible | Données partielles | Panne isolée ; les autres sources continuent | Baisse temporaire du volume |
| Le format d'une source change | Adaptateur inutilisable | Validation stricte et erreur par source | Adaptateur à mettre à jour |
| Deux sources publient la même offre | Doublons | URL canonique, clé normalisée et similarité | Faux positifs possibles sur titres génériques |
| Description HTML ou bruitée | Dataset de mauvaise qualité | Nettoyage HTML, scripts, URLs, emails et CTA | Certains textes marketing restent possibles |
| Description vide ou trop courte | Signal IA faible | Rejet avec motif | Réduction du volume du dataset |
| Langue non reconnue | Classement moins fiable | Rejet `LANGUAGE_UNDETERMINED` | Détection limitée au français et à l'anglais |
| Profil vide ou partiel | Peu de recommandations | Offres récentes en repli | Personnalisation faible |
| Moteur IA en panne | Endpoint indisponible | Repli automatique | Résultats non personnalisés |
| Moteur IA trop lent | Latence utilisateur | Timeout configurable | Appel externe peut continuer côté fournisseur |
| Salaire ou télétravail absent | Score incomplet | Critère ignoré sans exception | Comparaison moins précise |

## Attributs sensibles

Le profil et le dataset n'exposent pas :

- âge ;
- genre ;
- origine ou ethnicité ;
- religion ;
- handicap ;
- situation familiale.

Ces champs ne font partie ni du contrat `RecommendationProfile`, ni des métadonnées
du dataset, ni des contributions du score. Un test vérifie que leur présence dans un
objet d'entrée supplémentaire ne modifie pas le profil. Un autre vérifie que leur
simple mention dans une description ne change pas le score.

## Limites de la détection de langue

La détection est déterministe et sans service externe. Elle utilise des mots fréquents
français et anglais ainsi que les caractères accentués. Cela garantit un coût et une
latence faibles, mais les descriptions très courtes, très techniques ou multilingues
peuvent être rejetées.

Avant d'ajouter une nouvelle langue :

1. créer un lot de référence ;
2. mesurer les faux positifs et faux négatifs ;
3. ajouter la langue au rapport du dataset ;
4. tester les descriptions mixtes.

## Tests joints

- panne HTTP et changement de format d'une source ;
- poursuite d'import de la source saine ;
- doublons exacts et approchés ;
- français, anglais et langue inconnue ;
- description vide et trop courte ;
- profils vides et partiels ;
- données d'offre manquantes ;
- timeout et exception du moteur ;
- exclusion des attributs sensibles.

## Décision MVP

Le moteur local explicable reste la stratégie principale et la solution de repli.
L'intégration d'un fournisseur externe est possible derrière l'interface existante,
mais ne doit pas être activée sans métriques de qualité, budget et revue des données
transmises.
