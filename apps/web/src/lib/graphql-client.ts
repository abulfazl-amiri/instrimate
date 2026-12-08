export type GraphQLErrorDetail = {
  message: string;
  extensions?: Record<string, unknown>;
};

type GraphQLResponse<TData> = {
  data?: TData | null;
  errors?: GraphQLErrorDetail[];
};

export class GraphQLRequestError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly graphQLErrors: GraphQLErrorDetail[] = [],
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "GraphQLRequestError";
  }

  get isUnauthorized(): boolean {
    return (
      this.status === 401 ||
      this.graphQLErrors.some(
        ({ extensions }) =>
          extensions?.statusCode === 401 ||
          extensions?.code === "UNAUTHORIZED" ||
          extensions?.code === "UNAUTHENTICATED",
      )
    );
  }
}

type GraphQLRequestOptions = {
  accessToken?: string | null;
  refreshAccessToken?: (failedToken: string) => Promise<string>;
  onUnauthorized?: (failedToken: string) => void;
};

function isGraphQLResponse<TData>(value: unknown): value is GraphQLResponse<TData> {
  return typeof value === "object" && value !== null;
}

function getErrorDetails(value: unknown): GraphQLErrorDetail[] {
  if (!isGraphQLResponse<unknown>(value) || !Array.isArray(value.errors)) return [];
  return value.errors.filter(
    (error): error is GraphQLErrorDetail =>
      typeof error === "object" &&
      error !== null &&
      "message" in error &&
      typeof error.message === "string",
  );
}

function getErrorMessage(value: unknown, status: number): string {
  const graphQLErrors = getErrorDetails(value);
  if (graphQLErrors.length) return graphQLErrors.map(({ message }) => message).join("; ");

  if (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value.message === "string"
  ) {
    return value.message;
  }

  return `GraphQL request failed (${status})`;
}

async function requestWithToken<TData, TVariables extends object | undefined>(
  query: string,
  variables: TVariables | undefined,
  accessToken: string | null | undefined,
): Promise<TData> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let response: Response;
  try {
    response = await fetch("/graphql", {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify(variables === undefined ? { query } : { query, variables }),
    });
  } catch (cause) {
    throw new GraphQLRequestError("Unable to reach the GraphQL server", null, [], { cause });
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (cause) {
    throw new GraphQLRequestError(
      `Invalid GraphQL response (${response.status})`,
      response.status,
      [],
      { cause },
    );
  }

  const errors = getErrorDetails(payload);
  if (!response.ok || errors.length) {
    throw new GraphQLRequestError(
      getErrorMessage(payload, response.status),
      response.status,
      errors,
    );
  }

  if (!isGraphQLResponse<TData>(payload) || payload.data == null) {
    throw new GraphQLRequestError("GraphQL response did not contain data", response.status);
  }

  return payload.data;
}

export async function graphqlRequest<
  TData,
  TVariables extends object | undefined = undefined,
>(
  query: string,
  variables?: TVariables,
  options: GraphQLRequestOptions = {},
): Promise<TData> {
  try {
    return await requestWithToken<TData, TVariables>(query, variables, options.accessToken);
  } catch (cause) {
    if (
      !(cause instanceof GraphQLRequestError) ||
      !cause.isUnauthorized ||
      !options.accessToken ||
      !options.refreshAccessToken
    ) {
      throw cause;
    }

    const refreshedToken = await options.refreshAccessToken(options.accessToken);
    try {
      return await requestWithToken<TData, TVariables>(query, variables, refreshedToken);
    } catch (retryCause) {
      if (retryCause instanceof GraphQLRequestError && retryCause.isUnauthorized) {
        options.onUnauthorized?.(refreshedToken);
      }
      throw retryCause;
    }
  }
}
