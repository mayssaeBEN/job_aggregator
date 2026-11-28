# Guide frontend

## Objectif

Le frontend React permet de rechercher des offres, consulter leur détail,
gérer ses favoris et ses préférences, afficher des recommandations et accéder
à une administration réservée au rôle `ADMIN`.

## Structure

```text
src/
├── api/client.ts              client HTTP commun
├── auth/SessionContext.tsx    session et utilisateur connecté
├── components/                navigation et composants partagés
├── pages/                     une page React par parcours
├── test/setup.ts              configuration des tests
├── App.tsx                    routes publiques et protégées
└── styles.css                 styles et responsive
```

## Routes principales

| Route | Accès | Rôle |
| --- | --- | --- |
| `/` | public | page d’accueil |
| `/offres` | public | recherche, filtres, tri et pagination |
| `/offres/:id` | public | détail d’une offre |
| `/connexion` | public | connexion |
| `/inscription` | public | création d’un compte |
| `/dashboard` | connecté | statistiques et recommandations |
| `/favoris` | connecté | offres sauvegardées |
| `/profil` | connecté | compétences et préférences |
| `/admin` | connecté | administration, rôle `ADMIN` obligatoire |

`ProtectedRoute` redirige un visiteur vers `/connexion`. `AdminRoute` vérifie
en plus que le rôle de l’utilisateur est `ADMIN`.

## Appels API et sécurité

Tous les appels passent par `src/api/client.ts`. Le client :

- utilise `VITE_API_URL` si la variable est définie ;
- utilise sinon le nom d’hôte courant et le port `VITE_API_PORT` ou `3000` ;
- envoie le cookie HTTP-only avec `credentials: "include"` ;
- transforme les erreurs API en messages affichables par React.

Le frontend ne stocke pas le jeton de session dans le navigateur. Les droits
restent également vérifiés par le backend.

## Choix d’interface

- navigation différente selon la session et le rôle ;
- bleu pour les actions principales et orange pour les actions de session ;
- cartes pour garder la même lecture sur les offres, le dashboard et l’admin ;
- états de chargement, d’erreur et de liste vide visibles ;
- labels associés aux champs et messages d’erreur avec `role="alert"` ;
- mise en page responsive avec empilement des cartes sur petit écran.

## Commandes

```bash
npm install
npm run dev
npm test
npm run test:watch
npm run build
```

Pour lancer la pile complète :

```bash
docker compose --env-file .env.docker up -d
```

## Tests frontend

Les tests utilisent Vitest, jsdom et React Testing Library.

| Fichier | Vérifications |
| --- | --- |
| `src/api/client.test.ts` | cookie de session, réponse et erreur API |
| `src/pages/Login.test.tsx` | soumission, utilisateur connecté et erreur |
| `src/pages/Favorites.test.tsx` | état vide et suppression d’un favori |
| `src/pages/Profile.test.tsx` | chargement et validation du salaire |

La CI exécute `npm test` avant `npm run build`.

## Ajouter une page

1. Créer la page dans `src/pages`.
2. Ajouter sa route dans `src/App.tsx`.
3. Ajouter son lien dans `src/components/Layout.tsx` si nécessaire.
4. Utiliser `apiRequest` pour communiquer avec le backend.
5. Ajouter au moins un état de chargement, d’erreur et vide si la page charge
   une liste.
6. Ajouter un test dans un fichier `*.test.tsx`.
