import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { adminLogin } from "../api";
import { clearAdmin, getStoredAdmin, storeAdmin } from "./tokenStorage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(() => getStoredAdmin());

  const logout = useCallback(() => {
    clearAdmin();
    setAdmin(null);
  }, []);

  const login = useCallback(async (email, password) => {
    const payload = await adminLogin(email, password);
    storeAdmin(payload.user);
    setAdmin(payload.user);
    return payload.user;
  }, []);

  const value = useMemo(
    () => ({ admin, isAuthenticated: Boolean(admin), login, logout }),
    [admin, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit etre utilise dans un AuthProvider.");
  }
  return context;
}
