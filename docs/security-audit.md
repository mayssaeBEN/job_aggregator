# Audit de sécurité backend

Date de l'audit : 23 juillet 2026

Branche auditée : `feature/security`, créée depuis `dev` à `a77e677`

## Conclusion

Le socle backend est adapté au MVP et aucun problème critique n'a été identifié. Les contrôles
d'autorisation reposent sur l'identifiant de la session et les requêtes Prisma filtrent les favoris,
les candidatures et le profil par utilisateur. Aucun secret réel ni fichier `.env` n'est suivi par
Git.

Deux durcissements applicatifs et une correction de dépendances ont été réalisés pendant l'audit :

- refus d'une origine frontend HTTP en production ;
- refus des secrets JWT d'exemple ou de test en production ;
- interdiction de mise en cache des réponses authentifiées avec `Cache-Control: no-store` ;
- mise à jour des dépendances transitives Prisma concernées par quatre avis npm.

Après correction, `npm audit --omit=dev` indique zéro vulnérabilité pour le frontend et le backend.

## Contrôles réalisés

| Domaine | État | Preuve ou mécanisme |
| --- | --- | --- |
| Secrets | Conforme | `.env` ignoré, seuls les fichiers d'exemple sont suivis, recherche de clés privées et jetons connus négative |
| Mots de passe | Conforme | validation stricte, Argon2id, hash absent des réponses |
| Authentification | Conforme | JWT HS256 signé, issuer/audience/expiration vérifiés, cookie HTTP-only |
| Révocation | Conforme | `sessionVersion` incrémentée à la déconnexion |
| Cookies | Conforme | `HttpOnly`, `Secure` obligatoire en production, `SameSite` configurable et cohérent |
| CORS et CSRF | Conforme pour le MVP | origine frontend exacte, credentials explicites, origine inconnue rejetée, `SameSite=Lax` par défaut |
| Autorisations | Conforme | accès aux ressources privées filtré par `userId`, tests d'isolation présents |
| Entrées | Conforme | schémas Zod stricts, paramètres UUID contrôlés, limites de longueur |
| Injection SQL | Conforme | requêtes Prisma paramétrées, aucune construction SQL avec une entrée utilisateur |
| En-têtes HTTP | Conforme | Helmet actif et en-tête Express masqué |
| Abus réseau | Conforme pour une instance | limitation globale et limitation renforcée sur l'authentification |
| Corps de requête | Conforme | JSON limité par `BODY_LIMIT`, valeur par défaut `100kb` |
| Erreurs | Conforme | réponses structurées sans trace interne, identifiant de requête pour le diagnostic |
| Journaux | Conforme | cookies, autorisation, mots de passe, hash, jetons et `Set-Cookie` masqués |
| Données privées | Conforme | réponses authentifiées non mises en cache |
| Dépendances | Conforme après correction | audits npm frontend et backend à zéro vulnérabilité |

## Risques résiduels et actions avant production

- Utiliser un gestionnaire de secrets de la plateforme de déploiement et générer un secret JWT
  aléatoire d'au moins 256 bits. Ne jamais copier les valeurs des fichiers d'exemple.
- Terminer TLS au niveau du proxy et chiffrer aussi la connexion MySQL lorsque l'hébergeur le
  permet.
- Remplacer le stockage mémoire du rate limiter par un stockage partagé si plusieurs instances de
  l'API sont déployées.
- Restreindre `TRUST_PROXY` à la topologie réelle du proxy ; ne pas l'activer sans proxy maîtrisé.
- Définir une politique de conservation et de suppression pour les comptes, profils, favoris et
  candidatures.
- Relancer `npm audit`, les tests d'autorisation et la recherche de secrets dans la CI à chaque
  livraison.

## Commandes de vérification

```bash
npm audit --omit=dev
npm audit --omit=dev --prefix server
npm run lint --prefix server
npm run typecheck --prefix server
npm test --prefix server
npm run build --prefix server
npm run build
```
