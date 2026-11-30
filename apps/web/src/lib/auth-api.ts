export type AuthUser = {
  id: string;
  name: string;
  email: string;
};

export type AuthTokens = {
  token: string;
};

export class AuthApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AuthApiError";
  }
}

async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message =
      typeof body === "object" && body !== null && "message" in body &&
      typeof body.message === "string"
        ? body.message
        : `Request failed (${response.status})`;
    throw new AuthApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function authRequest<T>(
  path: string,
  body?: Record<string, string>,
): Promise<T> {
  const response = await fetch(`/api/v1/auth/${path}`, {
    method: "POST",
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return readResponse<T>(response);
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  const response = await fetch("/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query: "query CurrentUser { me { id name email } }" }),
  });
  const result = await readResponse<{
    data?: { me?: AuthUser };
    errors?: Array<{ message: string }>;
  }>(response);

  if (result.errors?.length || !result.data?.me) {
    throw new AuthApiError(result.errors?.[0]?.message ?? "Unable to load your account", 500);
  }

  return result.data.me;
}
