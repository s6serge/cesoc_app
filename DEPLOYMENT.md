# Guide de déploiement CESOC

## Procedure A — Démarrer sur la machine de développement

> Utilise le code source directement, plus pratique pour tester.

**Terminal 1 — Backend**
```powershell
cd c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app
.venv\Scripts\Activate.ps1
uvicorn server.app.main:app --reload --port 8000
```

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

Si le serveur tourne sur une **autre machine**, ouvre le fichier :

```
cesoc-client\_internal\.env
```

Et remplace la ligne :
```ini
CLIENT_API_BASE_URL=http://127.0.0.1:8000/api/v1
```
par l'IP réelle du serveur, ex :
```ini
CLIENT_API_BASE_URL=http://192.168.1.10:8000/api/v1
```

> Si le serveur et le client sont sur la même machine, aucune modification n'est nécessaire.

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

## Résumé rapide

| Situation | Quoi faire |
|---|---|
| Développement (machine dev) | `uvicorn` + `python -m client.app.main` |
| Machine cliente (même réseau) | Copier `dist\`, modifier `.env`, lancer les `.exe` |
| Serveur au boot | Tâche planifiée Windows sur `cesoc-server.exe` |

---

## Regénérer les exécutables

Si tu modifies le code source et veux regénérer les `.exe` :

```powershell
cd c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app
.\build.ps1
```

Les nouveaux exécutables seront dans `dist\`.
