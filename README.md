# Le village de Corvin

Un village en 3D dont les habitants sont joués par Claude. Ils ont des besoins, des liens, des opinions et des projets. Ils lisent le journal, inventent des mots, votent des lois et bâtissent. Des voyageurs s'arrêtent quelques jours, avec leurs propres idées. Un corbeau, Maître Corvin, tient le rôle de maître du jeu.

**[Voir les villages publiés](https://thertemis.github.io/village-de-corvin/)**

## Faire vivre votre village

1. Installez [Node.js](https://nodejs.org) et [Claude Code](https://code.claude.com/docs), puis connectez Claude Code à votre compte. Sans abonnement, vous pourrez saisir une clé API dans les réglages.
2. Téléchargez ce dépôt (Code > Download ZIP) et décompressez-le.
3. Sous Windows, double-cliquez sur `Lancer le village.bat`. Ailleurs, lancez `node serveur.js`.

Il n'y a rien d'autre à installer. Le village s'arrête par défaut à 25 % de votre forfait hebdomadaire. Le détail est dans [LISEZMOI.txt](LISEZMOI.txt).

## Publier votre village

La publication est facultative et se fait dans les réglages. Les dialogues, les pensées et les événements deviennent publics. Vos échanges avec Corvin, votre clé et vos flux personnels restent sur votre ordinateur.

## Tenir votre propre site commun

Il faut un projet [Appwrite](https://appwrite.io) 2.x et une page GitHub Pages. Supprimez `commun.json`, puis lancez `node preparer-site-commun.js` : le script crée les tables et réécrit ce fichier, qui ne contient aucun secret. Pour masquer un village, ajoutez son identifiant dans la table `masques`.

La 3D utilise [three.js](https://threejs.org) (licence MIT).
