import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AUTH, fetchJSON } from "../config";

const AuthContext = createContext(null);

const leerUsuario = () => {
  try {
    const stored = localStorage.getItem("auth_user");
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(leerUsuario);
  const [token, setToken] = useState(() => localStorage.getItem("auth_token") || null);

  // ── Persiste sesión — recibe { token, user } del backend ──────
  const setSession = useCallback(({ token: newToken, user: newUser }) => {
    localStorage.setItem("auth_token", newToken);
    localStorage.setItem("auth_user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    setToken(null);
    setUser(null);
  }, []);

  // ── Login. Si la contraseña es temporal NO abre sesión todavía:
  //    devuelve el token para que el caller pida cambiarla.
  const login = useCallback(
    async (correo, contrasena) => {
      const data = await fetchJSON(`${AUTH}/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: correo.trim(), contrasena }),
      });
      if (!data.debe_cambiar_contrasena) {
        setSession({ token: data.token, user: data.user });
      }
      return data;
    },
    [setSession]
  );

  // ── Sincroniza la sesión entre pestañas (y con el panel admin) ──
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "auth_token" || e.key === "auth_user") {
        setToken(localStorage.getItem("auth_token"));
        setUser(leerUsuario());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, token, login, logout, setSession, isLoggedIn: !!(user && token) }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
