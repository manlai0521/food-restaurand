import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as api from "../api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// status: "loading" | "ready" | "error". Эрхийг сервер шалгадаг, энд зөвхөн юу харуулахыг шийднэ.
export const AuthProvider = ({ children }) => {
  const [state, setState] = useState({ status: "loading", user: null });

  const refresh = useCallback(async () => {
    if (!api.API_URL) {
      setState({ status: "ready", user: null });
      return;
    }
    try {
      const session = await api.getSession();
      setState({ status: "ready", user: session.valid ? session : null });
    } catch (err) {
      console.error(err);
      setState({ status: "error", user: null });
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    api.onSignedOut(() => setState((prev) => (prev.user ? { status: "ready", user: null, expired: true } : prev)));
    return () => api.onSignedOut(() => {});
  }, []);

  const value = useMemo(() => ({
    ...state,
    refresh,
    login: async (values) => setState({ status: "ready", user: await api.login(values) }),
    logout: async () => {
      await api.logout();
      setState({ status: "ready", user: null });
    },
  }), [state, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
