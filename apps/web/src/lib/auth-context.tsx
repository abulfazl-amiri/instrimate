"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AuthApiError,
  authRequest,
  fetchCurrentUser,
  type AuthUser,
} from "./auth-api";

type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

type AuthContextValue = {
  status: AuthStatus;
  token: string | null;
  user: AuthUser | null;
  error: string | null;
  authenticate: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
  retrySession: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const sessionRequest = useRef(0);

  useEffect(() => {
    let active = true;
    const requestId = ++sessionRequest.current;

    async function restoreSession() {
      setStatus("loading");
      setError(null);
      try {
        const tokens = await authRequest<{ token: string }>("refresh");
        const currentUser = await fetchCurrentUser(tokens.token);
        if (!active || requestId !== sessionRequest.current) return;
        setToken(tokens.token);
        setUser(currentUser);
        setStatus("authenticated");
        queryClient.setQueryData(["current-user"], currentUser);
      } catch (cause) {
        if (!active || requestId !== sessionRequest.current) return;
        if (!(cause instanceof AuthApiError) || (cause.status !== 401 && cause.status !== 403)) {
          setError(cause instanceof Error ? cause.message : "Unable to restore the session");
          setStatus("error");
          return;
        }
        setToken(null);
        setUser(null);
        setStatus("unauthenticated");
        queryClient.removeQueries({ queryKey: ["current-user"] });
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, [queryClient, retryCount]);

  const authenticate = useCallback(
    async (accessToken: string) => {
      const requestId = ++sessionRequest.current;
      let currentUser: AuthUser;
      try {
        currentUser = await fetchCurrentUser(accessToken);
      } catch (cause) {
        if (requestId === sessionRequest.current) setStatus("unauthenticated");
        throw cause;
      }
      if (requestId !== sessionRequest.current) return;
      setToken(accessToken);
      setUser(currentUser);
      setError(null);
      setStatus("authenticated");
      queryClient.setQueryData(["current-user"], currentUser);
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    const requestId = ++sessionRequest.current;
    try {
      await authRequest<void>("logout");
    } catch (cause) {
      if (!(cause instanceof AuthApiError) || cause.status !== 401) throw cause;
    }
    if (requestId !== sessionRequest.current) return;
    setToken(null);
    setUser(null);
    setError(null);
    setStatus("unauthenticated");
    queryClient.removeQueries({ queryKey: ["current-user"] });
  }, [queryClient]);

  const retrySession = useCallback(() => setRetryCount((count) => count + 1), []);

  const value = useMemo(
    () => ({ status, token, user, error, authenticate, signOut, retrySession }),
    [status, token, user, error, authenticate, signOut, retrySession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
