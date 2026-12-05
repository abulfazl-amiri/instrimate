export const queryKeys = {
  currentUser: ["current-user"] as const,
  mySessions: (token: string) => ["my-sessions", token] as const,
  teacherDashboard: (token: string) => ["teacher-dashboard", token] as const,
  classes: (token: string, page?: number, status?: string, search?: string) =>
    ["classes", token, page, status, search] as const,
  classDetail: (token: string, id: string) => ["class-detail", token, id] as const,
  students: (token: string, page?: number, search?: string) =>
    ["students", token, page, search] as const,
  studentDetail: (token: string, id: string) => ["student-detail", token, id] as const,
  classSessions: (token: string, classId: string, page?: number, from?: string, to?: string) =>
    ["class-sessions", token, classId, page, from, to] as const,
  classSessionDetail: (token: string, id: string) => ["class-session-detail", token, id] as const,
  attendance: (token: string, classSessionId: string) =>
    ["attendance", token, classSessionId] as const,
};

export const mutationKeys = {
  updateCurrentUser: ["update-current-user"] as const,
};
