"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AuthContext, type AuthContextValue, type AuthStatus } from "../hooks/use-auth";
import { authService, type LoginInput, type RegisterInput } from "../services/auth.service";
import type { User } from "@/types/auth";

/**
 * Session côté navigateur : les jetons restent dans des cookies httpOnly posés par l'API.
 * Le backend demeure la seule autorité (chaque requête protégée est revérifiée côté serveur).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    const controller = new AbortController();

    authService
      .me(controller.signal)
      .then(({ user: current }) => {
        setUser(current);
        setStatus("authenticated");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setUser(null);
        setStatus("anonymous");
      });

    return () => controller.abort();
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const { user: authenticated } = await authService.login(input);
    setUser(authenticated);
    setStatus("authenticated");
    return authenticated;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    await authService.register(input);
    // `register` ne pose pas les cookies : on ouvre immédiatement la session.
    const { user: authenticated } = await authService.login({
      email: input.email,
      password: input.password,
    });
    setUser(authenticated);
    setStatus("authenticated");
    return authenticated;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setStatus("anonymous");
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
