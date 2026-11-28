# Donnees, IA et filtrage - cadrage

## Objectif du pole

Le pole donnees, IA et filtrage construit toute la chaine qui permet de passer de sources d'offres externes a des offres propres, cherchables, filtrables et recommandables.

Le binome ne modifie pas le frontend. Il fournit des donnees, des regles, des modules ou des contrats que le backend et le frontend peuvent utiliser.

## Responsabilites

- Mayssae : collecte, normalisation, deduplication, fraicheur et fiabilite des donnees.
- Raphael : recherche, filtres, scoring, extraction de competences et recommandations.
- Les livrables sont relus par les deux personnes avant transmission.

## Sources MVP possibles

| Source | Type | Priorite | Donnees attendues | Risques |
| --- | --- | --- | --- | --- |
| France Travail | API publique | Haute | titre, entreprise, lieu, contrat, description, date, url | mapping des contrats et pagination |
| Remotive | API publique | Moyenne | offres remote tech, entreprise, tags, url | beaucoup d'offres en anglais |
| Arbeitnow | API publique | Moyenne | offres Europe, tags, remote, url | qualite variable des champs |
| Adzuna | API avec cle | Basse | salaire, entreprise, lieu, description | besoin de cle API |

Choix conseille pour commencer : une seule source publique facile, puis ajout d'une deuxieme source apres validation de la normalisation.

## Modele normalise d'une offre

Chaque source a son format. Le projet doit convertir toutes les offres vers un format commun.

```ts
type NormalizedJob = {
  id: string;
  source: string;
  sourceId: string;
  title: string;
  company: string;
  location: string;
  contractType: "CDI" | "CDD" | "Stage" | "Alternance" | "Freelance" | "Interim" | "Unknown";
  remoteType: "remote" | "hybrid" | "onsite" | "unknown";
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: "EUR" | "USD" | "unknown";
  description: string;
  skills: string[];
  url: string;
  publishedAt: string | null;
  collectedAt: string;
  status: "active" | "expired" | "archived";
};
```

## Filtres MVP

| Filtre | Champ utilise | Exemple |
| --- | --- | --- |
| Recherche texte | title, company, description, skills | "react alternance" |
| Lieu | location | "Paris" |
| Contrat | contractType | "Alternance" |
| Salaire minimum | salaryMin, salaryMax | 35000 |
| Teletravail | remoteType | "remote" |
| Tri | publishedAt, score, salaryMax | plus recent |

## Recherche v1

La recherche v1 peut rester simple :

1. Nettoyer la requete utilisateur en minuscules.
2. Chercher les mots dans le titre, l'entreprise, la description et les competences.
3. Donner plus de poids au titre et aux competences qu'a la description.
4. Appliquer ensuite les filtres.
5. Trier par score puis par date de publication.

Exemple de ponderation :

| Champ | Poids |
| --- | --- |
| title | 5 |
| skills | 4 |
| company | 2 |
| description | 1 |
| publishedAt recent | bonus |

## IA et recommandations v1

Pour le MVP, l'IA peut etre un scoring explicable avant d'utiliser des embeddings ou un modele externe.

Profil candidat minimal :

```ts
type CandidateProfile = {
  preferredTitles: string[];
  skills: string[];
  locations: string[];
  contractTypes: string[];
  remotePreference: "remote" | "hybrid" | "onsite" | "any";
};
```

Score offre-profil :

- competences communes
- titre proche du titre recherche
- lieu compatible
- contrat compatible
- teletravail compatible
- offre recente

Chaque recommandation doit fournir des raisons lisibles, par exemple :

- "3 competences correspondent : React, TypeScript, API"
- "Contrat compatible : Alternance"
- "Lieu compatible : Paris"

## Qualite des donnees

Points a mesurer :

- offres collectees
- offres rejetees
- offres sans description
- offres sans lieu
- offres sans contrat
- doublons detectes
- age moyen des offres
- date de derniere collecte

## Deduplication

Cle canonique simple :

```txt
lowercase(title) + lowercase(company) + normalized(location)
```

Deux offres sont probablement identiques si elles ont :

- meme entreprise
- titre tres proche
- meme lieu ou meme url

## Premieres taches concretes

### 13 juillet

- Choisir la premiere source.
- Remplir le tableau des sources.
- Valider les champs du modele normalise.
- Confirmer avec Walid les champs attendus par la base de donnees.

### 14 juillet

- Transformer le modele normalise en dictionnaire de donnees.
- Valider les filtres MVP avec le backend et le frontend.
- Donner des exemples de valeurs pour chaque champ.

### 15 juillet

- Recuperer 5 a 10 offres brutes depuis la premiere source.
- Ecrire une fonction qui transforme une offre brute en offre normalisee.
- Noter les champs manquants et les cas bizarres.

## Questions a poser a Walid

- Est-ce qu'on part sur une API externe ou un fichier JSON importable pour le MVP ?
- Quels champs sont obligatoires dans la base ?
- Est-ce que le backend veut recevoir les salaires en nombre annuel brut ?
- Est-ce que les filtres sont faits en base de donnees ou dans un service separe ?
- Quelle route API exposera les offres au frontend ?

## Definition de termine

Une tache du pole est terminee seulement si :

- le livrable est relu par Raphael et Mayssae ;
- les tests ou exemples sont joints ;
- les limites connues sont notees ;
- la personne dependante est prevenue.
