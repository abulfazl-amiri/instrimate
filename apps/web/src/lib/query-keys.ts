export const queryKeys = {
  currentUser: ["current-user"] as const,
  teacherDashboard: (token: string) => ["teacher-dashboard", token] as const,
};

export const mutationKeys = {
  updateCurrentUser: ["update-current-user"] as const,
};
