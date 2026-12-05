import * as SecureStore from "expo-secure-store";

const ACCESS_TOKEN_KEY = "instrimate.accessToken";
const REFRESH_TOKEN_KEY = "instrimate.refreshToken";

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
};

export type ApiError = Error & {
  status: number;
  errorCode?: string;
};

const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:3000";

export async function getStoredAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function getStoredRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function storeTokens(tokens: TokenPair): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export async function clearStoredTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

async function readError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null) as
    | { message?: string; errorCode?: string }
    | null;
  const error = new Error(body?.message ?? "The request could not be completed") as ApiError;
  error.status = response.status;
  error.errorCode = body?.errorCode;
  return error;
}

export async function postAuth<T>(
  path: string,
  body: object,
  refreshToken?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Client-Type": "mobile",
  };
  if (refreshToken) headers["X-Refresh-Token"] = refreshToken;

  const response = await fetch(`${API_URL}/api/v1/auth/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await readError(response);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function signIn(email: string, password: string): Promise<TokenPair> {
  const result = await postAuth<{ token: string; refreshToken: string }>("signin", {
    email,
    password,
  });
  return { accessToken: result.token, refreshToken: result.refreshToken };
}

export async function signUp(name: string, email: string, password: string): Promise<void> {
  await postAuth<{ message: string }>("signup", { name, email, password });
}

export async function verifyEmail(email: string, code: string): Promise<TokenPair> {
  const result = await postAuth<{ token: string; refreshToken: string }>("verify-email", {
    email,
    code,
  });
  return { accessToken: result.token, refreshToken: result.refreshToken };
}

export async function resendVerification(email: string): Promise<{ retryAfterSeconds: number }> {
  return postAuth<{ retryAfterSeconds: number }>("resend-verification", { email });
}

export async function refreshTokens(refreshToken: string): Promise<TokenPair> {
  const result = await postAuth<{ token: string; refreshToken: string }>(
    "refresh",
    {},
    refreshToken,
  );
  return { accessToken: result.token, refreshToken: result.refreshToken };
}

export async function logout(refreshToken: string): Promise<void> {
  await postAuth<void>("logout", {}, refreshToken);
}

export async function graphql<T>(
  query: string,
  accessToken: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const execute = async (token: string) => {
    const response = await fetch(`${API_URL}/graphql`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Client-Type": "mobile",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query, variables }),
    });
    const body = await response.json().catch(() => null) as {
      data?: T;
      errors?: { message: string; extensions?: { statusCode?: number } }[];
    } | null;
    return { response, body };
  };

  let result = await execute(accessToken);
  const status =
    result.body?.errors?.[0]?.extensions?.statusCode ?? result.response.status;
  if (status === 401) {
    const storedRefreshToken = await getStoredRefreshToken();
    if (storedRefreshToken) {
      try {
        const refreshed = await refreshTokens(storedRefreshToken);
        await storeTokens(refreshed);
        result = await execute(refreshed.accessToken);
      } catch {
        await clearStoredTokens();
      }
    }
  }

  if (!result.response.ok || result.body?.errors) {
    const error = new Error(
      result.body?.errors?.[0]?.message ?? "The request could not be completed",
    ) as ApiError;
    error.status =
      result.body?.errors?.[0]?.extensions?.statusCode ?? result.response.status;
    throw error;
  }
  return result.body?.data as T;
}
