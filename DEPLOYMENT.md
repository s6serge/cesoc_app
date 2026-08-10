# Guide de déploiement CESOC

Ce document regroupe les **variantes de déploiement sous Windows** (machine de développement,
poste unique, serveur Windows dédié).

> 📘 Pour l'installation **recommandée et complète** (serveur Linux + console web + postes,
> avec la recette de bout en bout), suivez [`docs/guide-installation.md`](docs/guide-installation.md).

> ⚠️ **Étape indispensable quelle que soit la procédure** : la console d'administration exige un
> compte de rôle `admin`, et aucun n'existe par défaut. Après le premier démarrage de l'API,
> depuis la racine du projet avec l'environnement Python activé :
>
> ```powershell
> python -m server.scripts.create_admin --email admin@cesoc.local --password "UnMotDePasseSolide"
> ```
>
> Sans cela, la console répondra « Identifiants invalides ». L'exécutable `cesoc-server.exe`
> **ne permet pas** de créer ce compte : il faut le code source et un Python installé.

---

## Procedure A — Démarrer sur la machine de développement

> Utilise le code source directement, plus pratique pour tester.

**Terminal 1 — Backend**
```powershell
cd c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app
.venv\Scripts\Activate.ps1
uvicorn server.app.main:app --reload --host 0.0.0.0 --port 8000
```

> `--host 0.0.0.0` rend le serveur joignable depuis les autres machines du réseau.
> Pour le restreindre à la machine locale uniquement, utiliser `--host 127.0.0.1`.

**Terminal 2 — Client desktop**
```powershell
cd c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app
.venv\Scripts\Activate.ps1
python -m client.app.main
```

---

## Procedure B — Installer l'application sur une autre machine

Le build est déjà fait. Les dossiers à copier sont :

```
dist\cesoc-server\   ← tout le dossier
dist\cesoc-client\   ← tout le dossier
```

### Étape 1 — Copier les fichiers

Copie les deux dossiers sur la machine cible (clé USB, partage réseau, etc.) :
- `cesoc-server\` → par exemple dans `C:\CESOC\server\`
- `cesoc-client\` → par exemple dans `C:\CESOC\client\`

### Étape 2 — Configurer le `.env` du client

Si le serveur tourne sur une **autre machine**, ouvre le fichier `.env` situé **à côté de
`cesoc-client.exe`** (et NON celui dans `_internal\`) :

```
cesoc-client\.env          ← celui-ci (a cote du .exe)
```

> ⚠️ Le client lit en priorité le `.env` placé **à côté de l'exécutable**. S'il n'existe
> pas, créez-le (vous pouvez copier celui de `_internal\`). Le `.env` dans `_internal\` sert
> seulement de valeur par défaut embarquée.

Et remplace la ligne :
```ini
CLIENT_API_BASE_URL=http://127.0.0.1:8000/api/v1
```
par l'IP réelle du serveur, ex :
```ini
CLIENT_API_BASE_URL=http://192.168.1.10:8000/api/v1
```

> Si le serveur et le client sont sur la même machine, aucune modification n'est nécessaire.

### Étape 2bis — Autoriser le port dans le pare-feu (machine serveur)

Si le client est sur une **autre machine**, le pare-feu Windows de la machine serveur
doit autoriser les connexions entrantes sur le port 8000. Exécuter en **administrateur**
sur la machine serveur :

```powershell
New-NetFirewallRule -DisplayName "CESOC Server" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

> Le serveur écoute sur `0.0.0.0:8000` (configurable via `SERVER_HOST` / `SERVER_PORT`
> dans `_internal\.env`). Sans cette règle, les clients distants ne pourront pas se connecter.

### Étape 3 — Lancer l'application

1. Double-cliquer sur `cesoc-server.exe` — une fenêtre console s'ouvre, la laisser ouverte
2. Double-cliquer sur `cesoc-client.exe` — l'interface s'affiche

### Étape 4 — (Optionnel) Démarrage automatique du serveur au boot

Pour que `cesoc-server.exe` démarre automatiquement sans intervention, exécuter ce script en **administrateur** sur la machine cible :

```powershell
$action = New-ScheduledTaskAction -Execute "C:\CESOC\server\cesoc-server.exe"
$trigger = New-ScheduledTaskTrigger -AtStartup
Register-ScheduledTask -TaskName "CESOC Server" -Action $action -Trigger $trigger -RunLevel Highest -Force
```

---

## Procedure C — Serveur sur une machine dediee du reseau local

> Architecture cible : une machine = LE serveur (API + base de donnees SQLite).
> Les postes clients (cesoc-client.exe) ET la console admin web s'y connectent
> par le reseau local.
>
> ```text
>        +---------------------------+
>        |   MACHINE SERVEUR (LAN)   |
>        |  cesoc-server.exe :8000   |
>        |  cesoc_mvp.db (SQLite)    |
>        +-------------+-------------+
>                      | reseau local
>       +--------------+--------------+
>       |              |              |
>  +----v----+   +-----v----+   +-----v-----+
>  | client  |   | client   |   | admin-web |
>  | POSTE-01|   | POSTE-02 |   | navigateur|
>  +---------+   +----------+   +-----------+
> ```

