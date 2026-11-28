# Pipeline multi-source et evaluation MVP

## Perimetre livre les 21 et 22 juillet

Le pipeline collecte deux sources publiques, convertit leurs donnees vers le contrat commun, puis reutilise la normalisation, l'extraction de competences, la deduplication et la persistence existantes.

| Source | Endpoint | Pagination | Provenance |
| --- | --- | --- | --- |
| WeLoveDevs | `https://epi-api.welovedevs.com/v1` | pages numerotees, 100 offres par page, 1 appel/seconde | source obligatoire, cle dans `X-API-Key`, provenance conservee |
| Remotive | `https://remotive.com/api/remote-jobs` | Reponse unique | nom de source et URL originale conserves |
| Arbeitnow | `https://www.arbeitnow.com/api/job-board-api` | curseur `links.next` | nom de source et URL originale conserves |

Remotive demande que les offres republiees pointent vers leur URL d'origine et mentionnent Remotive. L'adaptateur conserve ces deux informations.

## Fonctionnement

1. Chaque adaptateur valide la reponse externe avec Zod.
2. Les descriptions HTML sont nettoyees.
3. Les contrats et le teletravail sont convertis vers les enums communs.
4. Les sources sont collectees en parallele.
5. Une panne reste limitee a la source concernee.
6. Chaque lot valide passe dans le service d'ingestion existant.
7. Le rapport agrege expose les volumes, rejets, doublons, erreurs et durees.

## Recherche integree

La route `GET /api/offers` combine maintenant :

- plusieurs termes obligatoires dans le titre, la description, l'entreprise ou les competences ;
- lieu, contrat, salaire, teletravail, competences et source ;
- tri pondere avec raisons quand `sort=relevance` est utilise.

Exemple :

```text
/api/offers?search=typescript%20node&location=Paris&remote=true&sort=relevance
```

La reponse ajoute alors un objet `relevance` a chaque offre, sans retirer les champs existants.

## Automatisation

Execution ponctuelle :

```bash
cd server
npm run collect:sources -- --once
```

Execution planifiee toutes les six heures par defaut :

```bash
cd server
npm run collect:sources
```

L'intervalle peut etre configure avec `COLLECTION_INTERVAL_MS`. Une nouvelle execution est ignoree si la precedente n'est pas terminee.

## Evaluation automatique

Le MVP est valide si :

- au moins deux sources sont configurees ;
- une source saine continue quand une autre echoue ;
- le taux de rejet reste inferieur ou egal a 5 % ;
- au moins une offre est collectee.

Le rapport fournit des recommandations lorsqu'une source echoue, lorsque les rejets depassent le seuil ou lorsqu'aucune donnee n'est collectee.

## Couverture de regression

- mapping des deux formats externes ;
- conservation de la provenance ;
- pagination Arbeitnow ;
- isolation d'une reponse HTTP 503 ;
- recherche multi-terme avec filtres ;
- score et raisons de pertinence ;
- prevention des executions simultanees ;
- seuils d'evaluation du MVP.

## Limites connues

- Les salaires ne sont pas toujours structures par les sources et restent alors a `null`.
- Les vocabulaires de contrats externes peuvent necessiter de nouveaux synonymes.
- Le job planifie doit etre execute comme un processus dedie en production.
- Les tests MySQL et une collecte reelle doivent etre executes sur l'environnement de staging avant la release.
