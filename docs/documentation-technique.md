# Documentation technique — Application CESOC

Documentation de référence de l'application **CESOC** : plateforme de gestion des postes
informatiques clients sur Windows (contrôle des sessions et des quotas d'impression).

Ce document couvre les **trois composants** du système et leurs interactions :

| Composant | Rôle | Techno |
|---|---|---|
| **Serveur** (`server/`) | API centrale, logique métier, base de données | Python 3.12, FastAPI, SQLAlchemy |
| **Client desktop** (`client/`) | Application sur les postes Windows (session usager + surveillance impression) | Python 3.12, PySide6 (Qt), pywin32 |
| **Console admin web** (`admin-web/`) | Tableau de bord d'administration | React 18, Vite |

> Documents complémentaires : [`architecture.md`](architecture.md), [`guide-utilisateur.md`](guide-utilisateur.md),
> [`deploiement-serveur-linux.md`](deploiement-serveur-linux.md), [`generer-executable-client.md`](generer-executable-client.md),
> [`DEPLOYMENT.md`](../DEPLOYMENT.md).

---

## 1. Vue d'ensemble

```
┌────────────────────────┐         HTTP/JSON          ┌───────────────────────────┐
│  Client desktop Windows │  ───────────────────────▶  │      Serveur FastAPI       │
│  (cesoc-client.exe)     │  ◀───────────────────────  │      /api/v1/...           │
│  PySide6 + pywin32      │                            │                           │
└────────────────────────┘                            │  Services métier          │
                                                       │  Repositories             │
┌────────────────────────┐         HTTP/JSON          │  SQLAlchemy ORM           │
│  Console admin web      │  ───────────────────────▶  │                           │
│  (React / Vite)         │  ◀───────────────────────  └────────────┬──────────────┘
└────────────────────────┘                                          │
                                                          ┌─────────▼──────────┐
                                                          │  Base de données   │
                                                          │  SQLite (défaut)   │
                                                          │  ou PostgreSQL     │
                                                          └────────────────────┘
```

**Principes clés du MVP**
- Architecture en couches côté serveur : `api` → `services` → `repositories` → `models`.
- Pas de jeton d'authentification (JWT) : l'authentification est *stateless* et vérifiée à
  chaque appel (usage local/réseau interne). L'admin web mémorise juste l'utilisateur connecté
  dans `localStorage`.
- Identifiant utilisateur = **email**. Mots de passe hachés en **PBKDF2-SHA256**.
- Quota d'impression **quotidien** par utilisateur (défaut 10 pages), extensible via crédits
  manuels accordés par un admin.
- Durée de session limitée (défaut 60 min) avec alertes et fermeture automatique côté client.

---

## 2. Serveur (`server/`)

### 2.1 Stack et dépendances

Défini dans [`pyproject.toml`](../pyproject.toml) / [`requirements-server.txt`](../requirements-server.txt) :

- **FastAPI** ≥ 0.115 — framework API
- **SQLAlchemy** ≥ 2.0 — ORM
- **Alembic** ≥ 1.14 — migrations
- **pydantic-settings** — configuration via `.env`
- **uvicorn** — serveur ASGI
- **psycopg[binary]** — pilote PostgreSQL (optionnel)

> Le serveur n'utilise **ni** PySide6 **ni** pywin32 (dépendances du client Windows uniquement).

### 2.2 Arborescence

```
server/
├── app/
│   ├── main.py                 # Création de l'app FastAPI, CORS, lifespan, /health
│   ├── api/
│   │   ├── deps/db.py          # Dépendance get_db (session SQLAlchemy)
│   │   └── v1/
│   │       ├── router.py       # Agrège tous les routeurs v1
│   │       ├── auth.py         # /auth/*
│   │       ├── sessions.py     # /sessions/*
│   │       ├── prints.py       # /prints/*
│   │       ├── reports.py      # /reports/*
│   │       ├── users.py        # /catalog/*
│   │       └── admin.py        # /admin/*
│   ├── core/
│   │   ├── config.py           # Settings (pydantic)
│   │   ├── security.py         # Hachage PBKDF2 des mots de passe
│   │   └── time.py             # Gestion fuseau horaire / bornes de journée
│   ├── db/
│   │   ├── base.py             # Base déclarative
│   │   ├── session.py          # engine + SessionLocal + get_db
│   │   └── init_db.py          # Création tables + migrations légères + seed postes
│   ├── models/                 # Modèles ORM (User, Workstation, UserSession, PrintJob, PrintCredit)
│   ├── schemas/                # Schémas Pydantic (I/O API)
│   ├── repositories/           # Accès données (requêtes SQLAlchemy)
│   └── services/               # Logique métier
├── alembic/                    # Migrations Alembic
└── scripts/create_admin.py     # CLI de création/promotion d'admin
```

### 2.3 Configuration (`core/config.py`)

Variables lues depuis `.env` (préfixe non requis, insensibles à la casse) :

| Variable | Défaut | Rôle |
|---|---|---|
| `APP_NAME` | `CESOC API` | Titre de l'API |
| `API_V1_PREFIX` | `/api/v1` | Préfixe des routes |
| `SERVER_HOST` | `0.0.0.0` | Hôte d'écoute (build packagé) |
| `SERVER_PORT` | `8000` | Port |
| `DATABASE_URL` | `sqlite:///./cesoc_mvp.db` | Chaîne de connexion |
| `DEFAULT_SESSION_LIMIT_MINUTES` | `60` | Info (durée appliquée surtout côté client) |
| `DEFAULT_DAILY_PRINT_QUOTA` | `10` | Quota de pages/jour/utilisateur |
| `APP_TIMEZONE` | `America/New_York` | Fuseau pour le calcul des « journées » |
| `BACKEND_CORS_ORIGINS` | `localhost:5173,127.0.0.1:5173` | Origines CORS autorisées (séparées par virgule) |

Les settings sont mis en cache via `@lru_cache` (`get_settings()`).

### 2.4 Modèle de données

Cinq tables. Horodatages stockés en **UTC naïf** pour les sessions, et en **heure locale**
pour les impressions/crédits (voir §2.5).

```
users                          workstations
───────────────                ───────────────
id          PK                 id          PK
email       UNIQUE, index      name        UNIQUE, index
first_name                     location     (défaut "Accueil")
last_name                      is_active
password_hash                  created_at
role        (user|admin)          │
is_active                          │
created_at                         │
   │  │  │                         │
   │  │  └──────────────┐          │
   │  └──────┐          │          │
   ▼         ▼          ▼          ▼
user_sessions      print_jobs           print_credits
──────────────     ──────────────       ──────────────
id       PK        id        PK          id          PK
user_id  FK        user_id   FK          user_id     FK
workstation_id FK  workstation_id FK     pages
status             pages                 reason
started_at         status (allowed|      granted_for (date, index)
ended_at            blocked)             created_at
duration_minutes   blocked_reason
                   printer_name
                   document_name
                   spool_job_id  index
                   printed_at    index
```

**Détails des modèles** (`server/app/models/`) :

- **User** — `role` ∈ {`user`, `admin`}. Relations : `sessions`, `print_jobs`, `print_credits`.
- **Workstation** — poste physique (nom unique type `POSTE-01`).
- **UserSession** — `status` ∈ {`active`, `closed`}. `duration_minutes` calculé à la fermeture.
- **PrintJob** — trace d'impression. `status` ∈ {`allowed`, `blocked`}. Les champs
  `printer_name`, `document_name`, `spool_job_id` servent au suivi des jobs observés sur le
  spooler Windows (dédoublonnage par `spool_job_id`).
- **PrintCredit** — ajout manuel de pages par un admin pour une **journée précise**
  (`granted_for`).

### 2.5 Gestion du temps (`core/time.py`)

Point sensible du système. Deux conventions cohabitent :

- **Sessions** : horodatées en **UTC naïf** (`get_utc_now_naive`). Les agrégats journaliers
  convertissent la date locale demandée en bornes UTC (`get_utc_naive_bounds_for_local_date`).
- **Impressions & crédits** : horodatés en **heure locale** (`get_local_now`,
  `get_local_today`). Les agrégats utilisent les bornes locales (`get_local_day_bounds`).

Le fuseau applicatif provient de `APP_TIMEZONE`. Cela permet de définir la notion de
« journée » (pour les quotas et rapports) indépendamment du fuseau serveur.

### 2.6 Sécurité (`core/security.py`)

- Hachage **PBKDF2-HMAC-SHA256**, 100 000 itérations, sel aléatoire de 16 octets.
- Format stocké : `pbkdf2_sha256$<itérations>$<sel>$<digest>`.
- Vérification en temps constant (`hmac.compare_digest`).
- **Pas de JWT / session serveur** : chaque requête sensible revalide email + mot de passe.

### 2.7 Initialisation & migrations (`db/init_db.py`)

Exécuté au démarrage via le `lifespan` FastAPI (`main.py`) :

1. `Base.metadata.create_all()` — crée les tables manquantes.
2. **Migrations légères idempotentes** (compatibilité bases anciennes) :
   - `_ensure_user_schema_compatibility` — renomme `external_id`→`email`, ajoute `password_hash`.
   - `_ensure_print_job_schema_compatibility` — ajoute `printer_name`, `document_name`, `spool_job_id`.
3. `_remove_demo_users` — supprime les anciens comptes de démo (`CLI-001`, `CLI-002`, `ADM-001`).
4. **Seed** de 3 postes par défaut (`POSTE-01/02/03`) si aucun poste n'existe.

Une **migration Alembic** formelle existe aussi :
[`20260424_rename_external_id_to_email.py`](../server/alembic/versions/20260424_rename_external_id_to_email.py).

**Création d'un administrateur** (`server/scripts/create_admin.py`) :

```powershell
python -m server.scripts.create_admin --email admin@cesoc.local `
    --first-name Admin --last-name CESOC --password "MotDePasseFort"
```

Si l'email existe, le compte est promu `admin` et son mot de passe mis à jour.

### 2.8 Référence complète de l'API

Base : `http://<hôte>:8000/api/v1`. Documentation interactive : `/docs` (Swagger).
`GET /health` → `{"status": "ok"}` (hors préfixe v1).

#### Authentification — `/auth`

| Méthode | Chemin | Corps | Réponse | Description |
|---|---|---|---|---|
| POST | `/auth/register` | `email, first_name, last_name, password` | `201` message + `user` | Inscription d'un client (rôle `user`). `409` si email existe. |
| POST | `/auth/login` | `email, password, workstation_name` | message + `user` + `session` | Connexion + ouverture (ou réutilisation) de session sur un poste. |
| POST | `/auth/admin/login` | `email, password` | message + `user` | Connexion admin (sans ouverture de session). `403` si non-admin. |
| POST | `/auth/change-password` | `email, current_password, new_password` | message | Changement de mot de passe par l'utilisateur. |

Codes d'erreur : `404` utilisateur/poste introuvable ou inactif, `401` mot de passe invalide,
`400` nouveau mot de passe identique à l'ancien.

**Règle login** : si une session `active` existe déjà pour l'utilisateur, elle est réutilisée
au lieu d'en créer une nouvelle (`login_user`).

#### Sessions — `/sessions`

| Méthode | Chemin | Réponse | Description |
|---|---|---|---|
| GET | `/sessions/active` | `[SessionResponse]` | Liste des sessions ouvertes (avec user + poste). |
| POST | `/sessions/{session_id}/close` | `SessionCloseResponse` | Ferme une session. `404` si introuvable. Idempotent si déjà fermée. |

À la fermeture : `duration_minutes = max(1, (ended_at - started_at) en minutes)`.

#### Impressions — `/prints`

| Méthode | Chemin | Corps / Params | Description |
|---|---|---|---|
| GET | `/prints/quota` | `?email=` | Retourne `daily_quota`, `pages_used_today`, `remaining_quota`. |
| POST | `/prints` | `email, workstation_name, pages` (1–50) | Impression manuelle : autorise/bloque selon quota. |
| POST | `/prints/observe` | `email, workstation_name, pages, printer_name?, document_name?, spool_job_id?, total_pages_seen?` | Journalise un job **détecté** sur le spooler Windows et indique s'il doit être bloqué. |

Réponse `PrintResponse` : `allowed`, `pages_requested`, `pages_used_today`, `remaining_quota`, `message`.

**Logique quota** (`services/print_service.py`) :
```
quota_total   = DEFAULT_DAILY_PRINT_QUOTA + crédits manuels du jour
restant        = max(quota_total - pages_autorisées_utilisées_aujourd'hui, 0)
allowed        = pages_demandées <= restant
```
Pour `/observe`, un job déjà vu (même `spool_job_id`, même jour) est **mis à jour** au lieu
d'être dupliqué, et le calcul exclut les pages déjà comptées pour ce job (`total_pages_seen`
prime).

