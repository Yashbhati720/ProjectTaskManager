import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "./api";

export type AuthUser = { id: string; email: string; name: string };

type AuthState = {
  token: string | null;
  user: AuthUser | null;
  login: (args: { email: string; password: string }) => Promise<void>;
  signup: (args: { email: string; name: string; password: string }) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

const storageKey = "pt_auth";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { token: string; user: AuthUser };
      setToken(parsed.token);
      setUser(parsed.user);
    } catch {
      localStorage.removeItem(storageKey);
    }
  }, []);

  function persist(next: { token: string; user: AuthUser } | null) {
    if (!next) {
      localStorage.removeItem(storageKey);
      setToken(null);
      setUser(null);
      return;
    }
    localStorage.setItem(storageKey, JSON.stringify(next));
    setToken(next.token);
    setUser(next.user);
  }

  const value = useMemo<AuthState>(
    () => ({
      token,
      user,
      async login(args) {
        const res = await apiFetch<{ token: string; user: AuthUser }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify(args)
        });
        persist(res);
      },
      async signup(args) {
        const res = await apiFetch<{ token: string; user: AuthUser }>("/api/auth/signup", {
          method: "POST",
          body: JSON.stringify(args)
        });
        persist(res);
      },
      logout() {
        persist(null);
      }
    }),
    [token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

