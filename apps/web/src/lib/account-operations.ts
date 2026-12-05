import { graphqlRequest } from "./graphql-client";

type RequestContext = {
  accessToken: string;
  refreshAccessToken?: (failedToken: string) => Promise<string>;
  onUnauthorized?: (failedToken: string) => void;
};

function requestOptions(context: RequestContext) {
  return {
    accessToken: context.accessToken,
    refreshAccessToken: context.refreshAccessToken,
    onUnauthorized: context.onUnauthorized,
  };
}

export type DeviceSession = {
  sessionId: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string | null;
  lastRefreshedAt: string | null;
  current: boolean;
};

export type RevocationResult = {
  sessionsRevoked: number;
  currentSessionRevoked: boolean;
};

export function fetchMySessions(context: RequestContext) {
  return graphqlRequest<{ mySessions: DeviceSession[] }>(
    `query MySessions {
      mySessions {
        sessionId
        userAgent
        ip
        createdAt
        lastRefreshedAt
        current
      }
    }`,
    undefined,
    requestOptions(context),
  ).then(({ mySessions }) => mySessions);
}

export function changeMyPassword(
  context: RequestContext,
  input: { oldPassword: string; newPassword: string },
) {
  return graphqlRequest<{ changeMyPassword: boolean }, { input: typeof input }>(
    `mutation ChangeMyPassword($input: ChangePasswordInput!) {
      changeMyPassword(input: $input)
    }`,
    { input },
    requestOptions(context),
  ).then(({ changeMyPassword }) => changeMyPassword);
}

export function revokeSession(context: RequestContext, sessionId: string) {
  return graphqlRequest<{ revokeSession: RevocationResult }, { sessionId: string }>(
    `mutation RevokeSession($sessionId: ID!) {
      revokeSession(sessionId: $sessionId) {
        sessionsRevoked
        currentSessionRevoked
      }
    }`,
    { sessionId },
    requestOptions(context),
  ).then(({ revokeSession }) => revokeSession);
}

export function revokeSessions(
  context: RequestContext,
  includeCurrentSession: boolean,
) {
  return graphqlRequest<
    { revokeSessions: RevocationResult },
    { includeCurrentSession: boolean }
  >(
    `mutation RevokeSessions($includeCurrentSession: Boolean!) {
      revokeSessions(includeCurrentSession: $includeCurrentSession) {
        sessionsRevoked
        currentSessionRevoked
      }
    }`,
    { includeCurrentSession },
    requestOptions(context),
  ).then(({ revokeSessions }) => revokeSessions);
}
