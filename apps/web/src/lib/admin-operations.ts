import { graphqlRequest } from "./graphql-client";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "TEACHER";
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PaginatedUsers = {
  items: AdminUser[];
  totalCount: number;
  page: number;
  limit: number;
};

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

const USER_FIELDS = `
  id
  name
  email
  role
  status
  emailVerifiedAt
  createdAt
  updatedAt
`;

export function fetchUsers(
  context: RequestContext,
  filter: {
    page: number;
    limit: number;
    name?: string;
    email?: string;
    role?: "ADMIN" | "TEACHER";
  },
) {
  return graphqlRequest<{ users: PaginatedUsers }, { filter: typeof filter }>(
    `query AdminUsers($filter: UserFilterInput) {
      users(filter: $filter) {
        items { ${USER_FIELDS} }
        totalCount page limit
      }
    }`,
    { filter },
    requestOptions(context),
  ).then(({ users }) => users);
}

export function fetchAdminUser(context: RequestContext, id: string) {
  return graphqlRequest<{ user: AdminUser }, { id: string }>(
    `query AdminUser($id: ID!) {
      user(id: $id) { ${USER_FIELDS} }
    }`,
    { id },
    requestOptions(context),
  ).then(({ user }) => user);
}

export function updateAdminUser(
  context: RequestContext,
  id: string,
  input: { name?: string; email?: string },
) {
  return graphqlRequest<{ updateUser: AdminUser }, { id: string; input: typeof input }>(
    `mutation UpdateAdminUser($id: ID!, $input: UpdateUserInput!) {
      updateUser(id: $id, input: $input) { ${USER_FIELDS} }
    }`,
    { id, input },
    requestOptions(context),
  ).then(({ updateUser }) => updateUser);
}

export function updateAdminUserRole(
  context: RequestContext,
  id: string,
  role: "ADMIN" | "TEACHER",
) {
  return graphqlRequest<{ updateUserRole: AdminUser }, { id: string; input: { role: typeof role } }>(
    `mutation UpdateAdminUserRole($id: ID!, $input: UpdateRoleInput!) {
      updateUserRole(id: $id, input: $input) { ${USER_FIELDS} }
    }`,
    { id, input: { role } },
    requestOptions(context),
  ).then(({ updateUserRole }) => updateUserRole);
}

export function deleteAdminUser(context: RequestContext, id: string) {
  return graphqlRequest<{ deleteUser: boolean }, { id: string }>(
    `mutation DeleteAdminUser($id: ID!) { deleteUser(id: $id) }`,
    { id },
    requestOptions(context),
  ).then(({ deleteUser }) => deleteUser);
}
