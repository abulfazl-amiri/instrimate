import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import {
  clearStoredTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
  logout,
  refreshTokens,
  storeTokens,
  type TokenPair,
} from "../lib/api";

type AuthContextValue = {
  accessToken: string | null;
  isLoading: boolean;
  setSession: (tokens: TokenPair) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [storedAccessToken, storedRefreshToken] = await Promise.all([
          getStoredAccessToken(),
          getStoredRefreshToken(),
        ]);
        if (!storedRefreshToken) {
          if (!cancelled) setAccessToken(storedAccessToken);
          return;
        }
        const refreshed = await refreshTokens(storedRefreshToken);
        await storeTokens(refreshed);
        if (!cancelled) setAccessToken(refreshed.accessToken);
      } catch {
        await clearStoredTokens();
        if (!cancelled) setAccessToken(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setSession = async (tokens: TokenPair) => {
    await storeTokens(tokens);
    setAccessToken(tokens.accessToken);
  };

  const signOut = async () => {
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
  };

  const value = useMemo(
    () => ({ accessToken, isLoading, setSession, signOut }),
    [accessToken, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
