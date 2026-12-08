import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import {
  deleteStudent,
  fetchStudent,
  type StudentDetail,
} from "../api";
import { fetchClasses, type ClassRecord } from "../../../features/classes/api";
import { enrollStudent, unenrollStudent } from "../../../features/enrollments/api";
import { useAuth, useLocalization } from "../../../providers";
import { theme } from "../../../theme";

export default function StudentDetailScreen() {
  const { accessToken } = useAuth();
  const { isRTL, t, directionStyle, textStyle } = useLocalization();
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const [record, setRecord] = useState<StudentDetail | null>(null);
  const [allClasses, setAllClasses] = useState<ClassRecord[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    setError("");
    try {
      setRecord(await fetchStudent(accessToken, id));
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("loadError"),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!accessToken || !id) return;
    void fetchStudent(accessToken, id)
      .then(setRecord)
      .catch((requestError) =>
        setError(
          requestError instanceof Error ? requestError.message : t("loadError"),
        ),
      )
      .finally(() => setLoading(false));
  }, [accessToken, id, t]);

  const openPicker = async () => {
    if (!accessToken) return;
    try {
      const result = await fetchClasses(accessToken, { page: 1, limit: 100 });
      setAllClasses(result.items);
      setShowPicker(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("enrollmentError"),
      );
    }
  };

  const enroll = async (classId: string) => {
    if (!accessToken) return;
    setBusyId(classId);
    setError("");
    try {
      await enrollStudent(accessToken, classId, id);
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

  const unenroll = async (classId: string) => {
    if (!accessToken) return;
    setBusyId(classId);
    setError("");
    try {
      await unenrollStudent(accessToken, classId, id);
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
    Alert.alert(t("confirmDeleteStudent"), t("deleteWarning"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: () => void remove(),
      },
    ]);
  };

  const remove = async () => {
    if (!accessToken) return;
    setBusyId("delete");
    setError("");
    try {
      await deleteStudent(accessToken, id);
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

  const enrolledIds = new Set(record.classes.map((item) => item.id));
  const availableClasses = allClasses.filter((item) => !enrolledIds.has(item.id));

  return (
    <ScrollView
      style={directionStyle}
      contentContainerStyle={[styles.container, directionStyle]}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={[styles.back, textStyle]}>{isRTL ? "→" : "←"} {t("back")}</Text>
      </Pressable>

      <Text style={[styles.title, textStyle]}>{record.name}</Text>
      {record.phone ? (
        <Text style={[styles.description, textStyle]}>{record.phone}</Text>
      ) : null}
      {record.guardianName ? (
        <View style={styles.guardianCard}>
          <Text style={[styles.guardianLabel, textStyle]}>{t("guardianName")}</Text>
          <Text style={[styles.guardianValue, textStyle]}>{record.guardianName}</Text>
          {record.guardianPhone ? (
            <Text style={[styles.guardianValue, textStyle]}>{record.guardianPhone}</Text>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.actionRow, directionStyle]}>
        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push({ pathname: "/student-form", params: { id } })}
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

      {error ? <Text style={[styles.error, textStyle]}>{error}</Text> : null}

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, textStyle]}>{t("enrolledClasses")}</Text>
        <Pressable style={styles.smallButton} onPress={() => void openPicker()}>
          <Text style={styles.smallButtonText}>+ {t("classes")}</Text>
        </Pressable>
      </View>

      {showPicker ? (
        <View style={styles.picker}>
          {availableClasses.length === 0 ? (
            <Text style={[styles.emptyText, textStyle]}>{t("classListEmpty")}</Text>
          ) : (
            availableClasses.map((item) => (
              <Pressable
                key={item.id}
                disabled={busyId === item.id}
                style={styles.pickerRow}
                onPress={() => void enroll(item.id)}
              >
                <Text style={[styles.rowName, textStyle]}>{item.name}</Text>
                {busyId === item.id ? (
                  <ActivityIndicator color={theme.color.teal} />
                ) : (
                  <Text style={styles.pickerAction}>+ {t("addStudent")}</Text>
                )}
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {record.classes.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={[styles.emptyText, textStyle]}>{t("noEnrolledClasses")}</Text>
        </View>
      ) : (
        record.classes.map((item) => (
          <View key={item.id} style={styles.classRow}>
            <View style={styles.rowCopy}>
              <Text style={[styles.rowName, textStyle]}>{item.name}</Text>
              {item.description ? (
                <Text style={[styles.rowMeta, textStyle]} numberOfLines={1}>
                  {item.description}
                </Text>
              ) : null}
            </View>
            <Pressable
              disabled={busyId === item.id}
              onPress={() => void unenroll(item.id)}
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
  title: {
    color: theme.color.onSurface,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  description: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
  },
  guardianCard: {
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.6)",
    borderRadius: 14,
    backgroundColor: theme.color.surfaceContainerLowest,
    padding: 16,
    marginTop: 16,
  },
  guardianLabel: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 4,
  },
  guardianValue: {
    color: theme.color.onSurface,
    fontSize: 15,
    lineHeight: 22,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  secondaryButton: {
    height: 44,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 12,
    backgroundColor: theme.color.surfaceContainerLowest,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    color: theme.color.onSurface,
    fontSize: 14,
    fontWeight: "600",
  },
  deleteButton: {
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.color.errorContainer,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  deleteButtonText: {
    color: theme.color.onErrorContainer,
    fontSize: 14,
    fontWeight: "600",
  },
  error: {
    color: theme.color.error,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  link: {
    color: theme.color.secondary,
    fontWeight: "700",
    marginTop: 8,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 28,
    marginBottom: 10,
  },
  sectionTitle: {
    color: theme.color.onSurface,
    fontSize: 18,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  smallButton: {
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.color.primaryContainer,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  smallButtonText: {
    color: theme.color.onPrimary,
    fontSize: 12,
    fontWeight: "600",
  },
  picker: {
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.6)",
    borderRadius: 14,
    backgroundColor: theme.color.surfaceContainerLowest,
    marginBottom: 10,
    overflow: "hidden",
  },
  pickerRow: {
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.surfaceContainerLow,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  pickerAction: {
    color: theme.color.secondary,
    fontSize: 12,
    fontWeight: "600",
  },
  emptyCard: {
    minHeight: 104,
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
  },
  classRow: {
    minHeight: 68,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.6)",
    borderRadius: 14,
    backgroundColor: theme.color.surfaceContainerLowest,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  rowCopy: {
    flex: 1,
  },
  rowName: {
    color: theme.color.onSurface,
    fontSize: 15,
    fontWeight: "600",
  },
  rowMeta: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    marginTop: 2,
  },
  removeText: {
    color: theme.color.error,
    fontSize: 12,
    fontWeight: "600",
  },
});