#### Rapports — `/reports`

| Méthode | Chemin | Params | Description |
|---|---|---|---|
| GET | `/reports/daily` | `?target_date=YYYY-MM-DD` (défaut aujourd'hui) | Indicateurs du jour. |

`DailyReportResponse` : `date`, `total_connections`, `active_sessions`, `total_minutes_used`,
`total_print_jobs`, `total_pages_printed`, `blocked_print_jobs`.

#### Catalogue — `/catalog`

| Méthode | Chemin | Description |
|---|---|---|
| GET | `/catalog/users` | Liste des utilisateurs. |
| GET | `/catalog/workstations` | Liste des postes (utilisé par le client au démarrage). |

#### Administration — `/admin`

| Méthode | Chemin | Description |
|---|---|---|
| GET | `/admin/overview?limit=` | Dashboard : rapport du jour, sessions actives, sessions récentes (48 h), impressions récentes. |
| GET | `/admin/clients` | Liste enrichie des clients (stats sessions, pages, bonus du jour, session active…). |
| POST | `/admin/clients/{user_id}/grant-pages` | Ajoute des pages (`pages`, `reason?`) pour aujourd'hui. `400` si ≤ 0. |
| POST | `/admin/clients/{user_id}/reset-password` | Réinitialise le mot de passe à `cesoc`. |
| GET | `/admin/reports/daily?days=` | Série de rapports (1–31 jours). |
| GET | `/admin/workstations` | Liste des postes. |
| POST | `/admin/workstations` | Crée un poste (`name`, `location`, `is_active`). `409` si nom existe. |
| PATCH | `/admin/workstations/{id}` | Met à jour un poste (`name?`, `location?`, `is_active?`). |

> ⚠️ Les routes `/admin/*` ne sont **pas protégées côté serveur** dans le MVP (pas de garde
> d'autorisation). Le contrôle d'accès admin est effectué côté console web uniquement. À
> renforcer pour un usage en production.

### 2.9 Couche services & repositories

- **Services** (`services/`) — orchestration métier, lèvent des `HTTPException` :
  `auth_service`, `session_service`, `print_service`, `report_service`, `admin_service`.
- **Repositories** (`repositories/`) — requêtes SQLAlchemy pures (pas de logique métier) :
  `user_repository`, `session_repository`, `print_repository`, `print_credit_repository`,
  `workstation_repository`.

Les emails sont **normalisés** (`lower().strip()`) à la création et à la recherche.

---

## 3. Client desktop (`client/`)

Application Qt exécutée sur chaque poste Windows. Encadre la session de l'usager, surveille
les impressions et applique la limite de temps.

### 3.1 Stack

- **PySide6** (Qt 6) — interface graphique
- **httpx** — appels HTTP vers l'API
- **pywin32** (`win32print`) — surveillance et contrôle du spooler d'impression Windows
- **pydantic-settings** — configuration

### 3.2 Arborescence

```
client/app/
├── main.py                         # Point d'entrée → run()
├── core/config.py                  # ClientSettings (.env)
├── services/
│   ├── api_client.py               # Client HTTP (ApiClient)
│   ├── app_launcher.py             # Lance/ferme navigateur, Word, dossiers
│   ├── session_store.py            # Dataclass CurrentSession
│   └── workspace_service.py        # Dossier de travail par session
├── session_tracker/timer.py        # SessionTimer (compte à rebours + alertes)
├── printers/windows_print_monitor.py  # WindowsPrintMonitor (polling spooler)
└── ui/
    ├── main_window.py              # MainWindow : orchestration générale
    ├── resources.py                # Icône appli
    ├── assets/cesoc_logo.svg
    └── views/
        ├── login_view.py           # Connexion + inscription
        ├── compact_session_view.py # Panneau latéral de session
        └── mini_session_view.py    # Bandeau minimaliste
```

### 3.3 Configuration (`core/config.py`)

Le `.env` est cherché **à côté de l'exécutable** en priorité (build PyInstaller), sinon
embarqué (`_MEIPASS`), sinon le répertoire courant (dev).

| Variable | Défaut | Rôle |
|---|---|---|
| `CLIENT_APP_NAME` | `CESOC Desktop` | Titre fenêtre |
| `CLIENT_API_BASE_URL` | `http://127.0.0.1:8000/api/v1` | URL de l'API |
| `CLIENT_DEFAULT_WORKSTATION` | `POSTE-01` | Poste présélectionné |
| `CLIENT_SESSION_LIMIT_MINUTES` | `60` | Durée max de session |
| `CLIENT_SESSION_WARNING_MINUTES` | `15,5,1` | Seuils d'alerte (min restantes) |
| `CLIENT_LOGIN_KIOSK_ENABLED` | `true` | Login plein écran sans bordure (mode kiosque) |
| `CLIENT_BROWSER_HOME_URL` | `https://www.google.com` | Page d'accueil navigateur |
| `CLIENT_WORD_EXECUTABLE` | `winword.exe` | Exécutable Word |
| `CLIENT_WORKSPACE_ROOT` | `~/Documents/CESOC Sessions` | Racine des dossiers de session |
| `CLIENT_PRINT_MONITOR_ENABLED` | `true` | Active la surveillance d'impression |
| `CLIENT_PRINT_MONITOR_INTERVAL_MS` | `250` | Intervalle de polling du spooler |

### 3.4 Cycle de vie et écrans

Trois vues empilées (`QStackedWidget`), pilotées par `MainWindow` :

1. **LoginView** — connexion (email + mot de passe + poste) ou inscription. En mode kiosque :
   plein écran, sans bordure, toujours au premier plan (empêche de contourner l'appli).
2. **CompactSessionView** — panneau ancré à droite de l'écran (pleine hauteur) affichant :
   identité, poste, compte à rebours, quota d'impression, dossier de travail, bandeau de
   messages, et quatre boutons : **Actualiser**, **Masquer**, **Mot de passe**, **Terminer**.
   > Les rappels `on_open_browser` / `on_open_word` / `on_open_workspace` sont toujours passés
   > au constructeur mais **aucun bouton ne les déclenche** dans la vue actuelle (les boutons
   > Internet / Word / Fichiers appartiennent à `dashboard_view.py`, écran désormais inutilisé).
3. **MiniSessionView** — bandeau discret (temps restant + quota) avec bouton pour ré-agrandir.
   > Vue construite et empilée, mais **non atteignable** dans l'état actuel du code :
   > `show_mini_panel()` n'a aucun appelant. Le bouton « Masquer » appelle
   > `minimize_to_taskbar()`.

**Flux de connexion** (`handle_login`) :
- Un compte **admin** est **refusé** sur un poste (la session ouverte est aussitôt refermée).
- Création du `CurrentSession` (id, email, nom, poste, `started_at`, dossier de travail).
- Création du **dossier de travail** de la session (voir §3.7).
- Démarrage du **minuteur** et du **moniteur d'impression**.

**Fermeture de session** (`handle_logout` / `_force_logout`) :
- Confirmation utilisateur, fermeture des applications lancées par CESOC (`close_tracked_processes`),
  appel `POST /sessions/{id}/close`, arrêt minuteur + moniteur, retour à l'écran de login.

### 3.5 Minuteur de session (`session_tracker/timer.py`)

`SessionTimer` (QTimer 1 s) émet :
- `tick(elapsed_min, remaining_min, "HH:MM:SS")` — mise à jour de l'affichage.
- `warning(threshold)` — à chaque seuil de `CLIENT_SESSION_WARNING_MINUTES` (une seule fois).
- `expired()` — temps écoulé → `MainWindow._expire_session` force la déconnexion.

### 3.6 Surveillance des impressions (`printers/windows_print_monitor.py`)

`WindowsPrintMonitor` (QTimer, polling `CLIENT_PRINT_MONITOR_INTERVAL_MS`) via `win32print` :

- **Amorçage** (`_prime_existing_jobs`) : les jobs déjà présents à l'ouverture de session sont
  ignorés (seuls les **nouveaux** jobs comptent).
- **Détection** : énumère imprimantes (`EnumPrinters`) et jobs (`EnumJobs`). Pour chaque nouveau
  job, le monitor le **met en pause** immédiatement (`JOB_CONTROL_PAUSE`), le temps que le
  serveur décide, puis émet `job_detected` avec le nombre de pages (copies incluses).
- Suivi incrémental des pages via `max_pages_seen` / `emitted_pages` (n'émet que le delta).
- **Décision** (`MainWindow._handle_detected_print_job`) : appelle `POST /prints/observe`.
  - Autorisé → `resume_job` (reprise) si le job avait été mis en pause.
  - Bloqué → `cancel_job` (`JOB_CONTROL_DELETE`) + message d'alerte.
- Si `win32print` est indisponible (non-Windows) : le moniteur est désactivé proprement.

### 3.7 Services auxiliaires

- **AppLauncher** — ouvre navigateur (`webbrowser`), Word (`subprocess`, sans fenêtre console),
  dossiers/fichiers (`explorer.exe` / `os.startfile`). Garde la trace des processus lancés pour
  les fermer en fin de session.
- **WorkspaceService** — crée `…/CESOC Sessions/<email>/<poste>-<timestamp>/` avec un
  `LISEZ-MOI.txt`. Ouvert via le bouton « Fichiers ».
- **ApiClient** — encapsule tous les appels REST ; timeout 10 s ; transforme les erreurs HTTP en
  messages lisibles (`RuntimeError`) pour l'UI.

### 3.8 Intégration système (`main_window.py`)

- **Icône de notification** (`QSystemTrayIcon`) : menu *Afficher CESOC* / *Masquer le panneau* /
  *Terminer la session* / *Quitter*.
  > ⚠️ En pratique **l'icône n'est jamais visible** : `_enter_login_mode()`,
  > `_enter_compact_session_mode()` et `_enter_mini_mode()` appellent tous `_tray_icon.hide()`,
  > et l'un d'eux est exécuté à chaque changement d'écran (dont le démarrage). Le menu et
  > `hide_to_tray()` sont donc du code mort tant que ces appels subsistent.
- **Persistance de géométrie** (`QSettings "CESOC/ClientDesktop"`) : positions/tailles des vues.
- Interception de la **fermeture** (`closeEvent`) : pendant une session active, la fenêtre est
  **minimisée** au lieu d'être fermée ; sur l'écran de login, la fermeture est ignorée et
  l'écran est ré-affiché (mode kiosque).
- Depuis l'écran de login, « Quitter » demande confirmation puis appelle
  `ctypes.windll.user32.ExitWindowsEx(0, 0)` → **fermeture de la session Windows** du poste.

---

## 4. Console admin web (`admin-web/`)

Application React (Vite) pour les administrateurs.

### 4.1 Stack et structure

```
admin-web/
├── index.html
├── vite.config.js          # Port 5173
├── package.json            # react 18, vite 5
├── .env(.example)          # VITE_API_BASE_URL (lu au BUILD)
└── src/
    ├── main.jsx            # Bootstrap React
    ├── App.jsx             # Application (dashboard, clients, postes, rapports)
    ├── api.js              # Client fetch vers l'API
    ├── styles.css
    ├── assets/cesoc_logo.svg
    └── auth/
        ├── AuthContext.jsx     # Contexte d'authentification
        ├── LoginPage.jsx       # Écran de connexion admin
        └── tokenStorage.js     # Persistance dans localStorage
```

### 4.2 Configuration

`VITE_API_BASE_URL` (défaut `http://127.0.0.1:8000/api/v1`) est injectée **au moment du build**
(`npm run build`). Après toute modification, **rebuilder** est nécessaire.

### 4.3 Authentification

- `POST /auth/admin/login` via `adminLogin()`.
- L'objet `user` est stocké dans `localStorage` (`cesoc_admin_user`) — **pas de jeton**.
- `AuthProvider` / `useAuth` exposent `admin`, `isAuthenticated`, `login`, `logout`.

### 4.4 Fonctionnalités (`App.jsx`)

Quatre sections (navigation par `?page=`) :

| Section | Contenu |
|---|---|
| **Dashboard** | Métriques du jour (`/admin/overview`) : connexions, sessions actives, minutes, impressions, pages, blocages. Sessions actives/récentes, impressions récentes. |
| **Clients** | Liste enrichie (`/admin/clients`), pagination, recherche. Actions : **accorder des pages** (`grant-pages`), **réinitialiser le mot de passe** (`reset-password`). |
| **Postes** | Liste, création, activation/désactivation, renommage (`/admin/workstations`). |
| **Rapports** | Historique journalier (`/admin/reports/daily?days=`), **export CSV** (séparateur `;`, BOM UTF-8 pour Excel). |

---

## 5. Dossier `shared/`

Emplacement réservé aux contrats de données communs (`shared/dto`, `shared/utils`). Vide dans
le MVP — les schémas Pydantic serveur et les payloads client sont pour l'instant définis
séparément.

---

## 6. Build, packaging et déploiement

### 6.1 Lancer en développement

```powershell
# Backend
uvicorn server.app.main:app --reload --host 0.0.0.0 --port 8000
# Compte administrateur (une fois, apres le premier demarrage de l'API)
python -m server.scripts.create_admin --email admin@cesoc.local --password "admin123"
# Client desktop
python -m client.app.main
# Console admin
cd admin-web ; npm install ; npm run dev   # http://localhost:5173
```

Procédure complète et pas à pas : [`guide-installation.md`](guide-installation.md).

### 6.2 Exécutables Windows (PyInstaller)

`build.ps1` produit deux exécutables via les specs :

- **`cesoc-client.spec`** → `dist/cesoc-client/cesoc-client.exe` (fenêtré, embarque le logo et
  le `.env`, inclut PySide6 + pywin32, **exclut** fastapi/sqlalchemy).
- **`cesoc-server.spec`** → `dist/cesoc-server/cesoc-server.exe` (console, point d'entrée
  `server_entry.py` qui lance uvicorn, **exclut** PySide6/pywin32).

```powershell
.\build.ps1
```

### 6.3 Déploiement recommandé

- **Serveur** : sur une VM Linux, exécuté depuis le code source Python + **PostgreSQL** + Nginx
  (voir [`deploiement-serveur-linux.md`](deploiement-serveur-linux.md)). Les `.exe` sont
  Windows-only.
- **Client** : `cesoc-client.exe` distribué sur chaque poste Windows, avec un `.env` pointant
  vers l'IP du serveur (voir [`generer-executable-client.md`](generer-executable-client.md)).
- **Base** : passer à PostgreSQL en définissant `DATABASE_URL`, ex.
  `postgresql+psycopg://postgres:postgres@localhost:5432/cesoc_app`.

---

## 7. Résumé des règles métier

| Règle | Détail |
|---|---|
| **Identité** | L'utilisateur est identifié par son **email** (normalisé en minuscules). |
| **Mots de passe** | PBKDF2-SHA256, 100 000 itérations. Reset admin → `cesoc`. |
| **Séparation des rôles** | Un `admin` ne peut pas ouvrir de session sur un poste ; un `user` ne peut pas se connecter à la console admin. |
| **Session unique** | Une seule session `active` par utilisateur (réutilisée au re-login). |
| **Durée de session** | Limite (défaut 60 min) appliquée par le **client** : alertes puis fermeture auto. |
| **Quota d'impression** | Quotidien : `10 pages + crédits manuels du jour`, décompté sur les jobs `allowed`. |
| **Blocage impression** | Le client met en pause tout nouveau job, interroge le serveur, puis reprend ou supprime le job. |
| **Notion de journée** | Définie par `APP_TIMEZONE` (locale pour impressions/crédits ; conversion UTC pour sessions). |

---

## 8. Points d'attention / limites du MVP

- **Routes `/admin/*` non protégées** côté serveur (contrôle uniquement côté UI). À sécuriser
  (auth/rôle) pour la production.
- **Pas de jeton de session** : les identifiants sont revalidés à chaque appel sensible.
- **Migrations légères** dans `init_db` en complément d'Alembic — cohabitation à surveiller.
- Le **blocage d'impression** dépend du timing du polling (défaut 250 ms) et des privilèges sur
  le spooler Windows.
- **CORS** limité aux origines déclarées dans `BACKEND_CORS_ORIGINS`.
- **Code inactif côté client** : `dashboard_view.py` (ancien écran complet, avec les boutons
  Internet / Word / Fichiers) n'est plus instancié, `MiniSessionView` n'est plus atteignable, et
  l'icône de zone de notification est masquée à chaque changement d'écran (voir §3.4 et §3.8).
- Le bouton **« Quitter »** de l'écran de login **ferme la session Windows** (`ExitWindowsEx`) :
  comportement voulu en kiosque, mais surprenant sur un poste de test → passer
  `CLIENT_LOGIN_KIOSK_ENABLED=false` dans ce cas.
- **Aucune fermeture de session côté serveur** : si un poste s'éteint brutalement, la session
  reste `active` en base jusqu'à la prochaine connexion de l'usager (qui la reprend). Le dossier
  `server/app/jobs/` est vide — pas de tâche de nettoyage planifiée.
