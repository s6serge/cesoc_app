# CESOC Admin Web

Console d'administration React (Vite) pour CESOC : tableau de bord du jour, gestion des clients
et des postes, rapports journaliers avec export CSV.

## Demarrage en developpement

```powershell
cd admin-web
npm install
npm run dev
```

L'application tourne par defaut sur :

```text
http://localhost:5173
```

## Configuration

L'URL de l'API est lue depuis `VITE_API_BASE_URL`. Copier `.env.example` vers `.env` puis
l'ajuster :

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
```

> ⚠️ Cette valeur est **figee au moment du build** (`npm run build`), elle n'est pas lue a
> l'execution. Apres tout changement, il faut rebuilder.
>
> En production, mettre l'URL du serveur dans **`.env.production`** : Vite le charge par-dessus
> `.env` en mode build, ce qui permet de garder `127.0.0.1` en local.

L'origine du front doit figurer dans `BACKEND_CORS_ORIGINS` cote serveur — sauf si l'API est
servie sur la meme origine via le proxy Nginx `/api/` decrit dans
[`../docs/guide-installation.md`](../docs/guide-installation.md).

## Authentification

La console exige un compte de role **`admin`** :

- ecran de connexion (`src/auth/LoginPage.jsx`) → `POST /api/v1/auth/admin/login` ;
- pas de jeton : l'utilisateur connecte est memorise dans `localStorage`
  (cle `cesoc_admin_user`), le bouton **Deconnexion** l'efface ;
- aucun compte admin n'existe par defaut, il se cree sur le serveur :

  ```bash
  python -m server.scripts.create_admin --email admin@cesoc.local --password "MotDePasseSolide"
  ```

## Sections

| Section | Contenu |
|---|---|
| **Dashboard** | Indicateurs du jour, sessions actives et recentes, impressions recentes |
| **Clients** | Recherche, pagination, octroi de pages pour la journee, reinitialisation de mot de passe |
| **Postes** | Creation d'un poste, activation / desactivation |
| **Rapports** | Historique sur 7 / 14 / 30 / 90 jours, export CSV |

## Endpoints consommes

`/auth/admin/login`, `/admin/overview`, `/admin/clients`,
`/admin/clients/{id}/grant-pages`, `/admin/clients/{id}/reset-password`,
`/admin/reports/daily`, `/admin/workstations`, `/catalog/workstations`.
