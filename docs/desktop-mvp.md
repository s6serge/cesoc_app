# Client Desktop — état des fonctions

## Écrans

| Écran | Quand | Contenu |
|---|---|---|
| **LoginView** | Avant connexion | Connexion / inscription, choix du poste, horloge, bouton **Quitter** (ferme la session Windows). Plein écran en mode kiosque. |
| **CompactSessionView** | Pendant la session | Panneau ancré à droite : identité, compte à rebours, quota, dossier de travail, bandeau de messages, boutons **Actualiser / Masquer / Mot de passe / Terminer**. |
| **MiniSessionView** | — | Bandeau réduit, **présent dans le code mais non atteignable** (aucun appel à `show_mini_panel()`). |

> `dashboard_view.py` (ancien écran complet avec les boutons Internet / Word / Fichiers) n'est
> plus utilisé par `MainWindow`.

## Fonctions branchées

- inscription d'un usager depuis le poste, puis connexion par email + mot de passe
- refus des comptes administrateur sur un poste
- reprise automatique de la session déjà ouverte pour le même compte
- minuteur local, alertes aux seuils configurés, fermeture automatique à expiration
- création d'un dossier de travail par session (`Documents\CESOC Sessions\...`)
- affichage et rafraîchissement du quota d'impression du jour
- surveillance des nouveaux travaux d'impression Windows : mise en pause, décision du serveur,
  puis reprise ou suppression du job si le quota est dépassé
- changement de mot de passe depuis le panneau de session
- réduction dans la barre des tâches ; la croix ne ferme pas la session
- mémorisation de la position et de la taille des fenêtres (`QSettings`)
- fermeture de session confirmée, avec fermeture des applications lancées par CESOC

## Pré-requis

- API backend en cours d'exécution et joignable
- `CLIENT_API_BASE_URL` pointant vers l'API (`.env` à côté de l'exécutable)
- poste déclaré et **actif** dans la console d'administration
- Windows + `pywin32` pour la surveillance réelle des impressions
- Microsoft Word installé si le lancement de Word doit fonctionner

## Lancement

```powershell
.\.venv\Scripts\python.exe -m client.app.main
```

Génération de l'exécutable : [`generer-executable-client.md`](generer-executable-client.md).
