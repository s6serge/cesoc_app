# Générer l'exécutable du client CESOC (`cesoc-client.exe`) — de zéro

Procédure complète pour produire `cesoc-client.exe` sur une machine **Windows**, à partir
du code source. À faire sur une machine de **développement Windows** (pas sur la VM Linux :
le client desktop utilise PySide6/pywin32, propres à Windows).

> Le `.exe` du **serveur** n'est plus utile (le serveur tourne sur la VM Linux depuis le
> code source). On ne génère donc que le **client**.

---

## 0. Prérequis

| Outil | Version | Vérifier |
|---|---|---|
| Windows | 10 ou 11 | — |
| Python | **3.12 ou plus** | `python --version` |
| Le code source du projet | — | dossier `cesoc_app` présent |

**Installer Python si absent** : <https://www.python.org/downloads/>
⚠️ À l'installation, cochez **« Add python.exe to PATH »**.

---

## 1. Ouvrir PowerShell dans le dossier du projet

```powershell
cd c:\Users\tiamk\Desktop\Projet_Cesoc\cesoc_app
```

Vérifier qu'on est au bon endroit (ces fichiers doivent exister) :

```powershell
Test-Path .\cesoc-client.spec    # -> True
Test-Path .\build.ps1            # -> True
```

---

## 2. Créer l'environnement virtuel Python

```powershell
python -m venv .venv
```

> S'il existe déjà, cette étape ne casse rien. Pour repartir propre, supprimez-le d'abord :
> `Remove-Item -Recurse -Force .venv`

Activer le venv :

```powershell
.\.venv\Scripts\Activate.ps1
```

L'invite affiche maintenant `(.venv)` au début.

> Si erreur « l'exécution de scripts est désactivée » :
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
> ```
> puis relancez la commande d'activation.

---

## 3. Installer les dépendances

Le **client** a besoin de toutes les dépendances (dont PySide6 et pywin32) :

```powershell
pip install --upgrade pip
pip install -r requirements.txt
```

> ⚠️ Pour le client, on utilise bien `requirements.txt` (PAS `requirements-server.txt`),
> car le client a besoin de **PySide6** (interface) et **pywin32** (impression Windows).

Installer PyInstaller (l'outil qui fabrique le `.exe`) :

```powershell
pip install pyinstaller
```

---

## 4. Configurer l'URL du serveur AVANT le build

Le build **embarque le fichier `.env`** du projet comme configuration par défaut. Mettez-y
l'adresse de votre serveur. Éditez `cesoc_app\.env` :

```ini
CLIENT_API_BASE_URL=http://10.216.10.38:8000/api/v1
```

Vérifier :

```powershell
Get-Content .\.env | Select-String CLIENT_API_BASE_URL
```

> Adaptez `10.216.10.38` à l'IP réelle de votre serveur.

---

## 5. Générer l'exécutable

### Option A — Script automatique (build serveur + client)

```powershell
.\build.ps1
```

### Option B — Client uniquement (recommandé)

```powershell
pyinstaller cesoc-client.spec --clean --noconfirm
```

Le build prend 1 à 3 minutes. À la fin, l'exécutable est dans :

```
dist\cesoc-client\cesoc-client.exe
```

avec à côté un dossier `_internal\` (bibliothèques) — les deux vont **toujours ensemble**.

---

## 6. Vérifier le résultat

```powershell
Test-Path .\dist\cesoc-client\cesoc-client.exe    # -> True
```

Structure attendue :

```
dist\cesoc-client\
├── cesoc-client.exe
├── .env              (optionnel - voir étape 7)
└── _internal\
    ├── .env          (config par défaut embarquée = celle de l'étape 4)
    └── ...
```

---

## 7. Configurer l'adresse du serveur sur un poste (facultatif)

Le client lit son `.env` **en priorité à côté du `.exe`**, sinon celui embarqué dans
`_internal\`. Donc :

- Si vous avez bien mis la bonne IP à l'**étape 4** → le `.exe` marche **directement**.
- Pour changer l'IP ou le poste **sans rebuilder**, créez/éditez un `.env` **à côté du
  `.exe`** (`dist\cesoc-client\.env`) :

```ini
APP_NAME=CESOC API
API_V1_PREFIX=/api/v1
CLIENT_APP_NAME=CESOC Desktop
CLIENT_API_BASE_URL=http://10.216.10.38:8000/api/v1
CLIENT_DEFAULT_WORKSTATION=POSTE-01
CLIENT_SESSION_LIMIT_MINUTES=60
CLIENT_LOGIN_KIOSK_ENABLED=true
CLIENT_BROWSER_HOME_URL=https://www.google.com
CLIENT_WORD_EXECUTABLE=winword.exe
CLIENT_WORKSPACE_ROOT=
CLIENT_PRINT_MONITOR_ENABLED=true
CLIENT_PRINT_MONITOR_INTERVAL_MS=250
```

> ⚠️ Le `.env` qui compte est celui **à côté de `cesoc-client.exe`**, pas celui dans `_internal\`.

---

## 8. Tester

Double-cliquez sur `dist\cesoc-client\cesoc-client.exe`.
L'interface doit s'ouvrir et viser **l'IP du serveur** (pas `127.0.0.1`).

Pour ouvrir une session, il faut un utilisateur créé via la console admin
(`http://10.216.10.38`).

---

## 9. Déployer sur un poste client

1. Copier **tout le dossier** `dist\cesoc-client\` sur le poste (clé USB, partage réseau…).
2. Si besoin, ajuster le `.env` à côté du `.exe` (IP serveur, nom du poste).
3. Lancer `cesoc-client.exe`.

---

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Le client vise `127.0.0.1` | Mauvaise IP dans le `.env` au build, ou pas de `.env` à côté du `.exe` | Corriger `.env` (étape 4 ou 7) puis rebuilder / relancer |
| « Impossible de joindre l'API » | Serveur arrêté, mauvaise IP, ou pare-feu | Tester `http://IP:8000/health` ; ouvrir le port 8000 |
| `python` non reconnu | Python absent du PATH | Réinstaller Python en cochant « Add to PATH » |
| « exécution de scripts désactivée » | Politique PowerShell | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Build très lent / antivirus bloque | PyInstaller + antivirus | Autoriser le dossier `dist\` dans l'antivirus |
