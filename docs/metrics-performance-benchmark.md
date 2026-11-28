# Metriques et benchmark performance

## Objectif du 27 juillet

Le livrable mesure les runs de collecte/import et la latence des recommandations.
Il doit permettre d'identifier un run anormal sans lire tous les logs bruts, puis de
comparer la recommandation avant/apres cache des offres candidates.

## Metriques de run collecte/import

Le script `npm run collect:sources -- --once` sort maintenant :

- `report` : volumes techniques du pipeline ;
- `evaluation` : validation MVP deja existante ;
- `metrics` : checks operationnels normal/warning/critical.

Les checks couvrent :

| Check | Mesure | Defaut |
| --- | --- | ---: |
| `source-health` | sources reussies/echouees | aucune source inattendue en echec |
| `volume` | offres collectees | `>= 1` |
| `rejection-rate` | rejets / offres traitees | `<= 5%` |
| `duration` | duree totale du run | `<= 30000 ms` |
| `offer-age` | age moyen des offres collectees | `<= 30 jours` |
| `stale-offers` | offres de plus de 30 jours | `<= 20%` |

Un run devient `warning` ou `critical` avec des recommandations ciblees :
source a inspecter, mapping a revoir, lenteur source/DB, ou donnees trop vieilles.

## Optimisation recommandations

Le service recommandations garde en cache, pendant 30 secondes par defaut, la liste
des offres candidates actives. Le cache ne contient pas de profil utilisateur ni de
resultat personnalise : le profil, le scoring et les raisons sont recalcules a chaque
requete.

La reponse `/api/recommendations` ajoute `meta.performance` :

- `durationMs`
- `targetLatencyMs`
- `status`
- `candidateCount`
- `recommendationCount`
- `candidateCacheHit`

## Benchmark avant/apres

Commande :

```bash
npm run benchmark:recommendations
```

Variables optionnelles :

```bash
BENCHMARK_OFFERS=1000 BENCHMARK_ITERATIONS=50 BENCHMARK_FETCH_DELAY_MS=3 npm run benchmark:recommendations
```

Le benchmark compare :

- `without_candidate_cache` : chaque requete recharge les offres candidates ;
- `with_candidate_cache` : les requetes suivantes reutilisent les candidates actives.

Objectif MVP : le scenario avec cache doit faire moins de fetchs candidats et atteindre
une duree moyenne inferieure au scenario sans cache sur plusieurs iterations.

## Resultat de verification locale

Commande executee :

```bash
npm run benchmark:recommendations
```

Resultat obtenu :

| Scenario | Iterations | Offres | Duree totale | Fetchs candidats | Duree moyenne |
| --- | ---: | ---: | ---: | ---: | ---: |
| `without_candidate_cache` | 30 | 500 | 452.1 ms | 30 | 15.1 ms |
| `with_candidate_cache` | 30 | 500 | 62.5 ms | 1 | 2.1 ms |

Le cache respecte donc l'objectif : moins de fetchs candidats et une latence moyenne
plus basse sur requetes repetees.

## Limites

- Le cache est memoire-processus : il ne se partage pas entre plusieurs instances.
- Le benchmark est synthetique ; il sert a proteger la regression relative, pas a
  predire exactement la latence production.
- Les tests MySQL restent necessaires avec `TEST_DATABASE_URL` pour mesurer la base
  reelle.
