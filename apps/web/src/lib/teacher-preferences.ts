export type SessionDurationMinutes = 45 | 60 | 90;

export type TeacherPreferences = {
  roleTitle: string;
  defaultSessionDurationMinutes: SessionDurationMinutes;
  attendanceReminder: boolean;
  timezone: string;
  sessionReminders: boolean;
  pendingNoteAlerts: boolean;
};

const STORAGE_PREFIX = "instrimate.preferences.v1.";

export function getDefaultTeacherPreferences(): TeacherPreferences {
  const detectedTimezone =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      : "UTC";

  return {
    roleTitle: "",
    defaultSessionDurationMinutes: 60,
    attendanceReminder: true,
    timezone: detectedTimezone,
    sessionReminders: true,
    pendingNoteAlerts: false,
  };
}

export function readTeacherPreferences(userId?: string | null): TeacherPreferences {
  const defaults = getDefaultTeacherPreferences();
  if (typeof window === "undefined" || !userId) return defaults;

  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<TeacherPreferences>;
    const duration =
      parsed.defaultSessionDurationMinutes === 45 ||
      parsed.defaultSessionDurationMinutes === 60 ||
      parsed.defaultSessionDurationMinutes === 90
        ? parsed.defaultSessionDurationMinutes
        : defaults.defaultSessionDurationMinutes;

    return {
      roleTitle: typeof parsed.roleTitle === "string" ? parsed.roleTitle : defaults.roleTitle,
      defaultSessionDurationMinutes: duration,
      attendanceReminder:
        typeof parsed.attendanceReminder === "boolean"
          ? parsed.attendanceReminder
          : defaults.attendanceReminder,
      timezone: typeof parsed.timezone === "string" && parsed.timezone ? parsed.timezone : defaults.timezone,
      sessionReminders:
        typeof parsed.sessionReminders === "boolean"
          ? parsed.sessionReminders
          : defaults.sessionReminders,
      pendingNoteAlerts:
        typeof parsed.pendingNoteAlerts === "boolean"
          ? parsed.pendingNoteAlerts
          : defaults.pendingNoteAlerts,
    };
  } catch {
    return defaults;
  }
}

export function writeTeacherPreferences(
  userId: string,
  preferences: TeacherPreferences,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(preferences));
  } catch {
    // Ignore storage quota errors in private browsing modes.
  }
}
