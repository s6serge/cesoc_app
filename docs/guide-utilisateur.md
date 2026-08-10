# Guide utilisateur — Application CESOC

Ce guide explique comment **utiliser l'application au quotidien**. Aucune connaissance
technique n'est nécessaire. Il s'adresse à deux publics :

- **Les usagers** des postes — ils ouvrent une session pour travailler.
- **Les administrateurs** — ils suivent l'activité et gèrent les comptes via la console web.

> Les opérations d'installation (mettre en place le serveur, préparer un poste, générer
> l'application) sont décrites dans des guides séparés destinés à l'installateur — voir la fin
> de ce document.

---

# Partie A — Usager d'un poste

## A1. Lancer l'application

1. Sur le poste, **double-cliquez sur l'icône `cesoc-client`** (ou `cesoc-client.exe`).
2. L'écran d'accueil **« Bienvenue au poste d'accueil »** s'affiche en plein écran.

En haut de l'écran, vous voyez : le **nombre de postes disponibles**, le **poste
sélectionné** et **l'heure** en direct.

> L'écran de connexion occupe tout l'écran (mode kiosque) : c'est normal, cela évite les
> manipulations accidentelles avant l'ouverture de votre session.
>
> ⚠️ Le bouton **« Quitter »** de cet écran ne ferme pas seulement l'application : après
> confirmation, il **ferme la session Windows du poste**. Ne l'utilisez que si vous voulez
> réellement libérer complètement l'ordinateur.

## A2. Créer votre compte (première visite uniquement)

Si c'est votre première utilisation :

1. Cliquez sur **« Première visite ? Créer un compte »**.
2. Renseignez : **Prénom**, **Nom**, **Adresse email** et **Mot de passe**.
3. Cliquez sur **« Créer mon compte »**.
4. Un message confirme la création ; l'écran revient au mode connexion.

> Votre compte est **conservé**. Les fois suivantes, connectez-vous directement avec votre
> **email** et votre **mot de passe**. Pour revenir à l'écran de connexion sans créer de
> compte, cliquez sur **« J'ai déjà un compte »**.

## A3. Ouvrir votre session

1. Saisissez votre **adresse email** et votre **mot de passe**.
2. Vérifiez le **poste** sélectionné dans la liste (ex. `POSTE-01`).
3. Cliquez sur **« Ouvrir la session »**.

Votre session démarre et le grand écran d'accueil laisse place à un **panneau de session**
ancré sur le côté droit de l'écran. Vous pouvez alors utiliser le poste normalement.

> Si vous étiez déjà connecté et n'aviez pas fermé votre session, celle-ci est **reprise**
> automatiquement (une seule session à la fois par compte).

## A4. Comprendre le panneau de session

Le panneau de session affiche en permanence les informations utiles :

| Zone | Ce qu'elle indique |
|---|---|
| **Identité** | Votre nom, votre email et le poste utilisé. |
| **Temps restant** | Un **compte à rebours** (`HH:MM:SS`), les minutes écoulées et restantes. |
| **Quota d'impression** | Les pages restantes pour aujourd'hui et une barre de progression. |
| **Informations** | Le **poste** et le chemin de votre **dossier de travail**. |

En haut du panneau, quatre boutons :

| Bouton | Action |
|---|---|
| **Actualiser** | Rafraîchit les informations (quota, etc.). |
| **Masquer** | Réduit le panneau dans la barre des tâches (voir A5). |
| **Mot de passe** | Change votre mot de passe (voir A5). |
| **Terminer** | Ferme votre session (voir A6). |

Un **bandeau de message** apparaît en haut du panneau à chaque événement : impression
autorisée ou bloquée, alerte de fin de session, confirmation de changement de mot de passe.

## A5. Pendant la session

### Travailler et enregistrer vos documents

- Utilisez le poste normalement.
- Un **dossier de travail** personnel est créé automatiquement pour votre session ; son chemin
  est affiché dans la zone **Informations** du panneau (dans vos Documents, sous
  `CESOC Sessions`).
- ⚠️ **Enregistrez régulièrement vos documents** dans ce dossier ou sur une **clé USB**. À la
  fin de la session, le poste peut être nettoyé.

### Réduire le panneau

- **Masquer** : le panneau est **réduit dans la barre des tâches** Windows, comme n'importe
  quelle fenêtre. Cliquez sur l'icône **CESOC** de la barre des tâches pour le rouvrir.
- Fermer la fenêtre avec la croix **ne ferme pas la session** : le panneau est simplement
  réduit, votre session continue.
- Le décompte du temps et la surveillance des impressions **continuent** pendant que le
  panneau est masqué.

### Imprimer et quota

- Vos impressions sont **suivies automatiquement**. Un **quota quotidien** s'applique (par
  défaut **10 pages par jour**).
- Chaque nouvelle impression est **mise en attente une fraction de seconde**, le temps que le
  quota soit vérifié, puis relâchée. Un léger délai avant que la feuille sorte est normal.
