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
  const { locale, isRTL, t, directionStyle, textStyle, writingDirectionStyle } =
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

  const markAllPresent = () => {
    setSaved(false);
    setError("");
    setDrafts((current) => {
      const next: Record<string, DraftRecord> = { ...current };
      for (const record of records) {
        next[record.studentId] = {
          status: "PRESENT",
          note: current[record.studentId]?.note ?? record.note ?? "",
        };
      }
      return next;
    });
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
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace({ pathname: "/class/[id]", params: { id: classId } });
          }
        }}
      >
        <Text style={[styles.back, textStyle]}>{isRTL ? "→" : "←"} {t("back")}</Text>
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

      <View style={[styles.rosterHeader, directionStyle]}>
        <Text style={[styles.sectionTitle, textStyle]}>{t("enrolledStudents")}</Text>
        {records.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={markAllPresent}
            style={styles.markAllBtn}
          >
            <Text style={styles.markAllText}>{t("markAllPresent")}</Text>
          </Pressable>
        ) : null}
      </View>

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
                const selectedBoxStyle =
                  status === "PRESENT"
                    ? styles.statusPresentSelected
                    : status === "ABSENT"
                      ? styles.statusAbsentSelected
                      : status === "LATE"
                        ? styles.statusLateSelected
                        : styles.statusExcusedSelected;
                const selectedLabelStyle =
                  status === "PRESENT"
                    ? styles.statusPresentText
                    : status === "ABSENT"
                      ? styles.statusAbsentText
                      : status === "LATE"
                        ? styles.statusLateText
                        : styles.statusExcusedText;

                return (
                  <Pressable
                    key={status}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.statusOption,
                      selected && selectedBoxStyle,
                    ]}
                    onPress={() => updateDraft(record.studentId, { status })}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        selected && selectedLabelStyle,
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
              placeholder={t("notePlaceholder")}
              placeholderTextColor={theme.color.outline}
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
    padding: 20,
    backgroundColor: theme.color.surface,
  },
  container: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 36,
    backgroundColor: theme.color.surface,
  },
  back: {
    color: theme.color.secondary,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 18,
  },
  eyebrow: {
    color: theme.color.secondary,
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  title: {
    color: theme.color.onSurface,
    fontSize: 25,
    lineHeight: 32,
    fontWeight: "700",
    marginTop: 4,
  },
  date: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    marginTop: 6,
  },
  sessionStatus: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    marginTop: 4,
  },
  rosterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 24,
    marginBottom: 10,
  },
  sectionTitle: {
    color: theme.color.onSurface,
    fontSize: 18,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  markAllBtn: {
    backgroundColor: theme.color.secondaryContainer,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  markAllText: {
    color: theme.color.onSecondaryContainer,
    fontSize: 12,
    fontWeight: "600",
  },
  studentCard: {
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.6)",
    borderRadius: 14,
    backgroundColor: theme.color.surfaceContainerLowest,
    padding: 15,
    marginBottom: 10,
  },
  studentName: {
    color: theme.color.onSurface,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 10,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  statusOption: {
    minHeight: 36,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 999,
    backgroundColor: theme.color.surfaceContainerLowest,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 11,
  },
  statusPresentSelected: {
    borderColor: theme.color.secondary,
    backgroundColor: theme.color.secondaryContainer,
  },
  statusAbsentSelected: {
    borderColor: theme.color.error,
    backgroundColor: theme.color.errorContainer,
  },
  statusLateSelected: {
    borderColor: theme.color.amberBorder,
    backgroundColor: theme.color.amberSurface,
  },
  statusExcusedSelected: {
    borderColor: theme.color.onPrimaryFixedVariant,
    backgroundColor: theme.color.primaryFixed,
  },
  statusOptionText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "600",
  },
  statusPresentText: {
    color: theme.color.onSecondaryContainer,
  },
  statusAbsentText: {
    color: theme.color.onErrorContainer,
  },
  statusLateText: {
    color: theme.color.amberText,
  },
  statusExcusedText: {
    color: theme.color.onPrimaryFixedVariant,
  },
  noteInput: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 10,
    backgroundColor: theme.color.surface,
    paddingHorizontal: 12,
    marginTop: 10,
    color: theme.color.onSurface,
  },
  emptyCard: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.55)",
    borderRadius: 14,
    backgroundColor: theme.color.surfaceContainerLowest,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  emptyText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    textAlign: "center",
  },
  error: {
    color: theme.color.error,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  success: {
    color: theme.color.secondary,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 12,
  },
  link: {
    color: theme.color.secondary,
    fontWeight: "700",
    marginTop: 8,
  },
  saveButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: theme.color.primary,
    paddingHorizontal: 16,
    marginTop: 18,
  },
  saveButtonText: {
    color: theme.color.onPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
