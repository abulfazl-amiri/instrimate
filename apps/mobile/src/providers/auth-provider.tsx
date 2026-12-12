import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import {
  clearStoredTokens,
  fetchMe,
  getStoredAccessToken,
  getStoredRefreshToken,
  logout,
  refreshTokens,
  storeTokens,
  type TokenPair,
  type UserProfile,
} from "../lib/api";

type AuthContextValue = {
  accessToken: string | null;
  user: UserProfile | null;
  isLoading: boolean;
  setSession: (tokens: TokenPair) => Promise<void>;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [storedAccessToken, storedRefreshToken] = await Promise.all([
          getStoredAccessToken(),
          getStoredRefreshToken(),
        ]);
        let activeToken = storedAccessToken;
        if (storedRefreshToken) {
          const refreshed = await refreshTokens(storedRefreshToken);
          await storeTokens(refreshed);
          activeToken = refreshed.accessToken;
        }
        if (!cancelled) setAccessToken(activeToken);
        if (activeToken) {
          const me = await fetchMe(activeToken);
          if (!cancelled) setUser(me);
        }
      } catch {
        await clearStoredTokens();
        if (!cancelled) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    void fetchMe(accessToken)
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {
        // Handled per-screen on GraphQL requests.
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const setSession = useCallback(async (tokens: TokenPair) => {
    await storeTokens(tokens);
    setAccessToken(tokens.accessToken);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!accessToken) return;
    const me = await fetchMe(accessToken);
    setUser(me);
  }, [accessToken]);

  const signOut = useCallback(async () => {
    const refreshToken = await getStoredRefreshToken();
    if (refreshToken) {
      try {
        await logout(refreshToken);
      } catch {
        // Local sign-out must remain reliable when the server is unreachable.
      }
    }
    await clearStoredTokens();
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      accessToken,
      user: accessToken ? user : null,
      isLoading,
      setSession,
      refreshUser,
      signOut,
    }),
    [accessToken, user, isLoading, setSession, refreshUser, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
