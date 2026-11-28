# Organisation et suivi du projet

## Répartition des responsabilités

| Pôle | Membres | Responsabilités principales |
| --- | --- | --- |
| Backend, sécurité et pilotage | Walid | API REST, authentification, rôles, MySQL, Docker, CI et coordination |
| Données, IA et filtrage | Raphaël et Mayssae | sources, collecte, normalisation, qualité, recherche, filtres et recommandations |
| Frontend | Mathias et Teddy | composants React, navigation, responsive, accessibilité et connexion aux API |

Les absences ont été compensées par une reprise ponctuelle des tâches, tout en
conservant des branches et des commits explicites pour permettre la relecture.

## Priorités suivies

1. rendre l'architecture et MySQL reproductibles avec Docker ;
2. livrer l'authentification, les rôles et les routes principales ;
3. intégrer les sources, la normalisation et la recherche ;
4. connecter le frontend aux API ;
5. ajouter favoris, profil, recommandations et administration ;
6. automatiser les tests, la recette et la CI ;
7. préparer les documents et la démonstration.

## Méthode Git

- `main` contient la version finale stable ;
- `dev` sert de branche d'intégration ;
- chaque travail est réalisé sur une branche dédiée ;
- une Pull Request vers `dev` permet de lire les commits et de vérifier la CI ;
- la version validée de `dev` est finalement fusionnée dans `main`.

Les intitulés de commits suivent une forme descriptive, par exemple
`feat(frontend)`, `fix(ingestion)`, `test(e2e)` ou `docs(data)`.

## What / Who / When

| What — résultat | Who — responsable | When — ordre de réalisation |
| --- | --- | --- |
| architecture API, base, sécurité | Walid | première phase |
| modèle normalisé et première collecte | Raphaël et Mayssae | après le schéma de base |
| pages publiques et authentification | Mathias et Teddy | après les contrats API |
| recherche, filtres et multi-source | Données/IA avec intégration backend | après les premières offres |
| dashboard et recommandations | Données/IA avec frontend | après le profil et la recherche |
| administration et recette complète | Backend avec intégration frontend | avant la stabilisation finale |
| CI, documentation et démonstration | équipe entière | phase de finalisation |

## Preuves visibles

- historique Git et Pull Requests du dépôt ;
- planning d'équipe Notion utilisé pendant le projet ;
- rapports dans `docs/` ;
- workflow `.github/workflows/ci.yml` ;
- scénario `docs/demo-script.md` ;
- recette `docs/final-acceptance-report.md`.

## État final

Le socle fonctionnel et automatisé est validé. La recette visuelle manuelle et
les captures de trois tailles restent des preuves à compléter sur la machine de
démonstration, car elles dépendent du rendu réel du navigateur.
