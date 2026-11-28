# API d'administration

Les routes d'administration nécessitent le cookie de session HTTP-only créé par
`POST /api/auth/login`. Une session absente ou invalide renvoie `401`. Un utilisateur
connecté dont le rôle n'est pas `ADMIN` reçoit `403 ADMIN_REQUIRED`.

## Compte local de démonstration

Après `npm run db:seed`, le compte `admin.1@epitech.eu` possède le rôle `ADMIN`.
Son mot de passe est la valeur locale de `SEED_USER_PASSWORD`. Aucun mot de passe
n'est stocké dans Git.

Après une modification de `SEED_USER_PASSWORD` ou la récupération d'un nouveau
seed, exécuter cette commande pour mettre à jour le hash de tous les comptes de
démonstration déjà présents :

```bash
docker compose --env-file .env.docker run --rm seed
```

## Routes

### `GET /api/admin/users`

Liste paginée des utilisateurs. Paramètres facultatifs :

- `page` : page à lire, valeur par défaut `1` ;
- `limit` : éléments par page, valeur par défaut `20`, maximum `100`.

La réponse ne contient jamais `passwordHash` ni `sessionVersion`.

### `GET /api/admin/offers`

Liste paginée de toutes les offres, y compris les offres archivées et expirées.
Accepte `page`, `limit` et un filtre facultatif `status` parmi `ACTIVE`, `ARCHIVED`
et `EXPIRED`.

### `PATCH /api/admin/offers/:id/status`

Modifie le statut d'une offre avec un corps JSON strict :

```json
{
  "status": "ARCHIVED"
}
```

Un identifiant inconnu renvoie `404 OFFER_NOT_FOUND`. Un statut non autorisé renvoie
`400 VALIDATION_ERROR`.

## Interface frontend

L’interface protégée est disponible sur `/admin`. Le lien « Administration » apparaît
uniquement lorsque la session courante appartient à un utilisateur ayant le rôle
`ADMIN`. Un visiteur non connecté est redirigé vers `/connexion` et un utilisateur
connecté sans ce rôle vers `/dashboard`.

La page permet de :

- consulter les utilisateurs avec pagination, sans donnée d’authentification sensible ;
- consulter toutes les offres et les filtrer par statut ;
- passer une offre à `ACTIVE`, `ARCHIVED` ou `EXPIRED` avec un retour de confirmation.

Cette protection frontend améliore l’expérience utilisateur, mais la sécurité reste
également imposée par le backend sur chaque route `/api/admin`.
