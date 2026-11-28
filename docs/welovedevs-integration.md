# Intégration WeLoveDevs

## Why

WeLoveDevs est la source obligatoire du cahier des charges. Elle apporte des offres
tech réelles et rend les résultats plus proches du marché visé par les utilisateurs
du Job Aggregator.

Remotive et Arbeitnow restent des sources complémentaires. Leur intérêt est de
diversifier la couverture géographique et de démontrer qu'une panne de source
n'interrompt pas toute la collecte.

## How

L'adaptateur `welovedevs.adapter.ts` appelle `GET /v1` avec :

- la clé personnelle dans l'en-tête `X-API-Key` ;
- une pagination de 100 offres ;
- un délai de 1 000 ms entre deux pages ;
- aucune nouvelle tentative immédiate, afin de respecter la limite d'un appel par
  seconde et d'éviter un `429`.

La clé vient exclusivement de `WELOVEDEVS_API_KEY`. Elle n'est jamais placée dans
l'URL, les logs, le code ou Git.

Chaque offre est transformée dans le contrat commun avant stockage :

- entreprise, localisation et type de contrat ;
- salaire, devise et période lorsqu'ils sont disponibles ;
- politique de télétravail ;
- description nettoyée ;
- compétences et provenance WeLoveDevs.

La collecte manuelle demandée par le cahier des charges est disponible avec :

```bash
cd server
npm run collect:sources -- --once
```

Pour ne tester que la source obligatoire :

```bash
npm run collect:sources -- --once --source=welovedevs
```

Pour un smoke test limité à une page :

```bash
npm run collect:sources -- --once --source=welovedevs --max-pages=1
```

Le même script peut exécuter la collecte planifiée sans `--once`.

## Trade-off

- Une page de 100 éléments réduit le nombre d'appels, mais augmente la taille de
  chaque réponse.
- La désactivation des retries immédiats privilégie le respect du quota. Une panne
  WeLoveDevs est isolée et les autres sources continuent.
- Le mapping reste tolérant aux champs absents, mais une offre sans identifiant ou
  sans titre est rejetée pour préserver l'intégrité des données.

## Preuves

- Code : `server/src/modules/ingestion/adapters/welovedevs.adapter.ts`
- Orchestration : `server/src/scripts/collect-sources.ts`
- Tests : `server/tests/unit/source-adapters.test.ts`
- Tests des en-têtes : `server/tests/unit/source-collector.test.ts`
- Configuration Docker : `.env.docker.example` et `compose.yaml`

## Secret et attribution

La clé est personnelle et doit être révoquée immédiatement si elle est exposée.
Le nom de la source et l'URL originale sont conservés sur chaque offre. Toute
utilisation doit respecter les conditions WeLoveDevs et la limite annoncée d'un
appel par seconde et par clé.
