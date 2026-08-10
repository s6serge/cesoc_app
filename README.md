# CESOC App

Application de gestion des postes informatiques clients sur Windows : ouverture de session
encadrée, durée limitée et contrôle du quota quotidien d'impression.

## Les trois composants

| Composant | Rôle | Techno |
|---|---|---|
| `server/` | API centrale, logique métier, base de données | Python 3.12, FastAPI, SQLAlchemy |
| `client/` | Application des postes Windows (session + surveillance impression) | Python 3.12, PySide6, pywin32 |
| `admin-web/` | Console d'administration dans le navigateur | React 18, Vite |

## Documentation

| Document | Pour qui | Contenu |
|---|---|---|
| [`docs/guide-installation.md`](docs/guide-installation.md) | Installateur | **Installation complète pas à pas** (serveur, console, postes, recette) |
| [`docs/guide-utilisateur.md`](docs/guide-utilisateur.md) | Usagers et administrateurs | Utilisation quotidienne |
| [`docs/deploiement-serveur-linux.md`](docs/deploiement-serveur-linux.md) | Installateur | Déploiement Linux détaillé et dépannage |
| [`docs/generer-executable-client.md`](docs/generer-executable-client.md) | Installateur | Génération de `cesoc-client.exe` |
| [`docs/documentation-technique.md`](docs/documentation-technique.md) | Développeur | Référence API, modèle de données, règles métier |
| [`docs/architecture.md`](docs/architecture.md) | Développeur | Découpage en couches |
| [`docs/desktop-mvp.md`](docs/desktop-mvp.md) | Développeur | État des fonctions du client desktop |
| [`docs/mvp-test.md`](docs/mvp-test.md) | Développeur | Parcours de test de l'API |
| [`DEPLOYMENT.md`](DEPLOYMENT.md) | Installateur | Variantes de déploiement Windows |

## Fonctionnalités

**Sur le poste (client desktop)**

- écran d'accueil plein écran (mode kiosque) avec création de compte par l'usager
- connexion par email + mot de passe, sur un poste sélectionné dans la liste
- panneau de session ancré à droite de l'écran : identité, compte à rebours, quota, dossier de travail
- minuteur local avec alertes avant la fin (par défaut 15, 5 et 1 minute) puis fermeture automatique
- création automatique d'un dossier de travail par session
- surveillance des nouveaux travaux d'impression Windows et blocage automatique au-delà du quota
- changement de mot de passe depuis le panneau
- réduction dans la barre des tâches, mémorisation de la position de la fenêtre
- fermeture de session confirmée, avec fermeture des applications lancées par CESOC

**Dans la console admin (web)**

- connexion réservée aux comptes de rôle `admin`
- tableau de bord du jour : connexions, sessions actives, minutes, pages, impressions bloquées
- gestion des clients : recherche, octroi de pages supplémentaires pour la journée, réinitialisation de mot de passe
- gestion des postes : création, activation / désactivation
- rapports journaliers sur 7 à 90 jours, avec export CSV

## Structure du projet

```text
cesoc_app/
├── admin-web/       console d'administration React
├── client/          application desktop Windows
├── docs/            documentation
├── infra/           scripts d'installation locale
├── server/          API FastAPI
├── shared/          contrats communs
└── pyproject.toml
```

## Démarrage rapide (machine de développement)

1. Créer et activer le virtualenv :

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

2. Installer les dépendances :

```powershell
python -m pip install -e .
```

3. Copier l'exemple d'environnement :

```powershell
Copy-Item .env.example .env
```

4. Lancer l'API :

```powershell
python -m uvicorn server.app.main:app --reload
```

5. Ouvrir Swagger : <http://127.0.0.1:8000/docs>

Un script fait les étapes 1 à 3 :

```powershell
powershell -ExecutionPolicy Bypass -File .\infra\scripts\bootstrap.ps1
```

### Client desktop

Une fois l'API lancée :

```powershell
.\.venv\Scripts\python.exe -m client.app.main
```

### Console admin

Depuis un autre terminal :

```powershell
cd admin-web
npm install
npm run dev
```

Puis ouvrir <http://localhost:5173>.

> ⚠️ La console exige un compte de rôle `admin`. Il n'en existe aucun par défaut — créez-le
> après le premier démarrage de l'API :
>
> ```powershell
> python -m server.scripts.create_admin --email admin@cesoc.local --password "admin123"
> ```

## Données présentes au premier démarrage

Les tables sont créées automatiquement au démarrage de l'API, et trois postes sont insérés :

- `POSTE-01`, `POSTE-02`, `POSTE-03` (emplacement « Accueil »)

**Aucun utilisateur n'est créé** : les usagers s'inscrivent eux-mêmes depuis l'écran d'accueil
du poste, et l'administrateur se crée en ligne de commande (voir ci-dessus).

## Base de données

Par défaut, SQLite pour simplifier les tests locaux :

```text
sqlite:///./cesoc_mvp.db
```

Pour PostgreSQL, définir `DATABASE_URL` dans `.env` — le préfixe `+psycopg` est obligatoire :

```env
DATABASE_URL=postgresql+psycopg://cesoc:cesoc123@localhost:5432/cesoc_print_db
```
