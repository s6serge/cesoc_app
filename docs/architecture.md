# Architecture du projet

## Composants

| Dossier | Rôle | Techno |
|---|---|---|
| `server/` | API centrale et logique métier | FastAPI, SQLAlchemy, Alembic |
| `client/` | Application desktop exécutée sur les postes Windows | PySide6 (Qt), pywin32 |
| `admin-web/` | Console d'administration dans le navigateur | React 18, Vite |
| `shared/` | Contrats de données communs (dossier réservé, vide dans le MVP) | — |
| `infra/` | Scripts d'installation et d'infrastructure locale | PowerShell |

## Modules métier

- Authentification (usagers et administrateurs)
- Gestion des sessions utilisateurs
- Gestion des impressions et des quotas
- Crédits d'impression manuels accordés par un administrateur
- Reporting journalier
- Administration des postes

## Convention de responsabilité (serveur)

```text
api/  →  services/  →  repositories/  →  models/
```

- `api/` expose les routes HTTP et valide les entrées / sorties (`schemas/`).
- `services/` contient la logique métier et lève les erreurs HTTP fonctionnelles.
- `repositories/` encapsule les accès à la base via SQLAlchemy.
- `models/` décrit les entités persistantes.
- `schemas/` décrit les objets d'entrée / sortie (Pydantic).
- `core/` regroupe la configuration, la sécurité des mots de passe et les utilitaires de temps.

## Base de données

SQLite par défaut (`cesoc_mvp.db`), PostgreSQL en production via `DATABASE_URL`
(`postgresql+psycopg://…`). Les tables sont créées au démarrage par `db/init_db.py`.

## Pour aller plus loin

- [`documentation-technique.md`](documentation-technique.md) — référence technique complète
- [`guide-installation.md`](guide-installation.md) — installation pas à pas