### Étape 1 — Preparer la machine serveur

1. Choisir le PC qui fera office de serveur et lui donner une **IP fixe** (reservation
   DHCP sur le routeur, ou IP statique). Exemple retenu ici : `10.216.12.25`.
   > Sans IP fixe, l'adresse peut changer au redemarrage et tous les clients perdraient la connexion.
2. Copier le dossier `dist\cesoc-server\` sur cette machine, par exemple dans `C:\CESOC\server\`.

### Étape 2 — Configurer le `.env` du serveur

Ouvrir `C:\CESOC\server\_internal\.env` et verifier / ajuster :

```ini
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
# Autoriser la console admin web a appeler l'API (origine = URL ou le navigateur charge l'admin-web).
# Ajouter ici l'adresse depuis laquelle l'admin-web sera servi :
BACKEND_CORS_ORIGINS=http://10.216.12.25:5173,http://localhost:5173,http://127.0.0.1:5173
```

> Le client desktop n'a PAS besoin de CORS (ce n'est pas un navigateur). Seul l'admin-web l'exige.

### Étape 3 — Ouvrir le pare-feu de la machine serveur

En **administrateur** sur la machine serveur, autoriser le port de l'API (et celui de
l'admin-web si elle est servie depuis cette machine) :

```powershell
New-NetFirewallRule -DisplayName "CESOC Server" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
New-NetFirewallRule -DisplayName "CESOC Admin Web" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow
```

### Étape 4 — Lancer le serveur

Double-cliquer sur `cesoc-server.exe` (laisser la console ouverte), ou configurer le
demarrage au boot (voir Procedure B, Étape 4).

Verifier depuis un autre poste, dans un navigateur : `http://10.216.12.25:8000/health`
doit renvoyer `{"status":"ok"}`.

### Étape 5 — Configurer chaque poste CLIENT

Sur chaque poste, copier `dist\cesoc-client\` puis créer un fichier `.env` **à côté de
`cesoc-client.exe`** (et non dans `_internal\`) :

```ini
CLIENT_API_BASE_URL=http://10.216.12.25:8000/api/v1
CLIENT_DEFAULT_WORKSTATION=POSTE-01
```

> ⚠️ Le client lit **en priorité** le `.env` situé à côté de l'exécutable ; celui de
> `_internal\` n'est que la valeur par défaut embarquée au build.

### Étape 6 — Servir la console ADMIN WEB

L'admin-web est une appli React (Vite). **Attention : l'URL de l'API est figee au moment
du build** (`npm run build`). Il faut donc builder avec la bonne URL.

Sur la machine qui servira l'admin-web (souvent la machine serveur elle-meme) :

```powershell
cd admin-web
# 1. Definir l'URL de l'API AVANT le build (.env.production est prioritaire sur .env au build)
"VITE_API_BASE_URL=http://10.216.12.25:8000/api/v1" | Out-File -Encoding utf8 .env.production
# 2. Builder
npm install
npm run build
# 3. Servir le dossier dist\ produit (exemple avec un serveur statique simple)
npm run preview -- --host 0.0.0.0 --port 5173
```

Les administrateurs ouvrent alors `http://10.216.12.25:5173` dans leur navigateur.

> L'origine `http://10.216.12.25:5173` doit figurer dans `BACKEND_CORS_ORIGINS` du serveur (Étape 2),
> sinon le navigateur bloquera les appels a l'API.

### Étape 7 — Créer le compte administrateur

Sans compte de rôle `admin`, la console refusera toute connexion. Sur une machine disposant du
**code source et de Python** (typiquement la machine de développement), en pointant vers la même
base que le serveur :

```powershell
python -m server.scripts.create_admin --email admin@cesoc.local --password "UnMotDePasseSolide"
```

> ⚠️ Avec une base **SQLite**, le script doit être exécuté **sur la machine serveur**, dans le
> dossier contenant `cesoc_mvp.db` : la base est un simple fichier local, propre à cette machine.

---

## Résumé rapide

| Situation | Quoi faire |
|---|---|
| **Installation complète, pas à pas** | **Voir [docs/guide-installation.md](docs/guide-installation.md)** |
| Développement (machine dev) | `uvicorn` + `python -m client.app.main` |
| Machine cliente (même réseau) | Copier `dist\`, modifier `.env`, lancer les `.exe` |
| **Serveur sur machine dédiée (LAN)** | **Procedure C : IP fixe + pare-feu + CORS + `.env` clients/admin** |
| **Serveur sur une VM Linux** | **Voir le guide dédié : [docs/deploiement-serveur-linux.md](docs/deploiement-serveur-linux.md)** |
| Serveur au boot | Tâche planifiée Windows sur `cesoc-server.exe` |

---

## Regénérer les exécutables

Si tu modifies le code source et veux regénérer les `.exe` :

```powershell
cd c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app
.\build.ps1
```

Les nouveaux exécutables seront dans `dist\`.
