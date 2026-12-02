export const queryKeys = {
  currentUser: ["current-user"] as const,
  teacherDashboard: (token: string) => ["teacher-dashboard", token] as const,
  classes: (token: string, page?: number, status?: string, search?: string) =>
    ["classes", token, page, status, search] as const,
  classDetail: (token: string, id: string) => ["class-detail", token, id] as const,
  students: (token: string, page?: number, search?: string) =>
    ["students", token, page, search] as const,
  studentDetail: (token: string, id: string) => ["student-detail", token, id] as const,
};

export const mutationKeys = {
  updateCurrentUser: ["update-current-user"] as const,
};
