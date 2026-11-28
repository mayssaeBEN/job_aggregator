# Enrichissement des offres — 24 juillet

## Objectif

L'enrichissement rend les salaires, les localisations et le télétravail cohérents avant
la déduplication, les filtres et les recommandations.

## Salaires

Tous les salaires connus sont convertis en équivalent annuel :

| Période source | Facteur MVP |
| --- | ---: |
| Année | 1 |
| Mois | 12 |
| Jour | 218 jours travaillés |
| Heure | 1 820 heures, soit 35 heures sur 52 semaines |

Après conversion, `salaryPeriod` vaut `YEAR`. Les bornes absentes restent à `null`.
Cette règle permet au filtre `salaryMin` et au moteur de recommandations de comparer
des montants exprimés dans la même unité.

## Localisations

Les espaces et séparateurs sont nettoyés, puis les alias fréquents sont regroupés :

- `IDF` et `Ile de France` deviennent `Île-de-France` ;
- `Paris, France` devient `Paris` ;
- `Worldwide`, `Anywhere` et `Remote` deviennent `Remote`.

Une localisation inconnue est conservée afin de ne pas perdre l'information source.
Le champ technique `normalizedLocation` est calculé après cet enrichissement.

## Télétravail

La valeur explicite de la source reste prioritaire. Une inférence est effectuée
uniquement quand la source fournit `UNSPECIFIED`.

Ordre des règles :

1. termes hybrides ou télétravail partiel → `HYBRID` ;
2. travail sur site ou sans télétravail → `ONSITE` ;
3. lieu distant ou termes « full remote » → `REMOTE` ;
4. absence de signal fiable → `UNSPECIFIED`.

Cette approche prudente évite de transformer une simple occurrence du mot « remote »
dans la description en certitude.

## Validation

Les tests couvrent :

- les quatre périodes salariales ;
- les valeurs salariales manquantes ;
- les alias de localisation ;
- les lieux inconnus ;
- l'inférence remote, hybride et sur site ;
- la priorité des valeurs explicites ;
- l'application de l'enrichissement avant les champs de filtre normalisés.

## Limites

- Les facteurs jour et heure sont des conventions MVP françaises.
- Les devises ne sont pas converties entre elles.
- La liste d'alias géographiques doit être enrichie avec les données réellement collectées.
- Une valeur ambiguë reste volontairement `UNSPECIFIED`.
