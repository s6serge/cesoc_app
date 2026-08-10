# Déploiement du serveur CESOC sur une VM Linux — Guide complet (vérifié)

Installation du **serveur CESOC** (API FastAPI + base PostgreSQL + console admin web via
Nginx) sur une **VM Linux (Ubuntu Server)**, pour que les **postes clients Windows**
(`cesoc-client.exe`) et la **console admin** y accèdent par le réseau.

> Les `.exe` du dossier `dist\` sont Windows uniquement. Sur Linux, le serveur tourne
> **depuis le code source Python** (FastAPI est multiplateforme).
>
> 📘 Pour le **parcours complet** (serveur + console + postes + recette de bout en bout),
> partez de [`guide-installation.md`](guide-installation.md). Le présent document est la
> référence détaillée de la partie serveur Linux : variantes, options et dépannage.

---

## 0. Conventions de ce guide

| Élément | Valeur retenue (à adapter) |
|---|---|
| OS de la VM | Ubuntu Server 24.04 LTS |
| IP de la VM | `10.216.10.38` |
| Dépôt Git | `https://github.com/s6serge/cesoc_app.git` |
| **Racine du projet sur le serveur** | **`/opt/cesoc_app`** (un seul chemin, partout) |
| Utilisateur système applicatif | `cesoc` |
| Base PostgreSQL | base `cesoc_print_db`, user `cesoc`, mdp `cesoc123` |
| Port de l'API | `8000` |
| Port de l'admin web (Nginx) | `80` |

> ⚠️ Remplacez `10.216.10.38` par l'IP réelle de votre VM **partout** dans ce document.
> ⚠️ `cesoc123` est un mot de passe d'exemple : mettez un mot de passe solide en production.

---

## 1. Réseau de la VM (important)

Configurez la carte réseau de la VM en **« Accès par pont / Bridged »** dans votre
hyperviseur, **avant** l'installation d'Ubuntu. Ainsi la VM reçoit automatiquement (DHCP)
une IP, une passerelle et un DNS valides sur votre réseau local.

> **Dans ce cas, aucune configuration Netplan n'est nécessaire.** (Ne configurez une IP
> statique que si votre réseau l'exige — une mauvaise passerelle/DNS casse l'accès internet.)

Vérifier que la VM a bien le réseau :

```bash
ip a                      # doit montrer une IP type 10.216.x.x
getent hosts github.com   # doit renvoyer une IP (DNS OK)
```

> Sur un réseau d'entreprise/école, `ping` est souvent bloqué : utilisez `getent` / `curl`
> pour tester, pas `ping`.

---

## 2. Mise à jour et paquets système

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y python3 python3-venv python3-pip git postgresql postgresql-contrib nginx ufw
```

> Note : `postgresql-contrib` (avec le tiret).

Vérifier les versions :

```bash
python3 --version    # doit afficher 3.12.x ou plus
psql --version
nginx -v
```

---

## 3. Créer la base PostgreSQL

Ouvrir l'invite PostgreSQL :

```bash
sudo -u postgres psql
```

Dans l'invite `postgres=#`, exécuter :

```sql
CREATE USER cesoc WITH PASSWORD 'cesoc123';
CREATE DATABASE cesoc_print_db OWNER cesoc;
GRANT ALL PRIVILEGES ON DATABASE cesoc_print_db TO cesoc;
\q
```

Tester la connexion (mêmes identifiants que ci-dessus — cohérence indispensable) :

```bash
psql "postgresql://cesoc:cesoc123@localhost:5432/cesoc_print_db"
```

Si l'invite `cesoc_print_db=>` s'ouvre, c'est bon → quitter avec `\q`.

---

## 4. Créer l'utilisateur système et le dossier de l'app

On évite de lancer l'API en root.

```bash
sudo adduser --system --group --home /opt/cesoc_app cesoc
sudo mkdir -p /opt/cesoc_app
sudo chown -R cesoc:cesoc /opt/cesoc_app
```

---

## 5. Récupérer le projet

### Option A — Git (si la VM a accès à internet)

```bash
sudo -u cesoc git clone https://github.com/s6serge/cesoc_app.git /opt/cesoc_app
```

