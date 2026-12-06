# À portée · Bingerville

Tableau d'annonces locales pour Bingerville (Côte d'Ivoire) : emplois, aide à domicile, services de proximité et logements en location. Chaque annonce est une **offre** (« je propose ») ou une **demande** (« je recherche »).

> **Version de démonstration.** Les annonces marquées « Démo » sont fictives. Tout est enregistré dans le navigateur de l'appareil, rien n'est envoyé sur Internet, et aucun paiement n'est possible.

## Ce qui marche déjà

- Consultation gratuite, sans compte.
- Recherche par mot, filtres par catégorie, type (je propose / je recherche) et quartier, tri par date ou prix.
- Page de détail avec prix en FCFA, dates et rappel de prudence.
- Compte de démonstration (particulier, commerce, élève/étudiant·e), sans mot de passe ni pièce d'identité.
- Dépôt d'annonce avec compteurs de caractères et vérifications (un numéro de téléphone glissé dans le texte est refusé).
- Les nouvelles annonces sont **en attente** et restent invisibles au public jusqu'à l'approbation.
- Modifier une annonce la remet en attente. Retirer ses annonces. Supprimer son compte.
- Aucun numéro affiché par défaut. Affichage possible seulement avec consentement explicite, et jamais pour un compte de moins de 18 ans.
- Choix de visibilité : gratuit, ou mise en avant 1, 2 ou 3 semaines (« prix à définir », paiement non disponible).
- Favoris et signalements (arnaque possible, expirée, contenu inapproprié, autre).
- Espace modérateur de démonstration : approuver, refuser, masquer, expirer, changer la date d'expiration, traiter les signalements.
- Pages « Comment ça marche », « Conseils de sécurité », « Confidentialité », « Conditions d'utilisation » (à faire relire).
- Adapté au téléphone, à la tablette et à l'ordinateur.

## Lancer le site

```bash
npm install
npm run dev      # http://localhost:8080
npm run build    # version finale dans dist/
```

Le projet utilise Vite, sans autre dépendance. Lovable peut l'importer depuis GitHub.

## Organisation

| Fichier | Rôle |
| --- | --- |
| `index.html` | Structure de la page (en-tête, menus, pied de page) |
| `src/main.js` | Toute l'application : données de démo, pages, règles, actions |
| `src/styles.css` | Couleurs (ivoire, vert profond, orange doux), mise en page |
| `supabase/schema.sql` | Base de données et règles d'accès pour la future version en ligne |

## Passer à une vraie base (Supabase)

`supabase/schema.sql` crée les tables `profiles`, `listings`, `favorites`, `reports`, `promotion_plans` et `listing_promotions`, avec les règles d'accès (RLS). Ces règles ont été testées sur PostgreSQL 16 :

- un visiteur ne lit que les annonces approuvées et non expirées ;
- une annonce créée est toujours `pending`, même si on essaie de l'envoyer `approved` ;
- un annonceur ne peut ni approuver son annonce, ni changer son rôle, ni modifier l'annonce d'un autre ;
- une annonce modifiée par son auteur repasse en attente ;
- les signalements ne sont lisibles que par les modérateurs ;
- chacun ne voit que ses favoris ;
- une mise en avant ne peut être que demandée (`pending_payment`) : seul le serveur, après un paiement confirmé, peut l'activer ;
- un numéro de téléphone dans le titre ou la description est refusé par la base.

Le premier modérateur se nomme depuis l'éditeur SQL de Supabase (voir la fin du fichier). **Ne jamais mettre la clé `service_role` ni un mot de passe dans le code du navigateur.**

## Avant un lancement public

- Vérifier la liste des quartiers avec des habitants (`QUARTIERS` dans `src/main.js`).
- Faire relire les textes de sécurité, confidentialité et conditions par un adulte de confiance et une personne qui connaît les règles locales.
- Choisir les prix des mises en avant et un prestataire de paiement adapté à la Côte d'Ivoire avant d'activer quoi que ce soit.
- Tester avec quelques habitants, commerçants et élèves/étudiants.
