import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import {
  fetchAttendance,
  fetchClassSession,
  formatSessionDateTime,
  markAttendance,
  type AttendanceRecord,
  type AttendanceStatus,
  type ClassSessionRecord,
} from "../api";
import { useAuth, useLocalization } from "../../../providers";
import { theme } from "../../../theme";

type DraftRecord = {
  status: AttendanceStatus | null;
  note: string;
};

const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
];

const STATUS_MESSAGE_KEYS: Record<
  AttendanceStatus,
  "present" | "absent" | "late" | "excused"
> = {
  PRESENT: "present",
  ABSENT: "absent",
  LATE: "late",
  EXCUSED: "excused",
};

export default function SessionAttendanceScreen() {
  const { accessToken } = useAuth();
  const { locale, t, directionStyle, textStyle, writingDirectionStyle } =
    useLocalization();
  const params = useLocalSearchParams<{ id: string; sessionId: string }>();
  const classId = typeof params.id === "string" ? params.id : "";
  const sessionId =
    typeof params.sessionId === "string" ? params.sessionId : "";
  const [session, setSession] = useState<ClassSessionRecord | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftRecord>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const loadData = useCallback(() => {
    if (!accessToken || !sessionId) {
      return Promise.reject(new Error(t("attendanceLoadError")));
    }
    return Promise.all([
      fetchClassSession(accessToken, sessionId),
      fetchAttendance(accessToken, sessionId),
    ]);
  }, [accessToken, sessionId, t]);

  const applyData = useCallback(
    (
      sessionRecord: ClassSessionRecord,
      attendanceRecords: AttendanceRecord[],
    ) => {
      setSession(sessionRecord);
      setRecords(attendanceRecords);
      setDrafts(
        Object.fromEntries(
          attendanceRecords.map((record) => [
            record.studentId,
            { status: record.status, note: record.note ?? "" },
          ]),
        ),
      );
    },
    [],
  );

  useEffect(() => {
    let active = true;
    void loadData()
      .then(([sessionRecord, attendanceRecords]) => {
        if (active) applyData(sessionRecord, attendanceRecords);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : t("attendanceLoadError"),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyData, loadData, t]);

  const retry = () => {
    setLoading(true);
    setError("");
    void loadData()
      .then(([sessionRecord, attendanceRecords]) =>
        applyData(sessionRecord, attendanceRecords),
      )
      .catch((requestError: unknown) => {
        setError(
          requestError instanceof Error
            ? requestError.message
            : t("attendanceLoadError"),
        );
      })
      .finally(() => setLoading(false));
  };

  const updateDraft = (
    studentId: string,
    value: Partial<DraftRecord>,
  ) => {
    setSaved(false);
    setDrafts((current) => ({
      ...current,
      [studentId]: {
        status: current[studentId]?.status ?? null,
        note: current[studentId]?.note ?? "",
        ...value,
      },
    }));
  };

  const save = async () => {
    if (!accessToken) return;
    setError("");
    setSaved(false);
    const payload: {
      studentId: string;
      status: AttendanceStatus;
      note: string | null;
    }[] = [];
    for (const record of records) {
      const draft = drafts[record.studentId];
      const status = draft?.status ?? record.status;
      const note = draft?.note ?? record.note ?? "";
      if (!status) {
        setError(t("attendanceStatusRequired"));
        return;
      }
      if (note.length > 200) {
        setError(t("noteTooLong"));
        return;
      }
      payload.push({
        studentId: record.studentId,
        status,
        note: note.trim() || null,
      });
    }

    setSaving(true);
    try {
      await markAttendance(accessToken, sessionId, payload);
      setSaved(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("attendanceSaveError"),
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.centered, directionStyle]}>
        <ActivityIndicator color={theme.color.teal} />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={[styles.centered, directionStyle]}>
        <Text style={[styles.error, textStyle]}>
          {error || t("attendanceLoadError")}
        </Text>
        <Pressable onPress={retry}>
          <Text style={[styles.link, textStyle]}>{t("retry")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={directionStyle}
      contentContainerStyle={[styles.container, directionStyle]}
    >
      <Pressable
        onPress={() =>
          router.replace({ pathname: "/class/[id]", params: { id: classId } })
        }
      >
        <Text style={[styles.back, textStyle]}>← {t("back")}</Text>
      </Pressable>
      <Text style={[styles.eyebrow, textStyle]}>{t("attendanceTitle")}</Text>
      <Text style={[styles.title, textStyle]}>
        {session.topic || t("session")}
      </Text>
      <Text style={[styles.date, textStyle]}>
        {formatSessionDateTime(session.startsAt, locale)}
        {session.endsAt
          ? ` – ${formatSessionDateTime(session.endsAt, locale)}`
          : ""}
      </Text>
      <Text style={[styles.sessionStatus, textStyle]}>
        {t(
          session.status === "SCHEDULED"
            ? "scheduled"
            : session.status === "HELD"
              ? "held"
              : "cancelled",
        )}
      </Text>

      <Text style={[styles.sectionTitle, textStyle]}>{t("enrolledStudents")}</Text>
      {records.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={[styles.emptyText, textStyle]}>{t("attendanceEmpty")}</Text>
        </View>
      ) : (
        records.map((record) => (
          <View key={record.studentId} style={styles.studentCard}>
            <Text style={[styles.studentName, textStyle]}>
              {record.studentName}
            </Text>
            <View style={[styles.statusRow, directionStyle]}>
              {ATTENDANCE_STATUSES.map((status) => {
                const selected =
                  (drafts[record.studentId]?.status ?? record.status) === status;
                return (
                  <Pressable
                    key={status}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.statusOption,
                      selected && styles.statusOptionSelected,
                    ]}
                    onPress={() => updateDraft(record.studentId, { status })}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        selected && styles.statusOptionTextSelected,
                      ]}
                    >
                      {t(STATUS_MESSAGE_KEYS[status])}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={drafts[record.studentId]?.note ?? ""}
              onChangeText={(note) => updateDraft(record.studentId, { note })}
              placeholder={t("description")}
              maxLength={200}
              style={[styles.noteInput, writingDirectionStyle]}
            />
          </View>
        ))
      )}

      {error ? <Text style={[styles.error, textStyle]}>{error}</Text> : null}
      {saved ? (
        <Text style={[styles.success, textStyle]}>{t("attendanceSaved")}</Text>
      ) : null}
      {records.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          style={[styles.saveButton, saving && styles.buttonDisabled]}
          onPress={() => void save()}
        >
          {saving ? (
            <ActivityIndicator color={theme.color.white} />
          ) : (
            <Text style={styles.saveButtonText}>{t("saveAttendance")}</Text>
          )}
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.lg,
    backgroundColor: theme.color.canvas,
  },
  container: {
    flexGrow: 1,
    padding: theme.spacing.lg,
    backgroundColor: theme.color.canvas,
  },
  back: {
    color: theme.color.teal,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: theme.spacing.lg,
  },
  eyebrow: {
    color: theme.color.tealDark,
    fontSize: 13,
    fontWeight: "700",
  },
  title: {
    color: theme.color.navy,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
    marginTop: theme.spacing.xs,
  },
  date: {
    color: theme.color.body,
    fontSize: 14,
    marginTop: theme.spacing.sm,
  },
  sessionStatus: {
    color: theme.color.muted,
    fontSize: 12,
    marginTop: theme.spacing.xs,
  },
  sectionTitle: {
    color: theme.color.navy,
    fontSize: 18,
    fontWeight: "700",
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.sm,
  },
  studentCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  studentName: {
    color: theme.color.navy,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
  },
  statusOption: {
    minHeight: 36,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: 999,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  statusOptionSelected: {
    borderColor: theme.color.teal,
    backgroundColor: "#F0FDFA",
  },
  statusOptionText: {
    color: theme.color.body,
    fontSize: 12,
    fontWeight: "600",
  },
  statusOptionTextSelected: {
    color: theme.color.tealDark,
  },
  noteInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    paddingHorizontal: 12,
    marginTop: theme.spacing.sm,
    color: theme.color.navy,
  },
  emptyCard: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.md,
  },
  emptyText: {
    color: theme.color.muted,
    fontSize: 14,
    textAlign: "center",
  },
  error: {
    color: theme.color.rose,
    fontSize: 14,
    lineHeight: 21,
    marginTop: theme.spacing.sm,
  },
  success: {
    color: theme.color.emeraldText,
    fontSize: 14,
    fontWeight: "600",
    marginTop: theme.spacing.md,
  },
  link: {
    color: theme.color.teal,
    fontWeight: "700",
    marginTop: theme.spacing.sm,
  },
  saveButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.teal,
    paddingHorizontal: 16,
    marginTop: theme.spacing.lg,
  },
  saveButtonText: {
    color: theme.color.white,
    fontSize: 15,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