### Option B — Copier depuis le PC Windows (si pas d'accès internet sur la VM)

Sur le **PC Windows** (PowerShell) :

```powershell
scp -r c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app\* backappli@10.216.10.38:/tmp/cesoc_app
```

Puis sur la VM :

```bash
sudo cp -r /tmp/cesoc_app/* /opt/cesoc_app/
sudo chown -R cesoc:cesoc /opt/cesoc_app
```

> Vérifier la présence des éléments clés :
> ```bash
> ls /opt/cesoc_app          # doit contenir : server/  admin-web/  pyproject.toml  requirements-server.txt  alembic.ini  .env.example
> ```

---

## 6. Installer le backend (sans PySide6)

```bash
cd /opt/cesoc_app
sudo -u cesoc python3 -m venv .venv
sudo -u cesoc .venv/bin/pip install --upgrade pip
sudo -u cesoc .venv/bin/pip install -r requirements-server.txt
```

> ⚠️ On installe **`requirements-server.txt`** (et PAS `requirements.txt`) : ce dernier
> contient **PySide6** (interface graphique du client desktop), inutile et très lourde sur
> un serveur.

---

## 7. Configurer le `.env` du serveur

```bash
cd /opt/cesoc_app
sudo -u cesoc cp .env.example .env
sudo -u cesoc nano .env
```

Modifier ces lignes (ajouter `SERVER_HOST/SERVER_PORT` si absentes) :

```ini
# Ecoute sur toutes les interfaces -> joignable depuis le LAN
SERVER_HOST=0.0.0.0
SERVER_PORT=8000

# Base PostgreSQL : pilote psycopg3 OBLIGATOIRE -> prefixe "+psycopg"
DATABASE_URL=postgresql+psycopg://cesoc:cesoc123@localhost:5432/cesoc_print_db

# Origine de la console admin web (voir section 11).
# Avec le Nginx-proxy de ce guide, le front est en meme origine -> cette ligne
# devient facultative. La laisser pour le mode "sans proxy".
BACKEND_CORS_ORIGINS=http://10.216.10.38,http://10.216.10.38:5173
```

> ⚠️ Le préfixe **`postgresql+psycopg://`** est indispensable. Une URL `postgresql://`
> simple fait échouer SQLAlchemy (il chercherait psycopg2, non installé).
>
> Le **client desktop** n'a pas besoin de CORS (ce n'est pas un navigateur) ; seul l'admin web l'exige.

---

## 8. Créer les tables de la base

Le code crée les tables automatiquement au premier démarrage (`init_db()` →
`Base.metadata.create_all()`), avec déjà le schéma final (`email`, `password_hash`).
**Pour une base neuve, démarrer le serveur (section 9) suffit — ne lancez PAS Alembic.**

> ❌ **Ne lancez PAS `alembic upgrade head` sur une base vierge.** L'unique migration
> existante (`20260424_rename_external_id_to_email`) **modifie** la table `users` au lieu de
> la créer (elle suppose une ancienne base SQLite) → sur une base neuve elle échoue avec
> `NoSuchTableError: users`.
>
> ❌ Ne lancez pas non plus `alembic revision --autogenerate` (créerait un doublon).

Optionnel — pour synchroniser l'état d'Alembic **après** que `init_db()` a créé les tables
(évite que la migration ne se rejoue plus tard), marquez la base comme déjà à jour, sans
exécuter la migration :

```bash
cd /opt/cesoc_app
sudo -u cesoc .venv/bin/python -m alembic stamp head
```

---

## 9. Test manuel (avant le service)

```bash
cd /opt/cesoc_app
sudo -u cesoc .venv/bin/python -m uvicorn server.app.main:app --host 0.0.0.0 --port 8000
```

Depuis le **PC Windows**, dans un navigateur :

- `http://10.216.10.38:8000/health` → doit renvoyer `{"status":"ok"}`
- `http://10.216.10.38:8000/docs` → documentation interactive de l'API

Si OK, arrêter avec `Ctrl + C` et passer au service (section 10).

