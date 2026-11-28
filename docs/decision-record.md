# Registre des décisions — Why / How / Trade-off

Ce document résume les décisions importantes du MVP et rend les compromis
présentables pendant l'évaluation.

| Sujet | Why — pourquoi | How — comment | Trade-off — compromis | Alternative rejetée |
| --- | --- | --- | --- | --- |
| Produit | éviter de répéter la même recherche sur plusieurs sites | catalogue unique, filtres, favoris et profil | le MVP privilégie le parcours candidat plutôt qu'un grand nombre de fonctions sociales | reproduire un réseau professionnel complet |
| Dashboard | montrer un résultat visible du travail Data et IA | statistiques issues des offres et recommandations accompagnées de raisons | les statistiques sont calculées sur un échantillon récent pour garder une réponse rapide | afficher uniquement des nombres statiques |
| Architecture | séparer l'interface, l'API et la persistance | React, API REST Express, Prisma/MySQL et Docker Compose | plusieurs services demandent davantage de configuration locale mais facilitent les tests et le remplacement d'un composant | application monolithique sans séparation claire |
| Données | rendre comparables des offres de formats différents | adaptateurs par source, modèle normalisé, provenance et déduplication | certaines données absentes restent nulles plutôt que d'être inventées | afficher directement chaque réponse brute |
| Sources | respecter la source obligatoire tout en isolant les pannes | WeLoveDevs comme source principale, autres adaptateurs exécutés indépendamment | une source indisponible réduit le volume mais ne bloque pas toute la collecte | dépendre d'une seule source sans repli |
| Recherche | fournir un résultat reproductible et compréhensible | texte, filtres, tri, pagination et score déterministe | moins flexible qu'un moteur vectoriel lourd, mais plus simple à tester et exploiter | embeddings distants dépendant d'une API externe |
| IA | respecter la contrainte d'un traitement maîtrisé et explicable | score local offre-profil avec raisons et repli en cas d'échec | personnalisation plus simple qu'un grand modèle, mais sans coût externe et sans boîte noire | envoyer les profils à un modèle externe non contrôlé |
| Sécurité | protéger les comptes et les routes administrateur | mot de passe haché, cookie JWT HTTP-only, validation, rôles, limitation de débit et en-têtes de sécurité | l'authentification par cookie impose une configuration CORS précise | stocker le jeton dans le stockage local du navigateur |
| CI | détecter les régressions avant une fusion | jobs frontend, backend/MySQL et Docker sur runners self-hosted | le pipeline dépend de la disponibilité du runner de l'école | exécuter seulement les tests manuellement |
| Déploiement | garantir une démonstration reproductible sans imposer un hébergement bonus | lancement complet avec Docker Compose et variables locales | le MVP est démontré localement ; HTTPS et hébergement public restent une étape d'exploitation | ajouter un hébergeur non demandé au dernier moment |

## Preuves associées

- architecture et démarrage : `README.md`, `compose.yaml` ;
- contrat REST : `docs/openapi.yaml` ;
- données et IA : `docs/data-ai-validation.md` ;
- recherche : `docs/search-quality-benchmark.md` ;
- sécurité : `docs/security-audit.md` ;
- CI : `.github/workflows/ci.yml` ;
- validation finale : `docs/final-acceptance-report.md`.
