"""Cree ou promeut un administrateur (modification de donnees, pas de schema).

Usage (depuis le dossier cesoc_app, environnement serveur active) :

    python -m server.scripts.create_admin --email admin@cesoc.local \
        --first-name Admin --last-name CESOC --password "MotDePasseFort"

Si l'email existe deja, le compte est simplement promu au role "admin"
(et son mot de passe mis a jour si --password est fourni).
"""

from __future__ import annotations

import argparse

from server.app.core.security import hash_password
from server.app.db.session import SessionLocal
from server.app.repositories import user_repository


def main() -> None:
    parser = argparse.ArgumentParser(description="Cree ou promeut un administrateur CESOC.")
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--first-name", default="Admin")
    parser.add_argument("--last-name", default="CESOC")
    args = parser.parse_args()

    with SessionLocal() as db:
        existing = user_repository.get_by_email(db, args.email)
        if existing:
            existing.role = "admin"
            existing.is_active = True
            existing.password_hash = hash_password(args.password)
            db.add(existing)
            db.commit()
            print(f"Utilisateur existant promu administrateur : {existing.email}")
            return

        user = user_repository.create_user(
            db,
            email=args.email,
            first_name=args.first_name,
            last_name=args.last_name,
            password_hash=hash_password(args.password),
            role="admin",
        )
        print(f"Administrateur cree : {user.email}")


if __name__ == "__main__":
    main()
