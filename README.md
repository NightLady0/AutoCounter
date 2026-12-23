# AutoCounter Desktop

AutoCounter est une application Electron installée sur le PC. Elle s’ouvre dans une fenêtre de bureau dédiée, avec menus natifs, raccourcis clavier et navigation intégrée. Elle ne s’affiche pas dans un navigateur externe.

Les données de comptage restent locales. Le compteur manuel copie les nombres dans le presse-papiers; l’envoi et la confirmation restent manuels. Une intégration facultative de bot officiel Discord peut aussi lire et envoyer des nombres dans un salon précis, uniquement après configuration et démarrage explicites. Elle n’utilise jamais un jeton de compte utilisateur.

## Utiliser l’application installée

Lancer AutoCounter depuis le raccourci du bureau ou le menu Démarrer.

## Développer et lancer depuis le projet

Node.js LTS et npm sont nécessaires :

```powershell
npm install
npm start
```

Le menu de l’application et les boutons permettent de passer entre le tableau de bord, les règles de session, l’historique, les statistiques, les profils, les espaces indépendants et les préférences.

## Créer l’installateur Windows

```powershell
npm install
npm run dist
```

Le fichier `.exe` est généré dans `release/AutoCounter-Setup-1.11.0.exe`. L’installateur crée des raccourcis dans le menu Démarrer et sur le bureau ; après installation, AutoCounter se lance depuis ces raccourcis, sans ouvrir de terminal.

## Fonctions

- Pas de comptage configurable, valeur de départ après erreur, objectif et quota de copies.
- Mise en pause/reprise et démarrage de nouvelles sessions avec compteurs distincts.
- Page Statistiques avec totaux cumulés, taux de confirmation et d’erreur, records, séries, jours actifs, moyenne quotidienne, durée suivie, graphique quotidien empilé et répartition par heure sur 7/30/90 jours, le tout exportable en CSV.
- Formats normal, aléatoire, addition, racine carrée, binaire, hexadécimal et décomposition par 67.
- Historique filtrable/recherchable et export CSV via la boîte de dialogue Windows.
- Profils personnalisés et configurations prêtes à l’emploi.
- Jusqu’à 16 espaces dans des fenêtres séparées, avec compteurs, statistiques et historiques indépendants. Les espaces peuvent être renommés, ouverts à nouveau ou supprimés.
- Champ sur le tableau de bord pour saisir le dernier nombre confirmé et calculer immédiatement le suivant. L’envoi Discord reste manuel.
- Synchronisation locale à la demande du dernier nombre et des règles vers un autre espace du même compte. L’historique et les statistiques de destination restent séparés ; une copie en attente bloque la synchronisation.
- Association de plusieurs comptes Discord par OAuth2 Authorization Code avec PKCE. Chaque compte dispose d’un espace distinct pour ses compteurs, historiques, préférences, profils, ID de serveur/salon et configuration de bot. Les jetons OAuth temporaires ne sont pas conservés.
- Thème clair/sombre/système, dix couleurs d’accent, huit ambiances prédéfinies, effets d’ambiance animés activables, mode compact, fenêtre épinglée et notifications optionnelles. Les animations respectent le réglage de mouvement réduit de Windows.
- Prévisualisation immédiate du thème et de la couleur d’accent depuis les réglages d’apparence; la version reste affichée dans la barre supérieure, quelle que soit la page ouverte.
- Mises à jour automatiques au démarrage puis toutes les six heures, téléchargement en arrière-plan et installation au prochain arrêt. Le tableau de bord affiche l’état, la progression et le bouton de redémarrage quand une mise à jour est prête.
- Diagnostic accessible depuis le tableau de bord : vérifie les moteurs locaux, l’interface, le stockage, le pont Electron, la version et les erreurs JavaScript. Le test ne se connecte pas à Discord et n’envoie rien.
- Configuration locale facultative pour saisir et conserver les IDs de serveur et de salon. Les IDs, historiques et profils sont séparés par compte.
- Jusqu’à 20 profils de bots Discord officiels, chacun avec son propre jeton chiffré par Windows, serveur/salon, bots de validation, utilisateurs ignorés et réglages. Sélection groupée pour démarrer ou arrêter plusieurs profils, avec un maximum global de 5 connexions simultanées et une seule session active par salon. Chaque session garde la reprise dans les 30 derniers messages, les formats mathématiques, délais, limites et mode simulation. L’intervalle d’envoi ne peut pas être inférieur à 2 secondes; chaque session doit définir au moins une limite d’objectif, d’envois (maximum 500) ou de durée (maximum 240 minutes). Chaque bot doit avoir l’intent privilégié Message Content et les permissions nécessaires.
- Raccourcis modifiables individuellement : activation/désactivation, enregistrement d’une combinaison au clavier et détection des doublons. Ils ne s’appliquent que lorsque l’application est active.
- Raccourcis par défaut : `Ctrl+Maj+C` copier, `Ctrl+Entrée` confirmer, `Ctrl+N` nouvelle session, `Ctrl+Maj+N` nouvelle instance, `Ctrl+Maj+P` pause et `Ctrl+1…7` navigation.

Les préférences, profils, IDs et les 500 dernières actions sont enregistrés localement et séparés par compte; les espaces d’un même compte gardent des compteurs indépendants. La synchronisation est manuelle, reste dans les espaces du compte actuellement ouvert et ne partage ni les historiques ni les statistiques. Fermer l’application ferme proprement toutes les sessions de bot et annule une autorisation OAuth en attente. Pour configurer OAuth2, créez une application Discord, entrez son Client ID dans **Comptes Discord**, puis ajoutez `http://127.0.0.1:32178/oauth/callback` dans ses redirections OAuth2. L’autorisation s’ouvre dans le navigateur système et demande uniquement le profil de base. Le jeton utilisé en mémoire pour lire ce profil n’est pas enregistré. Dans **Bot de comptage**, ajoutez un profil par bot, renseignez le serveur et le salon correspondants, puis enregistrez chaque configuration séparément. Activez l’intent Message Content et n’accordez que les permissions nécessaires. Les jetons sont chiffrés par Windows et ne sont pas renvoyés à l’interface. Ne saisissez jamais le jeton d’un compte utilisateur. Dissocier un compte OAuth ferme ses fenêtres, mais conserve les données locales; pour révoquer également le consentement, retirez AutoCounter dans Discord → Paramètres utilisateur → Applications autorisées. Le fichier `.env` n’est pas utilisé ni inclus dans l’installateur.

## Publier une mise à jour

Les mises à jour utilisent les assets GitHub Releases du dépôt public `NightLady0/AutoCounter`; aucun jeton GitHub n’est embarqué dans l’application. Le dépôt doit être public pour que les installations puissent télécharger les versions. Pour publier une nouvelle version, incrémentez `version` dans `package.json`, poussez un tag correspondant (par exemple `v1.11.0`) et le workflow GitHub Actions crée l’installateur, le fichier `latest.yml` et la release. Les mises à jour déjà installées ne sont pas publiées tant qu’une release publique n’existe pas.