- Tant qu'il vous reste des pages, vos impressions passent normalement.
- Si le quota est atteint, l'impression est **bloquée automatiquement** et un message vous en
  informe. Vous ne pouvez plus imprimer ce jour-là sur ce poste.
- Besoin de pages supplémentaires ? **Demandez à un administrateur** d'en ajouter (voir Partie B).

### Changer votre mot de passe

1. Cliquez sur **« Mot de passe »** dans le panneau.
2. Saisissez votre **mot de passe actuel**, puis le **nouveau** (deux fois pour confirmer).
3. Validez. Un message confirme la modification.

### Alertes de fin de session

- La durée de session est **limitée** (par défaut **60 minutes**).
- Des **alertes** vous préviennent avant la fin (par défaut à **15, 5 et 1 minute**).
- **Sauvegardez tout** avant l'expiration.

## A6. Terminer votre session

- **Manuellement** : cliquez sur **« Terminer »** et confirmez. Les applications ouvertes par
  CESOC sont fermées si possible, puis l'écran de connexion réapparaît.
- **Automatiquement** : quand le temps est écoulé, un message **« Temps écoulé »** s'affiche et
  la session se ferme toute seule.

> **Fermez toujours votre session** quand vous avez fini, pour libérer le poste et protéger
> votre compte.

## A7. En cas de problème (usager)

| Situation | Que faire |
|---|---|
| « Mot de passe invalide » | Vérifiez l'email et le mot de passe (attention aux majuscules). |
| « Utilisateur introuvable ou inactif » | Vérifiez votre email, ou demandez de l'aide à un administrateur. |
| Mot de passe oublié | Un administrateur peut le **réinitialiser** (il redevient `cesoc`, à changer ensuite). |
| « Impossible de joindre l'API CESOC » | Le serveur est peut-être indisponible → prévenez un administrateur. |
| « Poste introuvable ou inactif » | Le poste a été désactivé côté console → prévenez un administrateur. |
| « Cette adresse email existe déjà » | Vous avez déjà un compte : revenez sur **« J'ai déjà un compte »** et connectez-vous. |
| « Ce compte n'est pas autorisé sur ce poste » | Vous utilisez un compte **administrateur** : ces comptes servent à la console web, pas aux postes. Utilisez un compte usager. |
| Impression bloquée | Votre quota du jour est atteint → demandez des pages à un administrateur. |
| L'application ne s'ouvre pas | Prévenez un administrateur. |

---

# Partie B — Administrateur (console web)

La console web permet de **suivre l'activité** et de **gérer les comptes et les postes**. Elle
s'ouvre dans un navigateur, depuis n'importe quel ordinateur du réseau.

## B1. Ouvrir la console

1. Ouvrez un **navigateur** (Chrome, Edge, Firefox).
2. Tapez l'adresse de la console (fournie par l'installateur), par exemple :
   ```
   http://10.216.10.38
   ```
   L'adresse exacte dépend de votre installation : c'est celle du **serveur CESOC** sur votre réseau.

## B2. Se connecter

1. Saisissez votre **email administrateur** et votre **mot de passe**.
2. Validez.

> Seuls les comptes de rôle **administrateur** peuvent se connecter à la console. Un compte
> usager sera refusé. La création d'un premier administrateur se fait par l'installateur (voir
> la note en B7).

La console comporte quatre sections, listées dans le menu de gauche : **Dashboard**,
**Clients**, **Postes**, **Rapports**. En haut à droite, on trouve en permanence :

| Élément | Rôle |
|---|---|
| **Actualiser les données** | Recharge toutes les informations affichées. |
| Votre email | Rappel du compte connecté. |
| **Déconnexion** | Quitte la console (à faire sur un poste partagé). |

> La console reste connectée d'une visite à l'autre sur le même navigateur, jusqu'à ce que
> vous cliquiez sur **Déconnexion**.

## B3. Dashboard (synthèse du jour)

Vue d'ensemble de la journée en cours :
- **Connexions**, **sessions actives**, **minutes utilisées**,
- **impressions**, **pages imprimées**, **impressions bloquées**,
- la liste des **sessions actives** et **récentes**, et des **impressions récentes**.

## B4. Clients (gestion des comptes)

Liste de tous les comptes usagers, avec recherche et pagination. Pour chaque client vous voyez
notamment : nom, email, nombre de sessions, pages imprimées, pages bonus du jour, et s'il a une
session active.

Deux actions sont disponibles sur un client :

- **Accorder des pages** — ajoute des pages d'impression **pour aujourd'hui** (vous indiquez le
  nombre et, optionnellement, un motif). Utile quand un usager a épuisé son quota.
- **Réinitialiser le mot de passe** — remet le mot de passe du client à **`cesoc`**. L'usager
  devra le changer à sa prochaine connexion (bouton « Mot de passe » sur le poste).

> ℹ️ **Il n'y a pas de création d'usager depuis la console** : les usagers **créent eux-mêmes
> leur compte** sur le poste (voir A2). L'administrateur gère ensuite leurs quotas et mots de
> passe.

