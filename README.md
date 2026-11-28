# Job Aggregator

Plateforme qui rassemble des offres d'emploi venant de plusieurs sources
(**WeLoveDevs**, **Remotive**, **Arbeitnow**) et aide chaque utilisateur à trouver
les offres qui lui correspondent : recherche, filtres, favoris, candidatures et
recommandations personnalisées.

Projet de groupe réalisé à la **Web@cadémie by Epitech** (module W-YEP-200), en
équipe de cinq.

## Démo en ligne

👉 **[job-aggregator-cf1z.onrender.com](https://job-aggregator-cf1z.onrender.com)**

Compte visiteur : `visiteur@example.com` / `Visiteur-Demo-2026!` (ou créez votre
propre compte).

Hébergement gratuit : le premier chargement peut prendre jusqu'à une minute, et
les données sont réinitialisées à chaque redémarrage (offres de démonstration et
vraies offres Arbeitnow importées au démarrage). Configuration :
[`render.yaml`](render.yaml) et [`Dockerfile.render`](Dockerfile.render).

## Fonctionnalités

- Collecte d'offres multi-sources, avec normalisation et dédoublonnage
- Recherche, filtres et classement des offres par pertinence
- Recommandations personnalisées, avec délai maximal et solution de repli
- Comptes utilisateurs (session par cookie JWT HTTP-only), profil, favoris et candidatures
- Tableau de bord des tendances du marché
- Espace d'administration
- API REST documentée avec OpenAPI

## Mon rôle

L'équipe était organisée en trois pôles :

| Pôle | Membres |
|---|---|
| Backend et architecture | Walid |
| Frontend | Mathias et Teddy |
| Données, recherche et IA | Raphaël et **Mayssae** |

Dans le pôle données, recherche et IA, je travaillais sur les sources d'offres,
la collecte, la normalisation, le dédoublonnage, la fraîcheur et la qualité des
données, ainsi que sur la recherche, les filtres et les recommandations.

## Stack technique

- **Frontend** : React 18, TypeScript, Vite, React Router
- **Backend** : Node.js, Express 5, Prisma, MySQL 8, Zod, argon2, jose (JWT)
- **Tests** : Vitest, Testing Library, Supertest
- **Outils** : Docker Compose, Nginx, GitHub Actions

## Lancer le projet avec Docker

Prérequis : Docker Desktop avec Docker Compose.

1. Copier le modèle de configuration locale :

   ```bash
   cp .env.docker.example .env.docker
   ```

2. Remplacer les valeurs `change_this...` dans `.env.docker` et renseigner votre
   clé personnelle WeLoveDevs dans `WELOVEDEVS_API_KEY`. Ce fichier est ignoré par
   Git : ne jamais envoyer cette clé sur GitHub.

3. Construire et démarrer le frontend, l'API et MySQL :

   ```bash
   docker compose --env-file .env.docker up --build -d
   ```

4. Vérifier l'API :

   ```bash
   curl http://localhost:3000/api/health
   ```

Le site est disponible sur `http://localhost:5173`, l'API sur
`http://localhost:3000` et MySQL sur `127.0.0.1:3307`. Le service `seed` charge
automatiquement des données de démonstration au premier démarrage. Le compte
administrateur de démonstration est décrit dans [`docs/admin-api.md`](docs/admin-api.md).

Commandes utiles :

```bash
# Journaux du site et de l'API
docker compose --env-file .env.docker logs -f frontend api

# Collecter les offres depuis les sources (après démarrage de MySQL)
cd server && npm run collect:sources -- --once

# Arrêter les conteneurs en conservant les données
docker compose --env-file .env.docker down
```

## Documentation

- [Étude produit et proposition de valeur](docs/product-study.md)
- [Décisions techniques : pourquoi, comment, compromis](docs/decision-record.md)
- [Contrat de l'API (OpenAPI)](docs/openapi.yaml)
- [Schéma de la base de données](docs/database-schema.md)
- [Intégration de la source WeLoveDevs](docs/welovedevs-integration.md)
- [Validation du pôle données, recherche et IA](docs/data-ai-validation.md)
- [Mesure de la qualité de la recherche](docs/search-quality-benchmark.md)
- [Organisation et suivi du projet](docs/project-management.md)
- [Recette finale](docs/final-acceptance-report.md)
- [Captures d'écran](docs/screenshots/README.md)
