import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";

import {
  deleteClass,
  fetchClass,
  type ClassDetail,
} from "../api";
import { fetchStudents, type StudentRecord } from "../../../features/students/api";
import { enrollStudent, unenrollStudent } from "../../../features/enrollments/api";
import {
  fetchClassSessions,
  formatSessionDateTime,
  type ClassSessionRecord,
} from "../../../features/sessions/api";
import { useAuth, useLocalization } from "../../../providers";
import { theme } from "../../../theme";

export default function ClassDetailScreen() {
  const { accessToken } = useAuth();
  const { locale, t, directionStyle, textStyle } = useLocalization();
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const [record, setRecord] = useState<ClassDetail | null>(null);
  const [sessions, setSessions] = useState<ClassSessionRecord[]>([]);
  const [allStudents, setAllStudents] = useState<StudentRecord[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    setError("");
    try {
      const [classRecord, sessionResult] = await Promise.all([
        fetchClass(accessToken, id),
        fetchClassSessions(accessToken, id),
      ]);
      setRecord(classRecord);
      setSessions(sessionResult.items);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("loadError"),
      );
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (!accessToken || !id) return;
      let active = true;
      setError("");
      void Promise.all([
        fetchClass(accessToken, id),
        fetchClassSessions(accessToken, id),
      ])
        .then(([classRecord, sessionResult]) => {
          if (!active) return;
          setRecord(classRecord);
          setSessions(sessionResult.items);
        })
        .catch((requestError) => {
          if (active) {
            setError(
              requestError instanceof Error
                ? requestError.message
                : t("loadError"),
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [accessToken, id, t]),
  );

  const openPicker = async () => {
    if (!accessToken) return;
    try {
      const result = await fetchStudents(accessToken, { page: 1, limit: 100 });
      setAllStudents(result.items);
      setShowPicker(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("enrollmentError"),
      );
    }
  };

  const enroll = async (studentId: string) => {
    if (!accessToken) return;
    setBusyId(studentId);
    setError("");
    try {
      await enrollStudent(accessToken, id, studentId);
      await load();
      setShowPicker(false);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("enrollmentError"),
      );
    } finally {
      setBusyId("");
    }
  };

  const unenroll = async (studentId: string) => {
    if (!accessToken) return;
    setBusyId(studentId);
    setError("");
    try {
      await unenrollStudent(accessToken, id, studentId);
      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("enrollmentError"),
      );
    } finally {
      setBusyId("");
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      t("confirmDeleteClass"),
      t("deleteWarning"),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: () => void remove(),
        },
      ],
    );
  };

  const remove = async () => {
    if (!accessToken) return;
    setBusyId("delete");
    setError("");
    try {
      await deleteClass(accessToken, id);
      router.replace("/");
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("deleteError"),
      );
    } finally {
      setBusyId("");
    }
  };

  if (loading) {
    return (
      <View style={[styles.centered, directionStyle]}>
        <ActivityIndicator color={theme.color.teal} />
      </View>
    );
  }

  if (!record) {
    return (
      <View style={[styles.centered, directionStyle]}>
        <Text style={[styles.error, textStyle]}>{error || t("loadError")}</Text>
        <Pressable onPress={() => void load()}>
          <Text style={[styles.link, textStyle]}>{t("retry")}</Text>
        </Pressable>
      </View>
    );
  }

  const enrolledIds = new Set(record.students.map((student) => student.id));
  const availableStudents = allStudents.filter((student) => !enrolledIds.has(student.id));

  return (
    <ScrollView
      style={directionStyle}
      contentContainerStyle={[styles.container, directionStyle]}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={[styles.back, textStyle]}>← {t("back")}</Text>
      </Pressable>

      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={[styles.title, textStyle]}>{record.name}</Text>
          {record.description ? (
            <Text style={[styles.description, textStyle]}>{record.description}</Text>
          ) : null}
        </View>
        <View
          style={[
            styles.statusBadge,
            record.status === "ACTIVE" ? styles.statusActive : styles.statusArchived,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              record.status === "ARCHIVED" && styles.statusArchivedText,
            ]}
          >
            {t(record.status === "ACTIVE" ? "active" : "archived")}
          </Text>
        </View>
      </View>

      <View style={[styles.actionRow, directionStyle]}>
        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push({ pathname: "/class-form", params: { id } })}
        >
          <Text style={styles.secondaryButtonText}>{t("edit")}</Text>
        </Pressable>
        <Pressable
          disabled={busyId === "delete"}
          style={styles.deleteButton}
          onPress={confirmDelete}
        >
          <Text style={styles.deleteButtonText}>{t("delete")}</Text>
        </Pressable>
      </View>

      {error ? (
        <View>
          <Text style={[styles.error, textStyle]}>{error}</Text>
          <Pressable onPress={() => void load()}>
            <Text style={[styles.link, textStyle]}>{t("retry")}</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, textStyle]}>{t("sessions")}</Text>
        <Pressable
          style={styles.smallButton}
          onPress={() =>
            router.push({ pathname: "/session-form", params: { id } })
          }
        >
          <Text style={styles.smallButtonText}>+ {t("addSession")}</Text>
        </Pressable>
      </View>
      {sessions.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={[styles.emptyText, textStyle]}>{t("sessionsEmpty")}</Text>
        </View>
      ) : (
        sessions.map((session) => (
          <Pressable
            key={session.id}
            accessibilityRole="button"
            style={styles.sessionRow}
            onPress={() =>
              router.push({
                pathname: "/class/[id]/session/[sessionId]",
                params: { id, sessionId: session.id },
              })
            }
          >
            <View style={styles.studentCopy}>
              <Text style={[styles.rowName, textStyle]}>
                {session.topic || t("session")}
              </Text>
              <Text style={[styles.rowMeta, textStyle]}>
                {formatSessionDateTime(session.startsAt, locale)}
                {session.endsAt
                  ? ` – ${formatSessionDateTime(session.endsAt, locale)}`
                  : ""}
              </Text>
            </View>
            <Text style={styles.sessionStatus}>
              {t(
                session.status === "SCHEDULED"
                  ? "scheduled"
                  : session.status === "HELD"
                    ? "held"
                    : "cancelled",
              )}
            </Text>
            <Text style={[styles.attendanceLink, textStyle]}>
              {t("openAttendance")}
            </Text>
          </Pressable>
        ))
      )}

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, textStyle]}>{t("enrolledStudents")}</Text>
        <Pressable style={styles.smallButton} onPress={() => void openPicker()}>
          <Text style={styles.smallButtonText}>+ {t("addStudentToClass")}</Text>
        </Pressable>
      </View>

      {showPicker ? (
        <View style={styles.picker}>
          {availableStudents.length === 0 ? (
            <Text style={[styles.emptyText, textStyle]}>{t("studentListEmpty")}</Text>
          ) : (
            availableStudents.map((student) => (
              <Pressable
                key={student.id}
                disabled={busyId === student.id}
                style={styles.pickerRow}
                onPress={() => void enroll(student.id)}
              >
                <Text style={[styles.rowName, textStyle]}>{student.name}</Text>
                {busyId === student.id ? (
                  <ActivityIndicator color={theme.color.teal} />
                ) : (
                  <Text style={styles.pickerAction}>+ {t("addStudent")}</Text>
                )}
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {record.students.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={[styles.emptyText, textStyle]}>{t("noEnrolledStudents")}</Text>
        </View>
      ) : (
        record.students.map((student) => (
          <View key={student.id} style={styles.studentRow}>
            <View style={styles.studentCopy}>
              <Text style={[styles.rowName, textStyle]}>{student.name}</Text>
              {student.phone ? (
                <Text style={[styles.rowMeta, textStyle]}>{student.phone}</Text>
              ) : null}
            </View>
            <Pressable
              disabled={busyId === student.id}
              onPress={() => void unenroll(student.id)}
            >
              <Text style={styles.removeText}>{t("remove")}</Text>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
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
  headingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: theme.spacing.md,
  },
  headingCopy: {
    flex: 1,
  },
  title: {
    color: theme.color.navy,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "700",
  },
  description: {
    color: theme.color.body,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 6,
  },
  statusBadge: {
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  statusActive: {
    borderColor: "#A7F3D0",
    backgroundColor: theme.color.emeraldSurface,
  },
  statusArchived: {
    borderColor: theme.color.amberBorder,
    backgroundColor: theme.color.amberSurface,
  },
  statusText: {
    color: theme.color.emeraldText,
    fontSize: 12,
    fontWeight: "700",
  },
  statusArchivedText: {
    color: theme.color.amberText,
  },
  actionRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  secondaryButton: {
    height: 44,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    color: theme.color.navy,
    fontSize: 14,
    fontWeight: "700",
  },
  deleteButton: {
    height: 44,
    borderRadius: theme.radius.md,
    backgroundColor: "#FFF1F2",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  deleteButtonText: {
    color: "#9F1239",
    fontSize: 14,
    fontWeight: "700",
  },
  error: {
    color: theme.color.rose,
    fontSize: 14,
    lineHeight: 21,
    marginTop: theme.spacing.sm,
  },
  link: {
    color: theme.color.teal,
    fontWeight: "700",
    marginTop: theme.spacing.sm,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.color.navy,
    fontSize: 18,
    fontWeight: "700",
  },
  sessionRow: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
    paddingHorizontal: 14,
    marginBottom: theme.spacing.sm,
  },
  sessionStatus: {
    color: theme.color.tealDark,
    fontSize: 12,
    fontWeight: "700",
  },
  attendanceLink: {
    color: theme.color.teal,
    fontSize: 11,
    fontWeight: "700",
  },
  smallButton: {
    height: 36,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.teal,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  smallButtonText: {
    color: theme.color.white,
    fontSize: 12,
    fontWeight: "700",
  },
  picker: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    marginBottom: theme.spacing.sm,
  },
  pickerRow: {
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  pickerAction: {
    color: theme.color.tealDark,
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    color: theme.color.muted,
    fontSize: 14,
  },
  studentRow: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    marginBottom: theme.spacing.sm,
  },
  studentCopy: {
    flex: 1,
  },
  rowName: {
    color: theme.color.navy,
    fontSize: 15,
    fontWeight: "700",
  },
  rowMeta: {
    color: theme.color.muted,
    fontSize: 12,
    marginTop: 2,
  },
  removeText: {
    color: "#9F1239",
    fontSize: 12,
    fontWeight: "700",
  },
});
