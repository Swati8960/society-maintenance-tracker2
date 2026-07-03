import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("smt_user");
    return raw ? JSON.parse(raw) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("smt_token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/auth/me")
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem("smt_user", JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem("smt_token");
        localStorage.removeItem("smt_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  function login(user, token) {
    localStorage.setItem("smt_token", token);
    localStorage.setItem("smt_user", JSON.stringify(user));
    setUser(user);
  }

  function logout() {
    localStorage.removeItem("smt_token");
    localStorage.removeItem("smt_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
