# Guide d'installation CESOC — pas à pas

Ce guide déroule **l'installation complète du système CESOC**, de zéro jusqu'à un poste qui
ouvre une session : serveur, base de données, console d'administration, compte administrateur,
puis application des postes Windows.

Il s'adresse à **l'installateur**. Les usagers et les administrateurs fonctionnels utilisent le
[`guide-utilisateur.md`](guide-utilisateur.md).

| | |
|---|---|
| **Durée** | ~1 h pour la première installation complète |
| **Difficulté** | Copier-coller de commandes, aucune programmation |
| **Résultat** | Un serveur joignable sur le réseau + une console web + des postes clients opérationnels |

---

## Sommaire

- [Phase 0 — Comprendre ce qu'on installe](#phase-0--comprendre-ce-quon-installe)
- [Phase 1 — Préparer le serveur (VM Linux)](#phase-1--préparer-le-serveur-vm-linux)
- [Phase 2 — Installer l'API CESOC](#phase-2--installer-lapi-cesoc)
- [Phase 3 — Créer le compte administrateur](#phase-3--créer-le-compte-administrateur)
- [Phase 4 — Publier la console admin web](#phase-4--publier-la-console-admin-web)
- [Phase 5 — Ouvrir le pare-feu](#phase-5--ouvrir-le-pare-feu)
- [Phase 6 — Générer et déployer l'application des postes](#phase-6--générer-et-déployer-lapplication-des-postes)
- [Phase 7 — Recette de bout en bout](#phase-7--recette-de-bout-en-bout)
- [Annexe A — Installation de développement (une seule machine)](#annexe-a--installation-de-développement-une-seule-machine)
- [Annexe B — Variante serveur sous Windows](#annexe-b--variante-serveur-sous-windows)
- [Annexe C — Toutes les variables de configuration](#annexe-c--toutes-les-variables-de-configuration)
- [Annexe D — Exploitation courante](#annexe-d--exploitation-courante)

---

## Phase 0 — Comprendre ce qu'on installe

Le système comporte **trois briques** :

```text
   POSTES WINDOWS                    SERVEUR (VM Linux)              ADMINISTRATEURS
 ┌────────────────────┐          ┌──────────────────────────┐      ┌────────────────┐
 │ cesoc-client.exe   │──HTTP──▶ │ API FastAPI      :8000   │ ◀──┐ │  Navigateur    │
 │ (PySide6/pywin32)  │          │ PostgreSQL       :5432   │    │ │  console admin │
 │ session + quota    │          │ Nginx            :80     │────┘ └────────────────┘
 └────────────────────┘          └──────────────────────────┘
```

| Brique | Où elle tourne | Ce qu'on installe |
|---|---|---|
| **API + base** | 1 serveur (VM Ubuntu) | Code Python + PostgreSQL + service systemd |
| **Console admin** | Le même serveur | Build React servi par Nginx |
| **Client poste** | Chaque poste Windows | Dossier `cesoc-client\` avec son `.exe` |

> ⚠️ Les `.exe` du dossier `dist\` sont **Windows uniquement**. Sur Linux, le serveur tourne
> **depuis le code source Python** — c'est le mode recommandé et celui décrit ici.

### Conventions utilisées dans ce guide

| Élément | Valeur d'exemple (à adapter) |
|---|---|
| OS du serveur | Ubuntu Server 24.04 LTS |
| **IP du serveur** | **`10.216.10.38`** |
| Racine du projet sur le serveur | `/opt/cesoc_app` |
| Utilisateur système applicatif | `cesoc` |
| Base PostgreSQL | base `cesoc_print_db`, user `cesoc`, mot de passe `cesoc123` |
| Port de l'API | `8000` |
| Port de la console admin (Nginx) | `80` |

> ⚠️ Remplacez `10.216.10.38` par l'IP réelle de votre serveur **partout**.
> ⚠️ `cesoc123` est un mot de passe d'exemple : choisissez-en un solide en production.

### Prérequis

| Sur le serveur | Sur la machine de build Windows | Sur chaque poste |
|---|---|---|
| Ubuntu Server 22.04 / 24.04 | Windows 10 ou 11 | Windows 10 ou 11 |
| Python **3.12+** | Python **3.12+** (« Add python.exe to PATH » coché) | — |
| PostgreSQL 14+ | — | Microsoft Word si le poste doit l'ouvrir |
| Node.js 18+ et npm | — | Accès réseau vers le port 8000 du serveur |
| Accès `sudo` | Le code source du projet | — |

---

## Phase 1 — Préparer le serveur (VM Linux)

### 1.1 Réseau

Configurez la carte réseau de la VM en **« Accès par pont / Bridged »** dans l'hyperviseur,
**avant** d'installer Ubuntu : la VM reçoit alors une IP, une passerelle et un DNS valides par
DHCP. Aucune configuration Netplan n'est alors nécessaire.

Vérifier :

```bash
ip a                      # doit montrer une IP type 10.216.x.x
getent hosts github.com   # doit renvoyer une IP (DNS OK)
```

> Sur un réseau d'entreprise ou d'école, `ping` est souvent bloqué : testez avec `getent` ou
> `curl`, pas avec `ping`.

### 1.2 Paquets système

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y python3 python3-venv python3-pip git postgresql postgresql-contrib nginx ufw
```

Vérifier les versions :

```bash
python3 --version    # 3.12 ou plus
psql --version
nginx -v
```

### 1.3 Base de données PostgreSQL

```bash
sudo -u postgres psql
```

Dans l'invite `postgres=#` :

```sql
CREATE USER cesoc WITH PASSWORD 'cesoc123';
CREATE DATABASE cesoc_print_db OWNER cesoc;
GRANT ALL PRIVILEGES ON DATABASE cesoc_print_db TO cesoc;
\q
```

Tester la connexion avec **exactement** les mêmes identifiants :

```bash
psql "postgresql://cesoc:cesoc123@localhost:5432/cesoc_print_db"
```

L'invite `cesoc_print_db=>` doit s'ouvrir → quitter avec `\q`.

### 1.4 Utilisateur système et dossier applicatif

On évite de lancer l'API en `root` :

```bash
sudo adduser --system --group --home /opt/cesoc_app cesoc
sudo mkdir -p /opt/cesoc_app
sudo chown -R cesoc:cesoc /opt/cesoc_app
```

---

## Phase 2 — Installer l'API CESOC

### 2.1 Récupérer le code

**Option A — Git** (la VM a accès à internet) :

```bash
sudo -u cesoc git clone https://github.com/s6serge/cesoc_app.git /opt/cesoc_app
```

**Option B — Copie depuis le PC Windows** (pas d'internet sur la VM). Sur le PC, en PowerShell :

```powershell
scp -r c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app\* utilisateur@10.216.10.38:/tmp/cesoc_app
```

Puis sur la VM :

```bash
sudo cp -r /tmp/cesoc_app/* /opt/cesoc_app/
sudo chown -R cesoc:cesoc /opt/cesoc_app
```

Vérifier les éléments clés :

```bash
ls /opt/cesoc_app
# doit contenir : server/  admin-web/  pyproject.toml  requirements-server.txt  alembic.ini  .env.example
```

### 2.2 Environnement Python (sans PySide6)

```bash
cd /opt/cesoc_app
sudo -u cesoc python3 -m venv .venv
sudo -u cesoc .venv/bin/pip install --upgrade pip
sudo -u cesoc .venv/bin/pip install -r requirements-server.txt
```

> ⚠️ On installe **`requirements-server.txt`**, PAS `requirements.txt` : ce dernier contient
> **PySide6** et **pywin32** (interface du client Windows), inutiles et très lourds sur un serveur.

### 2.3 Fichier `.env` du serveur

```bash
cd /opt/cesoc_app
sudo -u cesoc cp .env.example .env
sudo -u cesoc nano .env
```

Les lignes qui comptent côté serveur :

```ini
# Ecoute sur toutes les interfaces -> joignable depuis le LAN
SERVER_HOST=0.0.0.0
SERVER_PORT=8000

# Base PostgreSQL : le prefixe "+psycopg" est OBLIGATOIRE
DATABASE_URL=postgresql+psycopg://cesoc:cesoc123@localhost:5432/cesoc_print_db

# Regles metier
DEFAULT_SESSION_LIMIT_MINUTES=60
DEFAULT_DAILY_PRINT_QUOTA=10
APP_TIMEZONE=America/New_York

# Origines autorisees pour la console web (facultatif avec le proxy Nginx de la phase 4)
BACKEND_CORS_ORIGINS=http://10.216.10.38,http://10.216.10.38:5173
```

> ⚠️ **`postgresql+psycopg://`** : sans le `+psycopg`, SQLAlchemy cherche `psycopg2` (non
> installé) et le démarrage échoue.
>
> ℹ️ `APP_TIMEZONE` définit ce qu'est « une journée » pour les quotas et les rapports.
>
> ℹ️ Le client desktop n'a **pas** besoin de CORS (ce n'est pas un navigateur) ; seule la
> console web l'exige.

La liste complète des variables est en [annexe C](#annexe-c--toutes-les-variables-de-configuration).

### 2.4 Création des tables

Les tables sont créées **automatiquement au premier démarrage** de l'API (`init_db()`), déjà au
schéma final. Au premier lancement, trois postes de démonstration sont insérés :
`POSTE-01`, `POSTE-02`, `POSTE-03` (emplacement « Accueil »). Aucun utilisateur n'est créé.

> ❌ **Ne lancez PAS `alembic upgrade head` sur une base vierge.** L'unique migration existante
> (`20260424_rename_external_id_to_email`) *modifie* la table `users` au lieu de la créer : sur
> une base neuve elle échoue avec `NoSuchTableError: users`.
>
> ❌ Ne lancez pas non plus `alembic revision --autogenerate` (créerait un doublon).

Optionnel — après le premier démarrage, marquer la base comme à jour pour qu'Alembic ne rejoue
jamais cette migration :

```bash
cd /opt/cesoc_app
sudo -u cesoc .venv/bin/python -m alembic stamp head
```

### 2.5 Test manuel avant le service

```bash
cd /opt/cesoc_app
sudo -u cesoc .venv/bin/python -m uvicorn server.app.main:app --host 0.0.0.0 --port 8000
```

Depuis un PC du réseau, dans un navigateur :

- `http://10.216.10.38:8000/health` → doit renvoyer `{"status":"ok"}`
- `http://10.216.10.38:8000/docs` → documentation interactive de l'API

Si c'est bon : `Ctrl + C` pour arrêter, puis passer au service.

> Ça marche en local (`curl http://127.0.0.1:8000/health`) mais pas depuis le réseau ?
> → pare-feu, voir la [phase 5](#phase-5--ouvrir-le-pare-feu).

### 2.6 Service systemd (démarrage automatique)

```bash
sudo nano /etc/systemd/system/cesoc-api.service
```

```ini
[Unit]
Description=CESOC Print System - API FastAPI
After=network.target postgresql.service

[Service]
User=cesoc
Group=cesoc
WorkingDirectory=/opt/cesoc_app
EnvironmentFile=/opt/cesoc_app/.env
ExecStart=/opt/cesoc_app/.venv/bin/python -m uvicorn server.app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

> ❌ Pièges classiques : le module est **`server.app.main:app`** (et non `app.main:app`), et le
> `WorkingDirectory` doit être la racine du projet.

Activer et démarrer :

```bash
sudo systemctl daemon-reload
sudo systemctl enable cesoc-api
sudo systemctl start cesoc-api
sudo systemctl status cesoc-api      # doit afficher "active (running)"
```

Logs en direct :

```bash
sudo journalctl -u cesoc-api -f
```

---

## Phase 3 — Créer le compte administrateur

**Étape indispensable.** Aucun compte administrateur n'existe par défaut : sans elle, la console
web répondra « Identifiants invalides » à chaque tentative.

> ⚠️ Prérequis : les tables doivent exister → l'API doit avoir démarré au moins une fois
> (phase 2.5 ou service actif).

Depuis la racine du projet, pour que le script lise le bon `.env` (donc la bonne base) :

```bash
cd /opt/cesoc_app
sudo -u cesoc .venv/bin/python -m server.scripts.create_admin \
    --email admin@cesoc.local \
    --password "UnMotDePasseSolide" \
    --first-name Admin --last-name CESOC
```

| Cas | Comportement |
|---|---|
| L'email n'existe pas | Le compte est **créé** avec le rôle `admin` |
| L'email existe déjà | Le compte est **promu** `admin`, réactivé, et son mot de passe **remplacé** |

Vérifier la présence d'au moins un admin :

```bash
cd /opt/cesoc_app
sudo -u cesoc .venv/bin/python -c "from sqlalchemy import select; from server.app.db.session import SessionLocal; from server.app.models import User; db=SessionLocal();
[print(u.email, u.role) for u in db.scalars(select(User).where(User.role=='admin'))] or print('Aucun admin')"
```

> ℹ️ Un compte **administrateur ne peut pas ouvrir de session sur un poste** (le client le
> refuse), et un compte **usager ne peut pas se connecter à la console**. Prévoyez donc un
> compte distinct si la même personne fait les deux.

---

## Phase 4 — Publier la console admin web

### 4.1 Builder le front

```bash
sudo apt install -y nodejs npm
cd /opt/cesoc_app/admin-web
sudo -u cesoc npm install
```

Créer le fichier lu au moment du build :

```bash
sudo -u cesoc nano .env.production
```

```ini
VITE_API_BASE_URL=http://10.216.10.38/api/v1
```

Builder :

```bash
sudo -u cesoc npm run build       # genere admin-web/dist/
```

> ⚠️ `VITE_API_BASE_URL` est **figée au moment du build**. Si vous la changez, il faut
> **rebuilder** (`npm run build`).
>
> ℹ️ En mode build, Vite charge `.env.production` **par-dessus** `.env`. Un `admin-web/.env` de
> développement resté sur `http://127.0.0.1:8000/api/v1` n'a donc aucun impact sur le serveur.

### 4.2 Servir le build avec Nginx (proxy `/api/` — recommandé)

```bash
sudo mkdir -p /var/www/cesoc-admin
sudo cp -r /opt/cesoc_app/admin-web/dist/* /var/www/cesoc-admin/
sudo nano /etc/nginx/sites-available/cesoc-admin
```

Le proxy `/api/` met le front et l'API sur **la même origine** : plus aucun problème de CORS.

```nginx
server {
    listen 80;
    server_name 10.216.10.38;

    root /var/www/cesoc-admin;
    index index.html;

    # Les appels /api/... sont transmis au backend FastAPI
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # L'application React (routes front)
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Activer le site et désactiver le site par défaut (qui occupe aussi le port 80) :

```bash
sudo ln -s /etc/nginx/sites-available/cesoc-admin /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t                 # doit afficher "syntax is ok" + "test is successful"
sudo systemctl reload nginx
```

Tester depuis un PC du réseau : `http://10.216.10.38` → la page **« Console admin »** doit
s'afficher, puis la connexion avec le compte de la phase 3 doit fonctionner.

### 4.3 Variante sans proxy Nginx

Le front doit alors viser l'API **avec son port**, et l'origine du front doit être autorisée :

```ini
# admin-web/.env.production
VITE_API_BASE_URL=http://10.216.10.38:8000/api/v1
```

```ini
# /opt/cesoc_app/.env
BACKEND_CORS_ORIGINS=http://10.216.10.38
```

Puis `npm run build` **et** `sudo systemctl restart cesoc-api`.

---

## Phase 5 — Ouvrir le pare-feu

```bash
sudo ufw allow OpenSSH        # ne pas se verrouiller dehors
sudo ufw allow 80/tcp         # console admin (Nginx)
sudo ufw allow 8000/tcp       # API (indispensable : les postes s'y connectent directement)
sudo ufw enable
sudo ufw status
```

> Le port **8000 doit rester ouvert** même avec le proxy Nginx : les postes Windows appellent
> l'API directement, ils ne passent pas par Nginx.

---

## Phase 6 — Générer et déployer l'application des postes

À faire sur une **machine de développement Windows** (le client utilise PySide6 et pywin32, tous
deux propres à Windows). Détails et dépannage : [`generer-executable-client.md`](generer-executable-client.md).

### 6.1 Préparer l'environnement de build

```powershell
cd c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt
pip install pyinstaller
```

> Erreur « l'exécution de scripts est désactivée » ?
> `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` puis réessayez.

### 6.2 Pointer vers le serveur AVANT le build

Le build **embarque le `.env` du projet** comme configuration par défaut. Éditez
`cesoc_app\.env` :

```ini
CLIENT_API_BASE_URL=http://10.216.10.38:8000/api/v1
CLIENT_DEFAULT_WORKSTATION=POSTE-01
```

Vérifier :

```powershell
Get-Content .\.env | Select-String CLIENT_API_BASE_URL
```

### 6.3 Générer l'exécutable

```powershell
pyinstaller cesoc-client.spec --clean --noconfirm
```

Résultat (1 à 3 minutes) :

```text
dist\cesoc-client\
├── cesoc-client.exe
└── _internal\          (bibliotheques + .env embarque)
```

Le `.exe` et le dossier `_internal\` vont **toujours ensemble**.

### 6.4 Déclarer les postes dans la console

Avant de déployer, créez dans la console web (**Postes → Ajouter un poste**) un poste par
ordinateur : `POSTE-01`, `POSTE-02`, … Un poste inconnu ou désactivé refuse les connexions.

### 6.5 Installer sur chaque poste

1. Copier **tout le dossier** `dist\cesoc-client\` sur le poste (clé USB, partage réseau…),
   par exemple dans `C:\CESOC\client\`.
2. Si le poste doit utiliser une autre adresse serveur ou un autre nom de poste **sans
   rebuilder**, créez un fichier `.env` **à côté de `cesoc-client.exe`** :

   ```ini
   CLIENT_API_BASE_URL=http://10.216.10.38:8000/api/v1
   CLIENT_DEFAULT_WORKSTATION=POSTE-02
   ```

   > ⚠️ Le `.env` qui gagne est celui **à côté du `.exe`**. Celui de `_internal\` n'est qu'une
   > valeur par défaut embarquée au build.
3. Lancer `cesoc-client.exe` : l'écran plein écran « Bienvenue au poste d'accueil » s'affiche.
4. (Optionnel) Créer un raccourci sur le Bureau, ou placer un raccourci dans
   `shell:startup` pour un démarrage automatique à l'ouverture de session Windows.

> ℹ️ **Mode kiosque** : par défaut (`CLIENT_LOGIN_KIOSK_ENABLED=true`) l'écran de connexion est
> plein écran, sans bordure et au premier plan. Le bouton **« Quitter »** de cet écran demande
> confirmation puis **ferme la session Windows du poste**. Pour un poste de test, passez
> `CLIENT_LOGIN_KIOSK_ENABLED=false`.

---

## Phase 7 — Recette de bout en bout

À dérouler dans l'ordre après l'installation. Tout doit passer avant la mise en service.

| # | Vérification | Attendu |
|---|---|---|
| 1 | `sudo systemctl status cesoc-api` | `active (running)` |
| 2 | `curl http://127.0.0.1:8000/health` sur le serveur | `{"status":"ok"}` |
| 3 | `http://10.216.10.38:8000/health` depuis un PC du réseau | `{"status":"ok"}` |
| 4 | `http://10.216.10.38` depuis un PC du réseau | Page « Console admin » |
| 5 | Connexion à la console avec le compte admin | Le Dashboard s'affiche |
| 6 | Console → **Postes** | Les postes attendus sont présents et **actifs** |
| 7 | Sur un poste : lancer `cesoc-client.exe` | Écran d'accueil, « Postes disponibles » > 0 |
| 8 | Sur le poste : créer un compte puis ouvrir une session | Le panneau de session s'ancre à droite |
| 9 | Console → **Dashboard** | La session apparaît dans « Sessions actives » |
| 10 | Sur le poste : imprimer une page | Message d'autorisation, quota décrémenté |
| 11 | Imprimer au-delà de 10 pages | Impression **bloquée**, visible dans le Dashboard |
| 12 | Console → **Clients** → *Accorder des pages* | Le quota du jour remonte sur le poste (bouton **Actualiser**) |
| 13 | Sur le poste : **Terminer** la session | Retour à l'écran de connexion |
| 14 | Console → **Rapports** → *Exporter en CSV* | Fichier CSV téléchargé et lisible dans Excel |
| 15 | Redémarrer le serveur (`sudo reboot`), refaire 1–4 | Tout repart tout seul |

---

## Annexe A — Installation de développement (une seule machine)

Pour tester ou développer sur un seul PC Windows, sans VM ni PostgreSQL (la base par défaut est
un fichier SQLite `cesoc_mvp.db`).

```powershell
cd c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app

# 1. Environnement + dependances (client + serveur)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e .

# 2. Configuration
Copy-Item .env.example .env

# 3. API (terminal 1)
python -m uvicorn server.app.main:app --reload

# 4. Compte administrateur (terminal 2, apres le premier demarrage de l'API)
python -m server.scripts.create_admin --email admin@cesoc.local --password "admin123"

# 5. Client desktop (terminal 2)
python -m client.app.main

# 6. Console admin (terminal 3)
cd admin-web
npm install
npm run dev
```

Adresses locales :

| Service | URL |
|---|---|
| API | `http://127.0.0.1:8000` |
| Swagger | `http://127.0.0.1:8000/docs` |
| Console admin (dev) | `http://localhost:5173` |

Un script de bootstrap fait les étapes 1 et 2 :

```powershell
powershell -ExecutionPolicy Bypass -File .\infra\scripts\bootstrap.ps1
.\infra\scripts\start-api.ps1
```

> ℹ️ En développement, `admin-web/.env` doit contenir
> `VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1`, et l'origine `http://localhost:5173` est
> déjà autorisée par défaut dans `BACKEND_CORS_ORIGINS`.

---

## Annexe B — Variante serveur sous Windows

Possible pour une petite installation, mais **moins robuste** que la VM Linux (pas de service
géré, base SQLite par défaut). Procédure détaillée : [`DEPLOYMENT.md`](../DEPLOYMENT.md).

Points de vigilance spécifiques :

1. Donner une **IP fixe** au PC serveur (réservation DHCP ou IP statique).
2. Générer `cesoc-server.exe` (`.\build.ps1`) et copier `dist\cesoc-server\` sur ce PC.
3. Dans `cesoc-server\_internal\.env` : `SERVER_HOST=0.0.0.0`, `SERVER_PORT=8000`, et
   `BACKEND_CORS_ORIGINS` contenant l'origine de la console web.
4. Ouvrir le pare-feu Windows, en administrateur :
   ```powershell
   New-NetFirewallRule -DisplayName "CESOC Server" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
   ```
5. **Créer le compte administrateur** — l'exécutable ne le fait pas. Il faut le code source et
   un environnement Python sur cette machine :
   ```powershell
   python -m server.scripts.create_admin --email admin@cesoc.local --password "UnMotDePasseSolide"
   ```
   > Sans cette étape, la console web restera inaccessible.
6. Démarrage automatique au boot via une tâche planifiée :
   ```powershell
   $action  = New-ScheduledTaskAction -Execute "C:\CESOC\server\cesoc-server.exe"
   $trigger = New-ScheduledTaskTrigger -AtStartup
   Register-ScheduledTask -TaskName "CESOC Server" -Action $action -Trigger $trigger -RunLevel Highest -Force
   ```

---

## Annexe C — Toutes les variables de configuration

### Serveur — `cesoc_app/.env`

| Variable | Défaut | Rôle |
|---|---|---|
| `APP_NAME` | `CESOC API` | Titre affiché dans Swagger |
| `API_V1_PREFIX` | `/api/v1` | Préfixe de toutes les routes |
| `SERVER_HOST` | `0.0.0.0` | Interface d'écoute (`0.0.0.0` = accessible du LAN) |
| `SERVER_PORT` | `8000` | Port de l'API |
| `DATABASE_URL` | `sqlite:///./cesoc_mvp.db` | Base ; PostgreSQL → `postgresql+psycopg://user:mdp@hote:5432/base` |
| `DEFAULT_SESSION_LIMIT_MINUTES` | `60` | Durée de session de référence |
| `DEFAULT_DAILY_PRINT_QUOTA` | `10` | Pages autorisées par usager et par jour |
| `APP_TIMEZONE` | `America/New_York` | Fuseau définissant « la journée » (quotas, rapports) |
| `BACKEND_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Origines autorisées pour la console web, séparées par des virgules |

> `SERVER_HOST` / `SERVER_PORT` sont utilisés par `cesoc-server.exe` (`server_entry.py`). En
> lancement `uvicorn` manuel ou systemd, ce sont les options `--host` / `--port` qui décident.

### Client desktop — `.env` à côté de `cesoc-client.exe`

| Variable | Défaut | Rôle |
|---|---|---|
| `CLIENT_APP_NAME` | `CESOC Desktop` | Titre de la fenêtre |
| `CLIENT_API_BASE_URL` | `http://127.0.0.1:8000/api/v1` | **Adresse de l'API** — à adapter sur chaque poste |
| `CLIENT_DEFAULT_WORKSTATION` | `POSTE-01` | Poste présélectionné dans la liste |
| `CLIENT_SESSION_LIMIT_MINUTES` | `60` | Durée de session appliquée par le poste |
| `CLIENT_SESSION_WARNING_MINUTES` | `15,5,1` | Minutes restantes déclenchant une alerte |
| `CLIENT_LOGIN_KIOSK_ENABLED` | `true` | Écran de connexion plein écran, sans bordure, au premier plan |
| `CLIENT_BROWSER_HOME_URL` | `https://www.google.com` | Page d'accueil du navigateur ouvert par CESOC |
| `CLIENT_WORD_EXECUTABLE` | `winword.exe` | Exécutable Word lancé par CESOC |
| `CLIENT_WORKSPACE_ROOT` | `…\Documents\CESOC Sessions` | Racine des dossiers de travail (vide = valeur par défaut) |
| `CLIENT_PRINT_MONITOR_ENABLED` | `true` | Surveillance des impressions Windows |
| `CLIENT_PRINT_MONITOR_INTERVAL_MS` | `250` | Fréquence de scrutation du spooler |

### Console admin — `admin-web/.env.production` (build)

| Variable | Exemple | Rôle |
|---|---|---|
| `VITE_API_BASE_URL` | `http://10.216.10.38/api/v1` | Adresse de l'API, **figée au build** |

---

## Annexe D — Exploitation courante

| Besoin | Commande |
|---|---|
| État de l'API | `sudo systemctl status cesoc-api` |
| Redémarrer l'API | `sudo systemctl restart cesoc-api` |
| Logs en direct | `sudo journalctl -u cesoc-api -f` |
| Tester l'API en local | `curl http://127.0.0.1:8000/health` |
| Tester la conf Nginx | `sudo nginx -t` |
| Recharger Nginx | `sudo systemctl reload nginx` |
| Mettre à jour le code | `cd /opt/cesoc_app && sudo -u cesoc git pull && sudo systemctl restart cesoc-api` |
| Rebuild de la console | `cd /opt/cesoc_app/admin-web && sudo -u cesoc npm run build && sudo cp -r dist/* /var/www/cesoc-admin/` |
| Sauvegarde de la base | `sudo -u postgres pg_dump cesoc_print_db > /opt/cesoc_app/backups/cesoc_$(date +%F).sql` |
| Ajouter un administrateur | `cd /opt/cesoc_app && sudo -u cesoc .venv/bin/python -m server.scripts.create_admin --email … --password …` |

### Dépannage express

| Symptôme | Cause probable | Solution |
|---|---|---|
| Le service ne démarre pas | Mauvais module ou dossier | `WorkingDirectory=/opt/cesoc_app` + `server.app.main:app` ; lire `journalctl -u cesoc-api -e` |
| `ModuleNotFoundError: psycopg2` | URL de base sans `+psycopg` | Utiliser `postgresql+psycopg://…` |
| `password authentication failed` | Identifiants incohérents | Aligner user / mot de passe / base entre PostgreSQL et `.env` |
| `/health` OK sur la VM, KO depuis le réseau | Pare-feu | `sudo ufw allow 8000/tcp` (et `80/tcp`) |
| Console : « Identifiants invalides » | Aucun compte `admin` dans **la base utilisée par le service** | Refaire la [phase 3](#phase-3--créer-le-compte-administrateur) |
| Console : « Accès réservé aux administrateurs » | Compte de rôle `user` | Utiliser un compte admin |
| Console : « Failed to fetch » | `VITE_API_BASE_URL` injoignable | Corriger `.env.production` puis **rebuilder** ; vérifier que l'API tourne |
| Console : erreurs CORS | Front sans proxy et origine non déclarée | Utiliser le proxy Nginx, ou compléter `BACKEND_CORS_ORIGINS` puis redémarrer l'API |
| Poste : « Impossible de joindre l'API CESOC » | Mauvaise IP, serveur arrêté, pare-feu | Tester `http://IP:8000/health` depuis le poste |
| Poste : « Poste introuvable ou inactif » | Poste absent ou désactivé | Console → **Postes** : créer / réactiver le poste |
| Poste : « Ce compte n'est pas autorisé sur ce poste » | Compte admin utilisé sur un poste | Utiliser un compte usager |
| Poste : le client vise `127.0.0.1` | `.env` non ajusté | Corriger le `.env` **à côté du `.exe`** puis relancer |

---

## Documents liés

| Document | Contenu |
|---|---|
| [`guide-utilisateur.md`](guide-utilisateur.md) | Utilisation quotidienne (usagers et administrateurs) |
| [`deploiement-serveur-linux.md`](deploiement-serveur-linux.md) | Déploiement Linux détaillé, variantes et dépannage complet |
| [`generer-executable-client.md`](generer-executable-client.md) | Génération de `cesoc-client.exe` de A à Z |
| [`documentation-technique.md`](documentation-technique.md) | Référence technique : API, modèle de données, règles métier |
| [`DEPLOYMENT.md`](../DEPLOYMENT.md) | Variantes de déploiement Windows |
| [`architecture.md`](architecture.md) | Découpage en couches du code |
