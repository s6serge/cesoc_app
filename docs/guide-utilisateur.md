# Guide utilisateur — Application CESOC

Ce guide explique comment **utiliser l'application** au quotidien. Il s'adresse à deux
publics :

- **Les usagers** des postes (qui ouvrent une session pour travailler).
- **Les administrateurs** (qui suivent l'activité via la console web).

> Aucune connaissance technique n'est nécessaire pour suivre ce guide.

---

# Partie A — Usager d'un poste

## A1. Lancer l'application

1. Sur le poste, **double-cliquez sur l'icône `cesoc-client`** (ou `cesoc-client.exe`).
2. L'écran d'accueil **« Bienvenue au poste d'accueil »** s'affiche.

L'écran montre en haut : le nombre de postes disponibles, le poste sélectionné et l'heure.

## A2. Créer un compte (première visite uniquement)

Si c'est votre première utilisation :

1. Cliquez sur **« Première visite ? Créer un compte »**.
2. Renseignez : **Prénom**, **Nom**, **Adresse email**, **Mot de passe**.
3. Cliquez sur **« Créer mon compte »**.

> Votre compte est conservé : la prochaine fois, vous vous connecterez directement avec
> votre email et votre mot de passe.

## A3. Ouvrir une session

1. Sur l'écran de connexion, saisissez votre **adresse email** et votre **mot de passe**.
2. Vérifiez le **poste** sélectionné dans la liste (ex. `POSTE-01`).
3. Cliquez sur **« Ouvrir la session »**.

Votre session démarre. Un **minuteur** indique le temps restant (durée limitée par
l'administrateur, par défaut 60 minutes).

## A4. Pendant la session

- Vous pouvez utiliser le poste normalement (navigateur, traitement de texte…).
- Un **quota d'impression** quotidien peut s'appliquer (nombre de pages limité par jour).
- ⚠️ **Enregistrez régulièrement vos documents** dans votre dossier de session ou sur une
  clé USB. À la fin de la session, le poste peut être nettoyé.

## A5. Fin de session

- Quand le temps est écoulé, la session se ferme automatiquement.
- Des **alertes** vous préviennent avant la fin (par défaut à 15, 5 et 1 minute).
- **Avant la fin, sauvegardez tout** ce qui doit être conservé.

## A6. En cas de problème (usager)

| Situation | Que faire |
|---|---|
| « Identifiants invalides » | Vérifiez l'email/mot de passe. Compte oublié → voyez un administrateur. |
| « Impossible de joindre le serveur » | Le serveur est peut-être indisponible → prévenez un administrateur. |
| L'application ne s'ouvre pas | Prévenez un administrateur. |

> En cas de difficulté, un membre du personnel peut vous assister.

---

# Partie B — Administrateur (console web)

## B1. Ouvrir la console d'administration

1. Sur votre ordinateur, ouvrez un **navigateur** (Chrome, Edge, Firefox).
2. Tapez l'adresse de la console (fournie par l'installateur), par exemple :
   ```
   http://10.216.10.38
   ```
3. La console CESOC s'affiche.

> L'adresse exacte dépend de votre installation. C'est l'adresse du **serveur CESOC** sur
> votre réseau.

## B2. Ce que vous pouvez faire

- **Synthèse du jour** : indicateurs principaux (sessions, impressions…).
- **Utilisateurs / clients** : recherche, historique, gestion des mots de passe.
- **Postes** : liste et état des postes de travail.
- **Rapports** : consultation et **export CSV** des données.

## B3. Créer un utilisateur

Si un usager n'a pas de compte, créez-le depuis la section gestion des utilisateurs de la
console, puis communiquez-lui son email et son mot de passe.

## B4. En cas de problème (administrateur)

| Situation | Cause probable | Que faire |
|---|---|---|
| La console s'affiche mais aucune donnée | Le serveur (backend) est arrêté | Voir le guide technique : redémarrer le service `cesoc-api` |
| La console ne s'ouvre pas du tout | Serveur éteint / réseau | Vérifier que le serveur est allumé et connecté au réseau |
| Un poste ne se connecte pas | Mauvaise adresse serveur sur le poste | Voir le guide technique (configuration du poste) |

> Les opérations techniques (redémarrer le serveur, configurer un poste, regénérer
> l'application) sont décrites dans les guides destinés à l'installateur :
> - `docs/deploiement-serveur-linux.md` (serveur)
> - `docs/generer-executable-client.md` (génération du client)
> - `DEPLOYMENT.md` (vue d'ensemble)

---

## Résumé express

| Je veux… | Je fais… |
|---|---|
| Travailler sur un poste | Double-clic sur `cesoc-client` → connexion → « Ouvrir la session » |
| Créer mon compte | « Première visite ? Créer un compte » → remplir → « Créer mon compte » |
| Administrer | Ouvrir `http://<adresse-serveur>` dans un navigateur |
| Sauvegarder mon travail | Avant la fin de session, enregistrer dans mon dossier ou sur clé USB |
