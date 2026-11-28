# Prototype de scoring recommandations

## Objectif

Le scoring du 24 juillet transforme le profil IA calculable en un classement explicable
d'offres actives. Il reste local et deterministe pour le MVP : aucune API IA externe
n'est appelee, donc le endpoint recommandations conserve son timeout et son repli.

## Signaux utilises

| Signal | Source | Role |
| --- | --- | --- |
| Competences | profil explicite, favoris, candidatures | Critere principal, bonus si la competence est requise dans l'offre. |
| Localisation | preferences, localisation utilisateur, favoris, candidatures | Priorise les lieux preferes et accepte le remote/hybride si le profil vise le teletravail. |
| Contrat | preferences, favoris, candidatures | Favorise les types de contrat compatibles. |
| Salaire | preference `salaryMin` | Valide que la borne haute ou basse couvre le minimum attendu. |
| Teletravail | preference ou signal calcule | Score exact, avec compatibilite partielle remote/hybride. |
| Mots-cles/titre | preferences et titres issus des signaux | Le titre pese plus que la description. |
| Fraicheur | date de publication | Bonus uniquement si l'offre a deja au moins un signal profil. |

## Regles MVP

- Le score final est borne entre 0 et 100.
- Les signaux explicites du profil pesent plus lourd que les favoris.
- Les candidatures positives pesent plus lourd que les favoris.
- Les candidatures rejetees ne sont pas injectees dans le profil.
- Une offre sans aucun signal profil reste exclue, meme si elle est recente.
- Chaque offre recommandee retourne des raisons lisibles dans `reasons`.

## Limites connues

- La proximite de titre reste lexicale.
- Les synonymes metier dependent encore du dictionnaire de competences.
- Le score n'apprend pas automatiquement des clics ou vues.
- Les poids devront etre ajustes apres un lot de donnees plus representatif.
