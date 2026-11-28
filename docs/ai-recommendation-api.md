# API de recommandations IA — 25 juillet

## Contrat d'intégration

Le service IA utilise l'interface TypeScript existante :

```ts
interface RecommendationEngine {
  recommend(
    profile: RecommendationProfile,
    offers: OfferRecord[],
  ): Promise<ScoredRecommendation[]>;
}
```

Cette interface permet de remplacer le moteur local par un fournisseur externe sans
modifier la route HTTP, le profil, le dépôt de données ou le frontend.

## Route HTTP

```http
GET /api/recommendations?limit=10
```

- Authentification obligatoire par cookie HTTP-only.
- `limit` est compris entre 1 et 50.
- Le profil est toujours celui de l'utilisateur authentifié.

Réponse nominale :

```json
{
  "data": [
    {
      "score": 47,
      "reasons": [
        "Compétences alignées : TypeScript",
        "Localisation prioritaire : Paris"
      ],
      "offer": {}
    }
  ],
  "meta": {
    "strategy": "profile",
    "fallback": false,
    "total": 1,
    "profile": {
      "completeness": "ready",
      "score": 100,
      "missingFields": []
    }
  }
}
```

## Timeout et solution de repli

Le moteur dispose d'un délai maximum configurable. En cas de timeout ou d'erreur :

- la route reste disponible ;
- les offres actives les plus récentes sont retournées ;
- leur score vaut `0` ;
- `meta.strategy` vaut `recent_offers` ;
- `meta.fallback` vaut `true` ;
- `meta.timedOut` distingue un timeout d'une autre panne.

Un profil vide utilise également les offres récentes sans appeler le moteur.

## Dataset IA

Le constructeur `buildAiDataset` prépare les offres avant un futur fournisseur externe :

- suppression du HTML, des scripts, styles, commentaires, URLs et emails ;
- suppression des appels à l'action isolés ;
- détection locale du français et de l'anglais ;
- conservation de métadonnées non sensibles ;
- motif explicite pour chaque rejet.

Motifs de rejet :

| Code | Signification |
| --- | --- |
| `DESCRIPTION_EMPTY` | Aucun texte après nettoyage |
| `DESCRIPTION_TOO_SHORT` | Texte inférieur à 40 caractères |
| `LANGUAGE_UNDETERMINED` | Français ou anglais non déterminable |

Le dataset n'est pas exposé publiquement : il sert d'entrée contrôlée au moteur.

## Intégration d'un fournisseur externe

1. Implémenter `RecommendationEngine`.
2. Ne transmettre que le profil calculable et le dataset nettoyé.
3. Configurer un timeout court.
4. Injecter le moteur dans `createApp`.
5. Conserver le moteur local comme repli.
6. Ajouter des tests de panne, timeout et réponse invalide.
