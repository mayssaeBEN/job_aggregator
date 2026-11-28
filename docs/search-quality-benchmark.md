# Benchmark recherche, filtres et qualite

## Objectif

Ce benchmark rend les résultats reproductibles avant chaque livraison. Il doit être exécuté sur un lot figé dont la date de référence est connue. Un scénario réussit si tous les résultats attendus sont présents et si aucun résultat explicitement exclu n'apparaît.

## Pondération de la recherche v1

| Signal | Poids par terme |
| --- | ---: |
| Titre | 5 |
| Compétence | 4 |
| Entreprise | 2 |
| Description | 1 |
| Offre publiée depuis 7 jours ou moins | +2 |

Le module retourne aussi les champs ayant contribué au score. À score égal, l'offre la plus récente passe en premier.

## Scénarios de référence

| ID | Requête et filtres | Résultat attendu |
| --- | --- | --- |
| S01 | `typescript` | Une offre avec TypeScript dans le titre précède une occurrence uniquement dans la description. |
| S02 | `node typescript` | Les offres correspondant aux deux termes précèdent celles qui n'en contiennent qu'un. |
| S03 | `react`, compétence `React` | Toutes les offres retournées possèdent la compétence normalisée React. |
| S04 | recherche `acme` | Une offre de l'entreprise Acme est trouvée même si le titre ne contient pas Acme. |
| S05 | lieu `Île-de-France` | La recherche trouve aussi la forme normalisée `ile de france`. |
| S06 | contrat `APPRENTICESHIP` | Aucune offre CDI, CDD ou stage n'est retournée. |
| S07 | télétravail `true` | Seules les offres REMOTE ou HYBRID sont retournées. |
| S08 | télétravail `false` | Seules les offres ONSITE sont retournées. |
| S09 | salaire minimum `45000` | Une offre à 45 000 € ou plus est conservée ; une offre à 44 999 € est exclue. |
| S10 | compétences `TypeScript,Node.js` | Les deux compétences sont obligatoires, sans distinction de casse. |
| S11 | source `France Travail` | Les résultats proviennent uniquement de cette source. |
| S12 | tri `date_asc` | Le premier résultat est le plus ancien. |
| S13 | tri `salary_desc` | Le premier résultat a le salaire maximum connu le plus élevé. |
| S14 | requête accentuée `développeur` | La forme `developpeur` est reconnue après normalisation. |
| S15 | requête sans correspondance | La liste est vide et la pagination reste valide. |
| S16 | combinaison lieu + contrat + salaire + remote | Chaque résultat satisfait simultanément les quatre contraintes. |
| S17 | doublon même titre/entreprise/lieu, descriptions différentes | Une seule offre est importée dans le lot. |
| S18 | URL identique avec paramètres `utm_*` différents | Une seule offre est importée dans le lot. |

## Seuils qualité du MVP

| Indicateur | Seuil d'alerte |
| --- | ---: |
| Complétude globale | moins de 75 % |
| Offres âgées de plus de 30 jours | plus de 20 % |
| Contrat `OTHER` | plus de 15 % |
| Télétravail `UNSPECIFIED` | plus de 30 % |
| Rejets d'un import | plus de 5 % |
| Doublons ignorés | variation supérieure à 20 % entre deux collectes |

## Commandes de validation

Depuis `server/` :

```bash
npm test
DATABASE_URL='mysql://user:password@localhost:3306/job_aggregator' npm run typecheck
npm run lint
```

Les tests MySQL sont séparés (`npm run test:db`) et nécessitent une base de test disponible.

## Limites connues

- Le scoring v1 est lexical et ne comprend pas encore le sens d'une phrase.
- Le dictionnaire de compétences doit être enrichi à partir des données réellement collectées.
- La similarité de déduplication est volontairement prudente afin d'éviter de fusionner deux postes différents.
- Les filtres et le plein texte MySQL doivent être revalidés avec un volume représentatif avant la mise en production.
