# Recette finale utilisateur et administration

Date d'exécution : 30 juillet 2026

## Environnement

- Application complète lancée avec Docker Compose
- MySQL 8.4 accessible localement sur le port `3307`
- API accessible sur `http://127.0.0.1:3000`
- Frontend accessible sur `http://127.0.0.1:5173`
- Données de démonstration chargées par le service `seed`

## Parcours validés

Le script `scripts/final-acceptance.mjs` a terminé avec **13 contrôles réussis** :

1. santé de l'API et disponibilité de MySQL ;
2. routes publiques et navigation SPA du frontend ;
3. liste, pagination et détail des offres ;
4. inscription et authentification d'un utilisateur ;
5. recherche et combinaison de filtres ;
6. mise à jour et lecture du profil ;
7. ajout et lecture d'un favori ;
8. création, modification et lecture d'une candidature ;
9. calcul des recommandations ;
10. refus `403` des routes d'administration pour le rôle `USER` ;
11. consultation des utilisateurs et des offres avec le rôle `ADMIN` ;
12. modification puis restauration du statut d'une offre ;
13. nettoyage des données temporaires et révocation de la session.

Le favori et la candidature créés pendant la recette sont supprimés automatiquement. Le statut de l'offre utilisée est restauré même en cas d'échec. Le compte utilisateur de recette reste en base afin que l'administrateur puisse vérifier sa présence.

## Vérifications complémentaires

- Tests backend : **116 réussis**, 8 ignorés
- Fichiers de tests backend : **24 réussis**, 7 ignorés
- Build frontend TypeScript/Vite : réussi
- Build Docker des services API, frontend, migration et seed : réussi
- Services `mysql`, `api` et `frontend` : sains

## Rejouer la recette

Définir le mot de passe administrateur uniquement dans l'environnement local, puis exécuter :

```bash
ACCEPTANCE_ADMIN_PASSWORD="<mot-de-passe-local>" npm run test:acceptance
```

Variables facultatives :

- `ACCEPTANCE_API_URL` pour changer l'URL de l'API ;
- `ACCEPTANCE_FRONTEND_URL` pour changer l'URL du frontend ;
- `ACCEPTANCE_ADMIN_EMAIL` pour utiliser un autre compte administrateur.

Le script ne contient et n'affiche aucun secret.
