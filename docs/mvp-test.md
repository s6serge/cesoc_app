# Parcours de test de l'API

## Objectif

Vérifier rapidement les flux principaux du backend, sans passer par le client desktop. Toutes
les routes sont testables depuis Swagger : `http://<serveur>:8000/docs`.

> Préfixe de toutes les routes métier : `/api/v1`. Les exemples supposent l'API sur
> `http://127.0.0.1:8000`.

## Parcours

1. **L'API répond** — `GET /health` → `{"status":"ok"}`

2. **Lister les postes** — `GET /api/v1/catalog/workstations`
   > Doit renvoyer au moins `POSTE-01`, `POSTE-02`, `POSTE-03` (insérés au premier démarrage).

3. **Inscrire un usager** — `POST /api/v1/auth/register`

   ```json
   {
     "email": "test@exemple.com",
     "first_name": "Test",
     "last_name": "Usager",
     "password": "motdepasse"
   }
   ```

4. **Ouvrir une session** — `POST /api/v1/auth/login`

   ```json
   {
     "email": "test@exemple.com",
     "password": "motdepasse",
     "workstation_name": "POSTE-01"
   }
   ```

   > Noter l'`id` de la session renvoyée. Un second appel renvoie **la même session** : une
   > seule session active par usager.

5. **Voir les sessions actives** — `GET /api/v1/sessions/active`

6. **Consulter le quota** — `GET /api/v1/prints/quota?email=test@exemple.com`
   → `daily_quota: 10`, `pages_used_today: 0`, `remaining_quota: 10`

7. **Imprimer** — `POST /api/v1/prints`

   ```json
   {
     "email": "test@exemple.com",
     "workstation_name": "POSTE-01",
     "pages": 4
   }
   ```

8. **Dépasser le quota** — refaire l'étape 7 jusqu'à dépasser 10 pages cumulées
   → `allowed: false` et message « Impression bloquée ».

9. **Accorder des pages** — `POST /api/v1/admin/clients/{user_id}/grant-pages`

   ```json
   { "pages": 5, "reason": "Besoin exceptionnel" }
   ```

   > Refaire l'étape 6 : `daily_quota` passe à 15.

10. **Fermer la session** — `POST /api/v1/sessions/{session_id}/close`

11. **Rapport du jour** — `GET /api/v1/reports/daily`
    → connexions, minutes utilisées, pages imprimées, impressions bloquées.

12. **Historique** — `GET /api/v1/admin/reports/daily?days=7`

## Routes d'administration

Connexion administrateur — `POST /api/v1/auth/admin/login` — exige un compte de rôle `admin`,
créé au préalable sur le serveur :

```bash
python -m server.scripts.create_admin --email admin@cesoc.local --password "admin123"
```

| Route | Rôle |
|---|---|
| `GET /api/v1/admin/overview` | Données du tableau de bord |
| `GET /api/v1/admin/clients` | Liste enrichie des clients |
| `POST /api/v1/admin/clients/{user_id}/reset-password` | Remet le mot de passe à `cesoc` |
| `GET /api/v1/admin/workstations` | Liste des postes |
| `POST /api/v1/admin/workstations` | Création d'un poste (`name`, `location`, `is_active`) |
| `PATCH /api/v1/admin/workstations/{id}` | Renommage, emplacement, activation |

> ⚠️ Les routes `/admin/*` ne sont **pas protégées** côté serveur dans le MVP : le contrôle du
> rôle est fait par la console web uniquement.

## Simuler une impression détectée par un poste

`POST /api/v1/prints/observe` reproduit ce que fait le client Windows quand il repère un job
dans le spooler :

```json
{
  "email": "test@exemple.com",
  "workstation_name": "POSTE-01",
  "pages": 3,
  "printer_name": "HP LaserJet",
  "document_name": "rapport.docx",
  "spool_job_id": 42,
  "total_pages_seen": 3
}
```

> Rappeler la même route avec le même `spool_job_id` **met à jour** le job au lieu d'en créer un
> nouveau : c'est ainsi que le client suit un document dont le nombre de pages augmente.
