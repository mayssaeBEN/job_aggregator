# Démonstration finale — 20 minutes

## Préparation

- lancer Docker et vérifier `/api/health` ;
- préparer un compte utilisateur et un compte administrateur ;
- ouvrir l’application sur la page d’accueil ;
- garder un terminal ouvert pour montrer les tests ;
- ne jamais afficher le fichier `.env.docker`.

## 1. Présentation du besoin — 2 minutes

> Job Aggregator regroupe plusieurs sources d’offres dans un modèle commun.
> L’utilisateur peut chercher, filtrer, sauvegarder et recevoir des
> recommandations. L’administrateur contrôle les comptes et le cycle de vie
> des offres.

## 2. Parcours utilisateur — 7 minutes

1. Se connecter avec un compte utilisateur.
2. Ouvrir les offres.
3. Rechercher un métier et combiner lieu, contrat et télétravail.
4. Ouvrir le détail d’une offre.
5. Ajouter l’offre aux favoris.
6. Ouvrir « Mes favoris » et retirer l’offre.
7. Ouvrir « Mon profil », modifier compétences et préférences.
8. Revenir au dashboard et expliquer les raisons des recommandations.

À expliquer :

> React appelle notre API avec un cookie de session HTTP-only. Les filtres
> travaillent sur des données normalisées et les recommandations affichent
> des raisons lisibles.

## 3. Parcours administrateur — 4 minutes

1. Se déconnecter puis se connecter comme administrateur.
2. Ouvrir Administration.
3. Montrer la liste des utilisateurs et leurs rôles.
4. Filtrer les offres par statut.
5. Passer une offre de `ACTIVE` à `ARCHIVED`, puis expliquer `EXPIRED`.
6. Préciser qu’un utilisateur normal est redirigé.

À expliquer :

> L’interface masque la page aux utilisateurs, mais la sécurité réelle est
> aussi appliquée par le backend avec le rôle ADMIN.

## 4. Données, IA et fiabilité — 3 minutes

- citer WeLoveDevs comme source obligatoire ;
- expliquer la deuxième source et la provenance conservée ;
- expliquer normalisation et déduplication ;
- montrer que les raisons du score sont compréhensibles ;
- préciser qu’une source en panne ne bloque pas les autres.

## 5. Qualité et architecture — 2 minutes

Dans le terminal :

```bash
npm test
npm run build
```

Montrer ensuite la CI : frontend, backend et Docker. Expliquer que les jobs
tournent sur les runners `self-hosted` demandés.

## 6. Conclusion et questions — 2 minutes

> Le MVP couvre la collecte multi-source, la recherche, le profil, les
> recommandations, les favoris et l’administration. Les tests, Docker et la CI
> rendent le projet reproductible. Un déploiement public peut être ajouté mais
> reste un bonus dans le sujet.

## Solution de secours

Si la source externe est indisponible, utiliser les offres déjà enregistrées.
Si Internet est indisponible, présenter l’application locale Docker et les
captures finales. Si une session expire, se reconnecter : ne pas modifier les
cookies manuellement.
