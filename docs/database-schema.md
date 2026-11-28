# Schéma de base de données

La base MySQL est pilotée par Prisma. La source exécutable du schéma se trouve dans
[`server/prisma/schema.prisma`](../server/prisma/schema.prisma) et les migrations
versionnées dans `server/prisma/migrations`.

## Relations

```mermaid
erDiagram
  User ||--o{ Favorite : enregistre
  User ||--o{ Application : suit
  User ||--o| UserPreference : configure
  User ||--o{ UserSkill : possede
  Skill ||--o{ UserSkill : qualifie
  Company ||--o{ JobOffer : publie
  Source ||--o{ JobOffer : fournit
  JobOffer ||--o{ Favorite : est_favorite
  JobOffer ||--o{ Application : est_suivie
  JobOffer ||--o{ JobOfferSkill : requiert
  Skill ||--o{ JobOfferSkill : qualifie
  JobOffer ||--o{ JobOfferLifecycleEvent : historise
```

## Dictionnaire des tables

| Table | Rôle | Champs principaux et contraintes |
|---|---|---|
| `User` | Compte, rôle et session | UUID `id`, `email` unique, hash Argon2 dans `passwordHash`, `name`, `location`, rôle `USER`/`ADMIN`, `sessionVersion`, dates |
| `Company` | Entreprise normalisée | UUID, nom affiché, `normalizedName` unique, site et logo facultatifs |
| `Source` | Provenance d'une collecte | UUID, `name` unique, URL de base, date de dernière synchronisation |
| `JobOffer` | Offre normalisée | UUID, identifiant externe, titre/lieu normalisés, contrat, salaire, télétravail, texte, URL, source, dates, statut |
| `JobOfferLifecycleEvent` | Audit du cycle de vie | Ancien/nouveau statut, raison, note, métadonnées et date ; suppression en cascade avec l'offre |
| `Skill` | Référentiel de compétences | UUID, nom et `normalizedName` unique |
| `JobOfferSkill` | Liaison offre–compétence | Clé composée offre/compétence et indicateur `isRequired` |
| `UserSkill` | Liaison profil–compétence | Clé composée utilisateur/compétence |
| `Favorite` | Favori d'un utilisateur | Clé composée utilisateur/offre, date ; empêche un doublon |
| `Application` | Suivi de candidature | UUID, utilisateur/offre unique, statut, notes, dates de candidature/création/modification |
| `UserPreference` | Critères de recommandation | Une ligne par utilisateur, lieux/contrats/mots-clés JSON, salaire minimum et mode de télétravail |

## Valeurs contrôlées

- `UserRole` : `USER`, `ADMIN`.
- `ContractType` : `CDI`, `CDD`, `FREELANCE`, `INTERNSHIP`,
  `APPRENTICESHIP`, `TEMPORARY`, `OTHER`.
- `RemoteMode` : `ONSITE`, `HYBRID`, `REMOTE`, `UNSPECIFIED`.
- `SalaryPeriod` : `YEAR`, `MONTH`, `DAY`, `HOUR`.
- `JobOfferStatus` : `ACTIVE`, `EXPIRED`, `ARCHIVED`.
- `ApplicationStatus` : `TO_APPLY`, `APPLIED`, `INTERVIEW`, `ACCEPTED`,
  `REJECTED`.

## Intégrité, déduplication et performances

- Les relations vers une offre sont supprimées en cascade ; une entreprise ou une
  source référencée ne peut pas être supprimée accidentellement (`Restrict`).
- Une offre est identifiée sans doublon par `canonicalUrlHash`,
  `deduplicationKey` et le couple `(sourceId, externalId)`.
- Les noms et lieux normalisés rendent les comparaisons reproductibles.
- Les index couvrent les principaux filtres : statut/date, expiration,
  entreprise, localisation/contrat, salaire, télétravail et source.
- Un index plein texte sur `title` et `description` alimente la recherche.
- `JobOfferLifecycleEvent` conserve la traçabilité des changements de statut.
- Aucun mot de passe, token ou clé API n'est stocké en clair dans ce schéma.

## Évolution du schéma

Toute modification doit être réalisée par une migration Prisma versionnée :

```bash
cd server
npm run prisma:generate
npm run prisma:migrate
```

En environnement Docker, le service `migrate` applique automatiquement les
migrations avant le démarrage de l'API.
