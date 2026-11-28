# Validation du périmètre données, recherche et IA

Date de vérification : 30 juillet 2026.

Ce document relie les livrables du planning aux implémentations et tests présents
dans le dépôt. Il complète les rapports détaillés sans remplacer les tests
automatisés.

## Résultat reproductible

Commande exécutée depuis la racine :

```bash
npm test --prefix server -- \
  tests/unit/source-adapters.test.ts \
  tests/unit/source-collector.test.ts \
  tests/unit/multi-source-pipeline.test.ts \
  tests/unit/ingestion.test.ts \
  tests/unit/data-quality.test.ts \
  tests/unit/search-ranking.test.ts \
  tests/unit/ai-dataset.test.ts \
  tests/unit/recommendation.test.ts \
  tests/integration/recommendations.test.ts
```

Résultat observé : **9 fichiers réussis, 42 tests réussis, 0 échec**.

La suite backend complète donne également **24 fichiers réussis et 116 tests
réussis**. Les tests MySQL sont ignorés hors infrastructure sans
`TEST_DATABASE_URL`, ce qui empêche de présenter une simulation mémoire comme
une validation d'infrastructure.

## Traçabilité des livrables

| Attendu | Implémentation | Preuve automatisée |
|---|---|---|
| Première source et format commun | `modules/ingestion/adapters/` | `source-adapters.test.ts` |
| Source obligatoire WeLoveDevs | `modules/ingestion/adapters/welovedevs.adapter.ts` | `source-adapters.test.ts` |
| Deuxième source et provenance | adaptateurs Remotive/Arbeitnow et pipeline multi-source | `source-adapters.test.ts`, `multi-source-pipeline.test.ts` |
| Pagination et limitation du débit | collecteur et adaptateur WeLoveDevs | `source-collector.test.ts`, `source-adapters.test.ts` |
| Normalisation et compétences | `normalization.ts`, `skill-extractor.ts` | `ingestion.test.ts`, `data-quality.test.ts` |
| Déduplication | clés URL/canoniques et similarité | `ingestion.test.ts`, `data-quality.test.ts` |
| Panne isolée par source | exécution parallèle avec rapport d'erreur par adaptateur | `multi-source-pipeline.test.ts` |
| Recherche, filtres et pertinence | module offres et `search-ranking.ts` | `search-ranking.test.ts`, `offers.test.ts` |
| Nettoyage du dataset IA et langue | `ai-dataset.ts` | `ai-dataset.test.ts` |
| Score explicable offre–profil | moteur local et profil calculable | `recommendation.test.ts`, `recommendations.test.ts` |
| Timeout et repli | `RecommendationService` | `recommendations.test.ts` |
| Exclusion des attributs sensibles | contrat du profil et moteur de score | `recommendation.test.ts`, rapport risques |

## Ce que les tests démontrent

- Une source indisponible ou au mauvais format ne bloque pas les sources saines.
- La provenance et l'URL originale restent attachées à chaque offre.
- Les données passent par un contrat normalisé avant leur persistence.
- Les doublons exacts et similaires sont identifiés.
- La recherche combine texte, filtres et classement explicable.
- Une description inexploitable est rejetée avec un motif traçable.
- Un profil vide, un moteur lent ou une exception IA déclenchent un repli.
- Le score retourne des raisons lisibles et n'utilise pas d'attribut sensible.

## Validation MySQL/staging avant livraison

Les tests réels de persistence sont dans :

- `server/tests/integration/ingestion.mysql.test.ts` ;
- `server/tests/integration/recommendations.mysql.test.ts`.

Docker fournit un service dédié qui applique les migrations, recharge le seed et
exécute les deux suites dans le même réseau que MySQL :

```bash
docker compose --env-file .env.docker --profile tools run --build --rm test-mysql
```

Résultat observé le 30 juillet 2026 : **2 fichiers réussis, 2 tests réussis,
0 échec**. Le test d'ingestion supprime ses propres données à la fin et le test
de recommandations lit les données de démonstration persistées.

La collecte réelle demande aussi `WELOVEDEVS_API_KEY`. La clé reste uniquement
dans `.env.docker` ou dans les secrets de l'environnement et ne doit jamais
apparaître dans le rapport ou dans Git.

## Documents associés

- [`multi-source-mvp-evaluation.md`](multi-source-mvp-evaluation.md) :
  architecture de collecte, critères MVP et limites.
- [`search-quality-benchmark.md`](search-quality-benchmark.md) :
  cas de recherche et qualité attendue.
- [`ai-reliability-risk-report.md`](ai-reliability-risk-report.md) :
  pannes, biais, langues, données manquantes et risques résiduels.
- [`metrics-performance-benchmark.md`](metrics-performance-benchmark.md) :
  métriques et objectif de latence.
