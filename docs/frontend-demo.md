### Partie frontend — Mathias
## Mon rôle
J’ai participé à la réalisation et à la validation de l’interface React du Job Aggregator.

Pages frontend
Le frontend contient les pages suivantes :

accueil ;
inscription et connexion ;
liste et détail des offres ;
dashboard ;
favoris ;
profil et préférences ;
administration.

Parcours que je présente
Je me connecte avec un compte utilisateur.
Je recherche une offre avec les filtres.
J’ouvre le détail d’une offre.
J’ajoute l’offre aux favoris.
Je modifie les compétences et les préférences du profil.
Je retourne sur le dashboard pour voir les recommandations.

Choix d’interface
L’interface utilise React et React Router.

Les pages privées sont protégées par la session utilisateur.

La navigation change selon le rôle USER ou ADMIN.

Les pages affichent des états de chargement, d’erreur et de liste vide.

Le design utilise des cartes et une mise en page responsive.

Communication avec le backend
Les requêtes React passent par un client API commun.

Le cookie de session est envoyé avec credentials: "include".

L’adresse de l’API peut être configurée avec une variable d’environnement.

Conclusion
Le frontend permet de réaliser le parcours principal utilisateur et le parcours administrateur.
