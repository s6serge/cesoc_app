// Persistance simple de l'admin connecte (usage local, sans jeton).

const ADMIN_KEY = "cesoc_admin_user";

export function getStoredAdmin() {
  const raw = localStorage.getItem(ADMIN_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function storeAdmin(admin) {
  localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
}

export function clearAdmin() {
  localStorage.removeItem(ADMIN_KEY);
}
