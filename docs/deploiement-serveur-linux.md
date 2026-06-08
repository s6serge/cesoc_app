# Déploiement du serveur CESOC sur une VM Linux — Guide complet (de zéro)

Ce guide décrit, étape par étape, comment installer et configurer le **serveur CESOC**
(l'API backend + la base de données) sur une **machine virtuelle Linux**, de manière à ce
que les **postes clients Windows** (`cesoc-client.exe`) et la **console admin web** y
accèdent via le réseau.

> Les exécutables Windows du dossier `dist\` ne fonctionnent PAS sous Linux.
> Sur Linux, le serveur tourne **depuis le code source Python** (FastAPI est multiplateforme).

---

## 0. Vue d'ensemble

```text
              +----------------------------------+
              |        VM LINUX (serveur)        |
              |  Ubuntu Server 24.04 LTS         |
              |  - API FastAPI (uvicorn) :8000   |
              |  - Base de donnees (SQLite ou    |
              |    PostgreSQL)                   |
              |  - (option) Nginx + admin-web    |
              +----------------+-----------------+
                               | reseau local (LAN)
            +------------------+------------------+
            |                  |                  |
      +-----v-----+      +-----v-----+      +-----v------+
      | POSTE-01  |      | POSTE-02  |      | admin-web  |
      | client    |      | client    |      | navigateur |
      | Windows   |      | Windows   |      |            |
      +-----------+      +-----------+      +------------+
```

**Hypothèses de ce guide** (à adapter à votre contexte) :

| Élément | Valeur d'exemple |
|---|---|
| OS de la VM | Ubuntu Server 24.04 LTS (64 bits) |
| IP fixe de la VM | `192.168.1.50` |
| Utilisateur Linux applicatif | `cesoc` |
| Dossier d'installation | `/opt/cesoc` |
| Port de l'API | `8000` |

> Remplacez `192.168.1.50` par l'IP réelle de votre VM partout dans ce document.

---

## 1. Créer la machine virtuelle

Avec votre hyperviseur (VirtualBox, VMware, Hyper-V, Proxmox…) :

1. Télécharger l'image **Ubuntu Server 24.04 LTS** : <https://ubuntu.com/download/server>
2. Créer une VM avec au minimum :
   - **2 vCPU**, **2 Go de RAM**, **20 Go de disque** (suffisant pour ce MVP)
   - **Carte réseau en mode « Pont / Bridged »** ⚠️
     > Le mode « Bridged » donne à la VM une IP sur votre réseau local, visible des
     > postes clients. Le mode « NAT » par défaut **isole** la VM et empêche les clients
     > de la joindre — à éviter.
3. Démarrer la VM sur l'ISO et suivre l'installateur Ubuntu :
   - Cocher **« Install OpenSSH server »** pour pouvoir administrer à distance.
   - Créer l'utilisateur administrateur (ex. `kevin`).

---

## 2. Premier accès et mise à jour

Depuis votre PC Windows, ouvrez un terminal (PowerShell) et connectez-vous en SSH :

```bash
ssh kevin@192.168.1.50
```

Mettez le système à jour :

```bash
sudo apt update && sudo apt upgrade -y
```

---

## 3. Donner une IP fixe à la VM

Indispensable : sans IP fixe, l'adresse peut changer au redémarrage et tous les clients
perdent la connexion.

> Le plus simple et le plus robuste : faire une **réservation DHCP** sur votre box/routeur
> (associer l'adresse MAC de la VM à une IP fixe). Si vous préférez configurer côté Linux,
> suivez ci-dessous.

Identifier l'interface réseau :

```bash
ip a
```

(Notez le nom, souvent `ens33`, `enp0s3` ou `eth0`.)

Éditer la configuration Netplan :

```bash
sudo nano /etc/netplan/50-cloud-init.yaml
```

Exemple de contenu (adapter le nom d'interface, l'IP et la passerelle) :

```yaml
network:
  version: 2
  ethernets:
    ens33:
      dhcp4: no
      addresses:
        - 192.168.1.50/24
      routes:
        - to: default
          via: 192.168.1.1
      nameservers:
        addresses: [192.168.1.1, 8.8.8.8]
```

Appliquer :

```bash
sudo netplan apply
```

Vérifier : `ip a` doit afficher `192.168.1.50`.

---

## 4. Installer les prérequis (Python, git)

Le projet exige **Python 3.12+**. Ubuntu 24.04 fournit Python 3.12 par défaut.

```bash
sudo apt install -y python3 python3-venv python3-pip git
python3 --version   # doit afficher 3.12.x ou plus
```

---

## 5. Récupérer le code du serveur sur la VM

Deux options.

### Option A — Cloner depuis un dépôt Git (recommandé)

```bash
sudo mkdir -p /opt/cesoc
sudo chown $USER:$USER /opt/cesoc
git clone <URL_DE_VOTRE_DEPOT> /opt/cesoc
```

### Option B — Copier les fichiers depuis le PC Windows (sans Git)

Depuis PowerShell sur votre PC Windows (`scp` est inclus dans Windows 10/11) :

```powershell
scp -r c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app kevin@192.168.1.50:/tmp/cesoc_app
```

Puis sur la VM :

```bash
sudo mkdir -p /opt/cesoc
sudo mv /tmp/cesoc_app/* /opt/cesoc/
```

> Vous n'avez besoin que des dossiers `server/`, `shared/` (s'il existe), des fichiers
> `pyproject.toml`, `requirements-server.txt`, `alembic.ini`, `server_entry.py` et `.env`.
> Les dossiers `client/`, `admin-web/node_modules/`, `.venv/`, `dist/`, `build/` sont inutiles
> sur le serveur (ne pas copier `.venv` : il est spécifique à Windows).

---

## 6. Créer l'environnement Python et installer les dépendances

```bash
cd /opt/cesoc
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements-server.txt
```

> On utilise `requirements-server.txt` (et non `requirements.txt`) pour **ne pas installer
> PySide6** — la lourde bibliothèque graphique du client desktop, inutile sur un serveur.

---

## 7. Configurer le fichier `.env` du serveur

```bash
nano /opt/cesoc/.env
```

Contenu minimal pour un serveur LAN :

```ini
APP_NAME=CESOC API
API_V1_PREFIX=/api/v1

# Le serveur ecoute sur toutes les interfaces -> joignable depuis le LAN
SERVER_HOST=0.0.0.0
SERVER_PORT=8000

# Base de donnees (voir section 8)
DATABASE_URL=sqlite:///./cesoc_mvp.db

DEFAULT_SESSION_LIMIT_MINUTES=60
DEFAULT_DAILY_PRINT_QUOTA=10
APP_TIMEZONE=America/New_York

# Origines autorisees pour la console admin web (navigateur).
# Mettre l'URL depuis laquelle l'admin-web est servi (voir section 12).
BACKEND_CORS_ORIGINS=http://192.168.1.50:5173,http://localhost:5173
```

> Le **client desktop** n'a pas besoin de CORS (ce n'est pas un navigateur).
> Seule la **console admin web** l'exige.

---

## 8. Choisir la base de données

### Option A — SQLite (le plus simple)

Rien à installer. Le fichier `cesoc_mvp.db` est créé automatiquement au premier démarrage
(`init_db()` crée les tables). Garder dans `.env` :

```ini
DATABASE_URL=sqlite:///./cesoc_mvp.db
```

> Convient à un petit parc. SQLite gère mal les écritures **simultanées** massives ;
> si beaucoup de postes écrivent en même temps, préférer PostgreSQL.

### Option B — PostgreSQL (recommandé pour un usage multi-postes)

Le projet inclut déjà le pilote `psycopg`. Installer PostgreSQL :

```bash
sudo apt install -y postgresql
sudo -u postgres psql -c "CREATE USER cesoc WITH PASSWORD 'motdepasse_solide';"
sudo -u postgres psql -c "CREATE DATABASE cesoc OWNER cesoc;"
```

Dans `.env`, remplacer la ligne `DATABASE_URL` par :

```ini
DATABASE_URL=postgresql+psycopg://cesoc:motdepasse_solide@localhost:5432/cesoc
```

Les tables seront créées automatiquement au démarrage. (Pour gérer les évolutions de schéma,
on peut aussi utiliser Alembic : `alembic upgrade head`.)

---

## 9. Test manuel du serveur

Toujours dans le venv activé :

```bash
cd /opt/cesoc
source .venv/bin/activate
uvicorn server.app.main:app --host 0.0.0.0 --port 8000
```

Depuis votre PC Windows, ouvrez dans un navigateur :

```text
http://192.168.1.50:8000/health
```

- Réponse attendue : `{"status":"ok"}`
- La doc interactive de l'API : `http://192.168.1.50:8000/docs`

Si ça marche, arrêter avec `Ctrl + C` et passer au service systemd (étape 10).

> Si la page ne répond pas depuis le PC Windows mais fonctionne en local sur la VM
> (`curl http://127.0.0.1:8000/health`), c'est le **pare-feu** — voir étape 11.

---

## 10. Lancer le serveur comme service (démarrage automatique)

On crée un **service systemd** : le serveur démarre au boot et redémarre en cas de plantage.

Créer un utilisateur applicatif dédié (sécurité) :

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin cesoc
sudo chown -R cesoc:cesoc /opt/cesoc
```

Créer le fichier de service :

```bash
sudo nano /etc/systemd/system/cesoc-server.service
```

Contenu :

```ini
[Unit]
Description=CESOC API Server
After=network.target postgresql.service

[Service]
Type=simple
User=cesoc
Group=cesoc
WorkingDirectory=/opt/cesoc
Environment="PATH=/opt/cesoc/.venv/bin"
ExecStart=/opt/cesoc/.venv/bin/uvicorn server.app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Activer et démarrer :

```bash
sudo systemctl daemon-reload
sudo systemctl enable cesoc-server
sudo systemctl start cesoc-server
sudo systemctl status cesoc-server     # doit afficher "active (running)"
```

Consulter les logs en direct :

```bash
journalctl -u cesoc-server -f
```

---

## 11. Ouvrir le pare-feu

Ubuntu utilise `ufw`. Autoriser SSH (pour ne pas se verrouiller dehors) puis l'API :

```bash
sudo ufw allow OpenSSH
sudo ufw allow 8000/tcp        # API
sudo ufw allow 5173/tcp        # admin-web (si servie depuis cette VM, voir section 12)
sudo ufw enable
sudo ufw status                # verifier les regles
```

---

## 12. Servir la console admin web

L'admin-web est une application React (Vite). **L'URL de l'API y est figée au moment du
build** (`VITE_API_BASE_URL`). Il faut donc builder avec la bonne URL.

### Builder (sur n'importe quelle machine avec Node.js, ou sur la VM)

Installer Node.js si besoin (sur la VM) :

```bash
sudo apt install -y nodejs npm
```

Builder :

```bash
cd /opt/cesoc/admin-web
echo "VITE_API_BASE_URL=http://192.168.1.50:8000/api/v1" > .env
npm install
npm run build          # genere le dossier dist/
```

### Servir le résultat

Option simple (serveur statique de Vite, pour tester) :

```bash
npm run preview -- --host 0.0.0.0 --port 5173
```

Option propre (Nginx) :

```bash
sudo apt install -y nginx
sudo cp -r /opt/cesoc/admin-web/dist/* /var/www/html/
# Nginx sert alors l'admin-web sur http://192.168.1.50/  (port 80)
sudo ufw allow 80/tcp
```

> ⚠️ Quelle que soit l'URL où l'admin-web est servi (`:5173` ou `:80`), cette origine
> **doit** figurer dans `BACKEND_CORS_ORIGINS` du serveur (étape 7), sinon le navigateur
> bloquera les appels à l'API. Après modification du `.env`, redémarrer le service :
> `sudo systemctl restart cesoc-server`.

---

## 13. Configurer les postes clients Windows

Sur chaque poste, dans `cesoc-client\_internal\.env` :

```ini
CLIENT_API_BASE_URL=http://192.168.1.50:8000/api/v1
```

Un modèle prêt existe déjà : `dist\cesoc-client\_internal\.env.machine-distante`
(à adapter avec l'IP de la VM, puis renommer en `.env`).

---

## 14. Sauvegarde de la base de données

### SQLite

Le fichier `/opt/cesoc/cesoc_mvp.db` contient toutes les données. Sauvegarde simple :

```bash
sudo cp /opt/cesoc/cesoc_mvp.db /opt/cesoc/backups/cesoc_mvp_$(date +%F).db
```

(Pensez à créer `/opt/cesoc/backups` et, idéalement, une tâche `cron`.)

### PostgreSQL

```bash
sudo -u postgres pg_dump cesoc > /opt/cesoc/backups/cesoc_$(date +%F).sql
```

---

## 15. Commandes utiles (mémo)

| Besoin | Commande |
|---|---|
| État du serveur | `sudo systemctl status cesoc-server` |
| Redémarrer le serveur | `sudo systemctl restart cesoc-server` |
| Arrêter le serveur | `sudo systemctl stop cesoc-server` |
| Voir les logs en direct | `journalctl -u cesoc-server -f` |
| Tester l'API en local | `curl http://127.0.0.1:8000/health` |
| Mettre à jour le code | `cd /opt/cesoc && git pull && sudo systemctl restart cesoc-server` |
| Voir les règles pare-feu | `sudo ufw status` |

---

## 16. Dépannage rapide

| Symptôme | Cause probable | Solution |
|---|---|---|
| `/health` OK sur la VM mais pas depuis Windows | Pare-feu ou réseau NAT | `sudo ufw allow 8000/tcp` ; vérifier carte réseau en mode Bridged |
| Le client distant ne se connecte pas | `CLIENT_API_BASE_URL` pointe sur `127.0.0.1` | Mettre l'IP de la VM dans le `.env` du client |
| Admin-web : erreurs CORS dans la console du navigateur | Origine absente de `BACKEND_CORS_ORIGINS` | Ajouter l'URL de l'admin-web, puis `systemctl restart cesoc-server` |
| Admin-web appelle la mauvaise API | `VITE_API_BASE_URL` mauvais au build | Corriger `.env` puis **rebuilder** (`npm run build`) |
| Le service ne démarre pas | Erreur Python / dépendance | `journalctl -u cesoc-server -e` pour lire l'erreur |
| L'IP de la VM a changé | Pas d'IP fixe | Réservation DHCP ou Netplan (étape 3) |
