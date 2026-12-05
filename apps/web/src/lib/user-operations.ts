import { GraphQLRequestError, graphqlRequest } from "./graphql-client";
import type { AuthUser } from "./auth-api";

type CurrentUserData = { me: AuthUser };
type UpdateCurrentUserData = { updateMe: AuthUser };

export const CURRENT_USER_QUERY = `
  query CurrentUser {
    me {
      id
      name
      email
      role
      status
    }
  }
`;

const UPDATE_CURRENT_USER_MUTATION = `
  mutation UpdateCurrentUser($input: UpdateMeInput!) {
    updateMe(input: $input) {
      id
      name
      email
    }
  }
`;

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  const data = await graphqlRequest<CurrentUserData>(
    CURRENT_USER_QUERY,
    undefined,
    { accessToken: token },
  );
  if (!data.me) throw new Error("Unable to load your account");
  return data.me;
}

export function updateCurrentUser(
  input: { name?: string },
  accessToken: string,
  refreshAccessToken?: (failedToken: string) => Promise<string>,
  onUnauthorized?: (failedToken: string) => void,
): Promise<AuthUser> {
  return graphqlRequest<UpdateCurrentUserData, { input: { name?: string } }>(
    UPDATE_CURRENT_USER_MUTATION,
    { input },
    { accessToken, refreshAccessToken, onUnauthorized },
  ).then(({ updateMe }) => {
    if (!updateMe) throw new GraphQLRequestError("Mutation did not return the updated account", null);
    return updateMe;
  });
}
