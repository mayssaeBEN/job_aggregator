# Recette visuelle frontend

Date de préparation : 31 juillet 2026.

## Environnements à vérifier

| Format | Taille conseillée | Résultat |
| --- | ---: | --- |
| Mobile | 390 × 844 | Dashboard capturé |
| Tablette | 768 × 1024 | À capturer |
| Ordinateur | 1440 × 900 | Dashboard capturé |

Les captures finales doivent être déposées dans `docs/screenshots/`. La
connexion automatique au navigateur n’était pas disponible pendant la
préparation de ce document : aucun résultat visuel n’est déclaré sans preuve.

Les captures `desktop-dashboard.png` et `mobile-dashboard.png` prouvent que le
dashboard est lisible sur ordinateur et que ses cartes passent sur une colonne
avec une navigation compacte lorsque la fenêtre adopte une largeur mobile.

## Parcours public

- [ ] La page d’accueil ne déborde pas horizontalement.
- [ ] Les liens Accueil, Offres, Connexion et Inscription fonctionnent.
- [ ] La recherche d’offres accepte un texte.
- [ ] Les filtres, le tri et la pagination peuvent être combinés.
- [ ] Une offre ouvre une page de détail.
- [ ] Un identifiant d’offre inconnu affiche un message compréhensible.
- [ ] Une connexion incorrecte affiche un message avec `role="alert"`.

## Parcours utilisateur

- [ ] La connexion affiche le nom de l’utilisateur.
- [ ] Le dashboard affiche les statistiques.
- [ ] Une offre peut être ajoutée puis retirée des favoris.
- [ ] La page `/favoris` affiche la sauvegarde ou son état vide.
- [ ] Le profil charge les préférences existantes.
- [ ] Le profil refuse un salaire incorrect.
- [ ] Après l’enregistrement du profil, un message de succès est visible.
- [ ] La déconnexion masque les liens privés.

## Parcours administrateur

- [ ] Un utilisateur normal ne peut pas ouvrir `/admin`.
- [ ] Un administrateur voit le lien Administration.
- [ ] Les utilisateurs et les offres sont chargés.
- [ ] Le changement de statut d’une offre est reflété dans l’interface.
- [ ] Une session expirée affiche une erreur et ne révèle aucune donnée.

## Console et réseau

Sur chaque parcours, ouvrir les outils de développement :

- [ ] aucune erreur rouge React ;
- [ ] aucune ressource CSS ou JavaScript en 404 ;
- [ ] les requêtes API réussies ont un statut 2xx ;
- [ ] les erreurs 401/403 correspondent au scénario testé ;
- [ ] aucun secret ni jeton n’est affiché dans la console ;
- [ ] aucun mot de passe n’apparaît dans une requête autre que la connexion ou
  l’inscription.

## Validation technique déjà exécutée

```text
npm test      4 fichiers, 8 tests réussis
npm run build build de production réussi
```

Ces deux commandes vérifient le comportement React ciblé et la compilation.
Elles ne remplacent pas les vérifications visuelles cochées ci-dessus.