## B5. Postes (workstations)

- **Consulter** la liste des postes et leur état (actif / inactif).
- **Ajouter un poste** : indiquez un **nom** (ex. `POSTE-04`) et un **emplacement** (ex.
  `Accueil`), puis validez.
- **Activer / désactiver** un poste : un poste désactivé n'accepte plus aucune connexion — les
  usagers reçoivent « Poste introuvable ou inactif ».

> Trois postes existent dès la première installation : `POSTE-01`, `POSTE-02`, `POSTE-03`.
> Le nom saisi ici doit correspondre à celui sélectionné sur le poste au moment de la connexion.

## B6. Rapports (historique)

- Historique **journalier** des indicateurs, sur une période au choix : **7, 14, 30 ou 90
  jours** (liste déroulante en haut du tableau).
- Colonnes : date, connexions, minutes, travaux d'impression, pages, impressions bloquées.
- **Exporter en CSV** — télécharge la période affichée, ouvrable dans Excel (séparateur `;`).
  Le fichier est nommé automatiquement, par ex. `cesoc-rapports-7-jours-2026-08-05_14-30.csv`.

## B7. Note — créer un administrateur

La console ne crée pas de comptes administrateur. Un administrateur est créé (ou un usager
promu administrateur) par l'installateur, via une **commande sur le serveur** :

```bash
python -m server.scripts.create_admin --email admin@cesoc.local --password "MotDePasseSolide"
```

Voir la [phase 3 du guide d'installation](guide-installation.md#phase-3--créer-le-compte-administrateur).
Une fois créé, l'administrateur se connecte normalement à la console (B2).

## B8. En cas de problème (administrateur)

| Situation | Cause probable | Que faire |
|---|---|---|
| La console s'affiche mais aucune donnée | Le serveur (backend) est arrêté | Redémarrer le service serveur (guide technique). |
| La console ne s'ouvre pas du tout | Serveur éteint / réseau | Vérifier que le serveur est allumé et connecté. |
| « Accès réservé aux administrateurs » | Compte non-administrateur | Utiliser un compte administrateur. |
| Un poste ne se connecte pas | Mauvaise adresse serveur sur le poste, ou poste désactivé | Vérifier la configuration du poste et son état dans « Postes ». |
| « Identifiants invalides » alors que le compte existe | Le compte n'a pas le rôle administrateur | Le promouvoir avec `create_admin` (voir B7). |
| Les chiffres semblent figés | Affichage non rafraîchi | Cliquer sur **Actualiser les données**. |

> Guides techniques (installateur) :
>
> - [`guide-installation.md`](guide-installation.md) — **installation complète, pas à pas**
> - [`deploiement-serveur-linux.md`](deploiement-serveur-linux.md) — déploiement Linux détaillé
> - [`generer-executable-client.md`](generer-executable-client.md) — générer l'application des postes
> - [`documentation-technique.md`](documentation-technique.md) — référence technique complète
> - [`DEPLOYMENT.md`](../DEPLOYMENT.md) — variantes de déploiement Windows

---

## Résumé express

| Je veux… | Je fais… |
|---|---|
| Travailler sur un poste | Double-clic sur `cesoc-client` → email + mot de passe → **« Ouvrir la session »** |
| Créer mon compte | **« Première visite ? Créer un compte »** → remplir → **« Créer mon compte »** |
| Réduire le panneau | Bouton **« Masquer »** → il repart dans la barre des tâches |
| Changer mon mot de passe | Bouton **« Mot de passe »** dans le panneau |
| Sauvegarder mon travail | Avant la fin de session : enregistrer dans mon dossier de session ou sur clé USB |
| Terminer | Bouton **« Terminer »** → confirmer |
| Administrer | Ouvrir `http://<adresse-serveur>` → connexion administrateur |
| Donner plus de pages à un usager | Console → **Clients** → **Accorder des pages** |
| Réinitialiser un mot de passe usager | Console → **Clients** → **Réinitialiser le mot de passe** (→ `cesoc`) |

---

## Questions fréquentes

**Dois-je créer un compte à chaque fois ?**
Non. Vous le créez une seule fois, puis vous vous connectez avec votre email et votre mot de passe.

**Que se passe-t-il si je ferme la fenêtre pendant ma session ?**
Rien : le panneau est simplement réduit dans la barre des tâches et la session continue. Pour
vraiment terminer, utilisez le bouton **« Terminer »**.

**Le bouton « Quitter » de l'écran d'accueil, c'est quoi ?**
Il ferme l'application **et la session Windows du poste**, après confirmation. Ne l'utilisez
pas pour terminer votre travail : le bouton **« Terminer »** du panneau suffit.

**Pourquoi je ne peux plus imprimer ?**
Votre quota quotidien (par défaut 10 pages) est atteint. Un administrateur peut vous ajouter
des pages pour la journée.

**J'ai oublié mon mot de passe.**
Demandez à un administrateur de le réinitialiser ; il redevient `cesoc`, changez-le ensuite via
le bouton **« Mot de passe »**.
