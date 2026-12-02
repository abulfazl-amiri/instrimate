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
  type AuthUser,
} from "./auth-api";
import { GraphQLRequestError } from "./graphql-client";
import { queryKeys } from "./query-keys";
import { fetchCurrentUser } from "./user-operations";

type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

type AuthContextValue = {
  status: AuthStatus;
  token: string | null;
  user: AuthUser | null;
  error: string | null;
  updateUser: (user: AuthUser, expectedUserId: string) => void;
  authenticate: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
  retrySession: () => void;
  refreshAccessToken: (failedToken: string) => Promise<string>;
  handleUnauthorized: (failedToken: string) => void;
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
  const tokenRef = useRef<string | null>(null);
  const refreshRequest = useRef<Promise<string> | null>(null);
  const userRef = useRef<AuthUser | null>(null);

  const updateToken = useCallback((nextToken: string | null) => {
    tokenRef.current = nextToken;
    setToken(nextToken);
  }, []);

  const updateCurrentUserState = useCallback((nextUser: AuthUser | null) => {
    userRef.current = nextUser;
    setUser(nextUser);
  }, []);

  const refreshAccessToken = useCallback(
    async (failedToken: string): Promise<string> => {
      const currentToken = tokenRef.current;
      if (!currentToken) throw new AuthApiError("Your session has ended", 401);
      if (currentToken !== failedToken) return currentToken;
      if (refreshRequest.current) return refreshRequest.current;

      const requestId = sessionRequest.current;
      const refresh = (async () => {
        try {
          const tokens = await authRequest<{ token: string }>("refresh");
          if (requestId !== sessionRequest.current) {
            throw new Error("The session changed while refreshing the access token");
          }
          updateToken(tokens.token);
          setError(null);
          setStatus("authenticated");
          return tokens.token;
        } catch (cause) {
          if (requestId === sessionRequest.current) {
            if (cause instanceof AuthApiError && (cause.status === 401 || cause.status === 403)) {
              updateToken(null);
              updateCurrentUserState(null);
              setStatus("unauthenticated");
              queryClient.removeQueries();
            } else {
              setError(cause instanceof Error ? cause.message : "Unable to refresh the session");
              setStatus("error");
            }
          }
          throw cause;
        }
      })();
      refreshRequest.current = refresh;

      try {
        return await refresh;
      } finally {
        if (refreshRequest.current === refresh) refreshRequest.current = null;
      }
    },
    [queryClient, updateCurrentUserState, updateToken],
  );

  const handleUnauthorized = useCallback(
    (failedToken: string) => {
      if (tokenRef.current !== failedToken) return;
      sessionRequest.current += 1;
      updateToken(null);
      updateCurrentUserState(null);
      setError(null);
      setStatus("unauthenticated");
      queryClient.removeQueries();
    },
    [queryClient, updateCurrentUserState, updateToken],
  );

  const updateUser = useCallback(
    (nextUser: AuthUser, expectedUserId: string) => {
      if (userRef.current?.id !== expectedUserId) return;
      updateCurrentUserState(nextUser);
      queryClient.setQueryData(queryKeys.currentUser, nextUser);
    },
    [queryClient, updateCurrentUserState],
  );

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
        updateToken(tokens.token);
        updateCurrentUserState(currentUser);
        setStatus("authenticated");
        queryClient.setQueryData(queryKeys.currentUser, currentUser);
      } catch (cause) {
        if (!active || requestId !== sessionRequest.current) return;
        const unauthorized =
          (cause instanceof AuthApiError && (cause.status === 401 || cause.status === 403)) ||
          (cause instanceof GraphQLRequestError &&
            (cause.isUnauthorized || cause.graphQLErrors.some(
              ({ extensions }) => extensions?.statusCode === 403 || extensions?.code === "FORBIDDEN",
            )));
        if (!unauthorized) {
          setError(cause instanceof Error ? cause.message : "Unable to restore the session");
          setStatus("error");
          return;
        }
        updateToken(null);
        updateCurrentUserState(null);
        setStatus("unauthenticated");
        queryClient.removeQueries();
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, [queryClient, retryCount, updateCurrentUserState, updateToken]);

  const authenticate = useCallback(
    async (accessToken: string) => {
      const requestId = ++sessionRequest.current;
      let currentUser: AuthUser;
      try {
        currentUser = await fetchCurrentUser(accessToken);
      } catch (cause) {
        if (requestId === sessionRequest.current) {
          updateToken(null);
          updateCurrentUserState(null);
          setStatus("unauthenticated");
        }
        throw cause;
      }
      if (requestId !== sessionRequest.current) return;
      updateToken(accessToken);
      updateCurrentUserState(currentUser);
      setError(null);
      setStatus("authenticated");
      queryClient.setQueryData(queryKeys.currentUser, currentUser);
    },
    [queryClient, updateCurrentUserState, updateToken],
  );

  const signOut = useCallback(async () => {
    const requestId = ++sessionRequest.current;
    try {
      await authRequest<void>("logout");
    } catch (cause) {
      if (!(cause instanceof AuthApiError) || cause.status !== 401) throw cause;
    }
    if (requestId !== sessionRequest.current) return;
    updateToken(null);
    updateCurrentUserState(null);
    setError(null);
    setStatus("unauthenticated");
    queryClient.removeQueries();
  }, [queryClient, updateCurrentUserState, updateToken]);

  const retrySession = useCallback(() => setRetryCount((count) => count + 1), []);

  const value = useMemo(
    () => ({
      status,
      token,
      user,
      error,
      updateUser,
      authenticate,
      signOut,
      retrySession,
      refreshAccessToken,
      handleUnauthorized,
    }),
    [
      status,
      token,
      user,
      error,
      updateUser,
      authenticate,
      signOut,
      retrySession,
      refreshAccessToken,
      handleUnauthorized,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
