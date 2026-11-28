# Validation de la collecte réelle WeLoveDevs

Date d'exécution : 30 juillet 2026.

## Périmètre

La collecte a été exécutée avec une clé WeLoveDevs personnelle conservée
uniquement dans `.env.docker`. La clé, sa valeur et les mots de passe locaux ne
figurent ni dans ce rapport ni dans Git.

Commande reproductible :

```bash
docker compose --env-file .env.docker run --rm migrate \
  npm run collect:sources -- --once
```

## Résultat du pipeline

| Source | Statut | Pages | Collectées | Créées | Mises à jour | Ignorées | Rejetées |
|---|---:|---:|---:|---:|---:|---:|---:|
| WeLoveDevs | succès | 6 | 533 | 378 | 96 | 59 | 0 |
| Remotive | succès | 1 | 35 | 30 | 0 | 5 | 0 |
| Arbeitnow | échec isolé, HTTP 429 | — | — | — | — | — | — |
| Total | 2 sources réussies sur 3 | 7 | 568 | 408 | 96 | 64 | 0 |

Durée totale : 8 465 ms. Le taux de rejet est de 0 %.

L'évaluation automatique du MVP retourne `pass` :

- au moins deux sources sont configurées ;
- la panne Arbeitnow ne bloque pas WeLoveDevs et Remotive ;
- le taux de rejet reste inférieur au seuil de 5 % ;
- des offres sont effectivement collectées.

## Vérification de la persistence

Après normalisation et déduplication, MySQL contient :

| Provenance | Offres persistées |
|---|---:|
| WeLoveDevs | 475 |
| Remotive | 30 |
| Sources de démonstration | 6 |
| Total actif | 511 |

La différence entre les 533 éléments collectés et les 475 offres WeLoveDevs
persistées vient des mises à jour, doublons/éléments ignorés et clés de
déduplication. Aucun rejet de validation n'a été observé.

## Vérification de l'API

Les contrôles suivants réussissent :

```text
GET /api/health
→ status=ok, database=up

GET /api/offers?source=WeLoveDevs&limit=2
→ HTTP 200, total=475, source=WeLoveDevs
```

La provenance, l'URL d'origine, la pagination et les données normalisées sont
présentes dans la réponse.

## Limites observées

- Arbeitnow a répondu `429 Too Many Requests`. Le comportement d'isolation est
  correct ; la source doit être retentée plus tard avec davantage de délai.
- L'âge moyen des éléments collectés est de 62,5 jours et 21,3 % dépassent le
  seuil de fraîcheur. Le rapport de métriques classe donc la fraîcheur comme
  critique malgré une collecte fonctionnelle.
- Certaines offres WeLoveDevs n'ont ni salaire ni description détaillée.
- Au moins un titre contenait une entité HTML (`&#39;`). Cette branche applique
  désormais le nettoyage existant aux titres, entreprises, lieux et compétences
  WeLoveDevs ; un test de régression couvre les entités numériques et nommées.

## Décision

L'intégration WeLoveDevs est validée en conditions réelles : authentification,
pagination, normalisation, persistence et exposition par l'API fonctionnent.
La clé ne doit jamais être copiée dans une Pull Request, une capture ou un log
partagé.
