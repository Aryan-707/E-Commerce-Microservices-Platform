"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { AuthResponse, AuthUser } from "@repo/types";

const AUTH_COOKIE_NAME = "auth_token";
const AUTH_STORAGE_KEY = "auth_token";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

const AUTH_SERVICE_URL =
  process.env.NEXT_PUBLIC_AUTH_SERVICE_URL || "http://localhost:8003";

export interface RegisterInput {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoaded: boolean;
  getToken: () => Promise<string | null>;
  signIn: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; user?: AuthUser; error?: string }>;
  signUp: (
    data: RegisterInput
  ) => Promise<{ ok: boolean; user?: AuthUser; error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readClientToken(): string | null {
  if (typeof document === "undefined") return null;

  for (const part of document.cookie.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === AUTH_COOKIE_NAME) {
      const value = decodeURIComponent(rest.join("="));
      if (value) return value;
    }
  }

  try {
    return localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function persistClientToken(token: string | null) {
  if (typeof document === "undefined") return;

  if (token) {
    document.cookie = `${AUTH_COOKIE_NAME}=${encodeURIComponent(
      token
    )}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax`;
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, token);
    } catch {
      // Ignore storage failures
    }
  } else {
    document.cookie = `${AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const existingToken = readClientToken();
    if (!existingToken) {
      setIsLoaded(true);
      return;
    }

    setToken(existingToken);
    fetch(`${AUTH_SERVICE_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${existingToken}`,
      },
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) {
          persistClientToken(null);
          setToken(null);
          setUser(null);
          return;
        }
        const data = (await res.json()) as { user: AuthUser };
        setUser(data.user);
      })
      .catch(() => {
        // Keep token if backend is temporarily unreachable
      })
      .finally(() => {
        setIsLoaded(true);
      });
  }, []);

  const getToken = useCallback(async () => {
    return token ?? readClientToken();
  }, [token]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    try {
      const res = await fetch(`${AUTH_SERVICE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.message || "Sign in failed" };
      }

      const authData = data as AuthResponse;
      persistClientToken(authData.token);
      setToken(authData.token);
      setUser(authData.user);
      return { ok: true, user: authData.user };
    } catch {
      return { ok: false, error: "Unable to connect to authentication service" };
    }
  }, []);

  const signUp = useCallback(async (input: RegisterInput) => {
    try {
      const res = await fetch(`${AUTH_SERVICE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.message || "Registration failed" };
      }

      const authData = data as AuthResponse;
      persistClientToken(authData.token);
      setToken(authData.token);
      setUser(authData.user);
      return { ok: true, user: authData.user };
    } catch {
      return { ok: false, error: "Unable to connect to authentication service" };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fetch(`${AUTH_SERVICE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Ignore network errors during logout
    }
    persistClientToken(null);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, token, isLoaded, getToken, signIn, signUp, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