> Ça marche en local sur la VM (`curl http://127.0.0.1:8000/health`) mais pas depuis
> Windows ? → pare-feu (section 12).

---

## 10. Service systemd (démarrage auto + redémarrage)

```bash
sudo nano /etc/systemd/system/cesoc-api.service
```

Contenu **corrigé** (module `server.app.main:app`, dossier `/opt/cesoc_app`) :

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

> ❌ Pièges évités : pas de dossier `backend/`, et le module n'est PAS `app.main:app`
> mais bien **`server.app.main:app`**.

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

## 11. Console admin web (Nginx)

### 11.1 Installer Node.js et builder le front

```bash
sudo apt install -y nodejs npm
cd /opt/cesoc_app/admin-web
sudo -u cesoc npm install
```

Créer le fichier d'environnement de build (Vite lit `.env.production` en mode build) :

```bash
sudo -u cesoc nano .env.production
```

Contenu (voir le choix d'URL ci-dessous) :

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
> ℹ️ **Priorité des fichiers `.env`** : en mode build, Vite charge `.env.production`
> **par-dessus** `.env`. Un `admin-web/.env` de développement laissé sur
> `http://127.0.0.1:8000/api/v1` n'a donc **aucun impact** sur le serveur : c'est bien la
> valeur de `.env.production` ci-dessus qui est compilée. Gardez le `127.0.0.1` en local,
> et l'IP du serveur uniquement dans `.env.production` sur la VM.

### 11.2 Publier le build et configurer Nginx (avec proxy /api — recommandé)

```bash
sudo mkdir -p /var/www/cesoc-admin
sudo cp -r /opt/cesoc_app/admin-web/dist/* /var/www/cesoc-admin/
sudo nano /etc/nginx/sites-available/cesoc-admin
```

Contenu — **ce proxy `/api/` évite tout problème de CORS** (front et API sur la même origine) :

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

> ❌ Pièges évités : pas de `Sudo Mkdir /etc/sites/enabled` (commande inexistante).
> Le dossier `/etc/nginx/sites-enabled` existe déjà ; on y crée juste le lien.

Tester depuis le PC Windows : `http://10.216.10.38`

### 11.3 Variante SANS proxy Nginx

Si vous ne voulez pas du proxy, le front doit viser l'API **avec le port** :

```ini
VITE_API_BASE_URL=http://10.216.10.38:8000/api/v1
```

…et dans ce cas il **faut** que `BACKEND_CORS_ORIGINS` (section 7) contienne l'origine du
front (`http://10.216.10.38`), puis `sudo systemctl restart cesoc-api`.

### 11.4 Créer le compte administrateur

La console admin exige un compte avec le rôle **`admin`**. Aucun n'est créé
automatiquement : il faut le créer une fois, sinon le login renverra
**« Identifiants invalides »**.

> ⚠️ Prérequis : les tables doivent déjà exister. Lancez donc cette commande **après** que
> l'API a démarré au moins une fois (section 9 ou service actif section 10).

Depuis la racine du projet (pour que le script lise le bon `.env` → la base PostgreSQL) :

```bash
cd /opt/cesoc_app
sudo -u cesoc .venv/bin/python -m server.scripts.create_admin \
    --email admin@cesoc.local --password "UnMotDePasseSolide"
```

> Si l'email existe déjà, le compte est **promu** au rôle `admin` et son mot de passe est
> mis à jour. Vérifier la création :
>
> ```bash
> sudo -u cesoc .venv/bin/python -c "from sqlalchemy import select; from server.app.db.session import SessionLocal; from server.app.models import User; db=SessionLocal();
> [print(u.email, u.role) for u in db.scalars(select(User).where(User.role=='admin'))] or print('Aucun admin')"
> ```

Connectez-vous ensuite sur `http://10.216.10.38` avec cet email et ce mot de passe.

---

## 12. Pare-feu (ufw)

```bash
sudo ufw allow OpenSSH        # ne pas se verrouiller dehors
sudo ufw allow 80/tcp         # admin web (Nginx)
sudo ufw allow 8000/tcp       # API (utile si acces direct sans proxy)
sudo ufw enable
sudo ufw status
```

---

## 13. Configurer les postes clients Windows

Sur chaque poste, créez ou éditez le fichier `.env` placé **à côté de `cesoc-client.exe`** :

```ini
CLIENT_API_BASE_URL=http://10.216.10.38:8000/api/v1
CLIENT_DEFAULT_WORKSTATION=POSTE-01
```

> ⚠️ Le client lit **en priorité** le `.env` situé à côté de l'exécutable ; celui de
> `_internal\` n'est que la valeur par défaut embarquée au moment du build. Modifier
> uniquement `_internal\.env` est sans effet si un `.env` existe à côté du `.exe`.
>
> Le client desktop appelle directement l'API sur le **port 8000** (il ne passe pas par
> Nginx) : ce port doit rester ouvert même avec le proxy de la section 11.
>
> Génération de l'exécutable : [`generer-executable-client.md`](generer-executable-client.md).

---

## 14. Sauvegarde de la base PostgreSQL

```bash
sudo mkdir -p /opt/cesoc_app/backups
sudo -u postgres pg_dump cesoc_print_db > /opt/cesoc_app/backups/cesoc_$(date +%F).sql
```

(Idéalement, planifier via `cron`.)

---

## 15. Mémo commandes

| Besoin | Commande |
|---|---|
| État de l'API | `sudo systemctl status cesoc-api` |
| Redémarrer l'API | `sudo systemctl restart cesoc-api` |
| Logs API en direct | `sudo journalctl -u cesoc-api -f` |
| Tester l'API en local | `curl http://127.0.0.1:8000/health` |
| Recharger Nginx | `sudo systemctl reload nginx` |
| Tester la conf Nginx | `sudo nginx -t` |
| Mettre à jour le code | `cd /opt/cesoc_app && sudo -u cesoc git pull && sudo systemctl restart cesoc-api` |
| Rebuild du front | `cd /opt/cesoc_app/admin-web && sudo -u cesoc npm run build && sudo cp -r dist/* /var/www/cesoc-admin/` |

---

## 16. Dépannage rapide

| Symptôme | Cause probable | Solution |
|---|---|---|
| Service `cesoc-api` ne démarre pas | Mauvais module / dossier | Vérifier `WorkingDirectory=/opt/cesoc_app` et `server.app.main:app` ; lire `journalctl -u cesoc-api -e` |
| `ModuleNotFoundError` / `psycopg2` | URL DB sans `+psycopg` | Utiliser `postgresql+psycopg://...` |
| `password authentication failed` | Identifiants DB incohérents | Aligner user/mdp/base entre PostgreSQL et `.env` |
| `/health` OK sur VM, KO depuis Windows | Pare-feu | `sudo ufw allow 8000/tcp` (et `80/tcp`) |
| Admin web : « Identifiants invalides » au login | Aucun compte `admin` en base | Créer l'admin (section 11.4) ; vérifier qu'on l'a créé dans **la base utilisée par le service** (même `.env`/`DATABASE_URL`) |
| Admin web : « Failed to fetch » au login | `VITE_API_BASE_URL` injoignable (mauvaise IP, ou `127.0.0.1` côté distant) | Mettre l'IP du serveur dans `.env.production` puis **rebuilder** ; vérifier que l'API tourne |
| Admin web : erreurs CORS | Front sans proxy + origine absente | Utiliser le proxy Nginx, ou ajouter l'origine à `BACKEND_CORS_ORIGINS` puis redémarrer l'API |
| Admin web : 404 sur `/api/...` | `VITE_API_BASE_URL` sans port et sans proxy | Ajouter le proxy Nginx, ou mettre `:8000` dans l'URL et **rebuilder** |
| `nginx -t` échoue | Erreur de conf / site par défaut | Corriger la conf ; `sudo rm -f /etc/nginx/sites-enabled/default` |
| Clone Git « could not resolve host » | DNS/réseau VM | Vérifier bridged+DHCP, ou utiliser `scp` (section 5 option B) |
| Client distant ne se connecte pas | `CLIENT_API_BASE_URL` sur `127.0.0.1` | Mettre l'IP de la VM |
