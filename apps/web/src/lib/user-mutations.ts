"use client";

import { useMutation } from "@tanstack/react-query";
import { useAuth } from "./auth-context";
import { mutationKeys } from "./query-keys";
import { updateCurrentUser } from "./user-operations";

export function useUpdateCurrentUser() {
  const { token, user: currentUser, refreshAccessToken, handleUnauthorized, updateUser } = useAuth();

  return useMutation({
    mutationKey: mutationKeys.updateCurrentUser,
    mutationFn: (input: { name?: string }) => {
      if (!token) throw new Error("You must be signed in to update your account");
      return updateCurrentUser(input, token, refreshAccessToken, handleUnauthorized);
    },
    onSuccess: (user) => {
      if (currentUser) updateUser(user, currentUser.id);
    },
  });
}
