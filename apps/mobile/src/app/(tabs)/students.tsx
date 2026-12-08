import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";

import {
  GroupIcon,
  PlusIcon,
  SearchIcon,
} from "../../components/AppIcons";
import { MobileHeader } from "../../components/MobileHeader";
import { Screen } from "../../components/Screen";
import {
  fetchClasses,
  fetchStudents,
  type ClassRecord,
  type StudentRecord,
} from "../../lib/api";
import { useAuth, useLocalization } from "../../providers";
import { theme } from "../../theme";

export default function StudentsTabScreen() {
  const { accessToken } = useAuth();
  const { t, directionStyle, textStyle } = useLocalization();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);

  const loadDirectory = useCallback(
    async (refreshing = false) => {
      if (!accessToken) return;
      if (refreshing) setIsRefreshing(true);
      else setIsLoading(true);
      setHasError(false);

      try {
        const [studentRes, classRes] = await Promise.all([
          fetchStudents(accessToken, { page: 1, limit: 100, sort: "NAME_ASC" }),
          fetchClasses(accessToken, {
            page: 1,
            limit: 100,
            status: "ACTIVE",
            sort: "NAME_ASC",
          }),
        ]);
        setStudents(studentRes.items);
        setClasses(classRes.items);
      } catch {
        setHasError(true);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [accessToken],
  );

  useFocusEffect(
    useCallback(() => {
      void loadDirectory(false);
    }, [loadDirectory]),
  );

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      const enrolledClasses = student.classes ?? [];
      const matchesClass =
        selectedClassId === "all" ||
        enrolledClasses.some((cls) => cls.id === selectedClassId);
      if (!matchesClass) return false;
      if (!query) return true;
      const classNames = enrolledClasses.map((cls) => cls.name.toLowerCase());
      return (
        student.name.toLowerCase().includes(query) ||
        classNames.some((name) => name.includes(query))
      );
    });
  }, [searchQuery, selectedClassId, students]);

  return (
    <Screen>
      <MobileHeader sectionLabel={t("students")} />
      <ScrollView
        style={directionStyle}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void loadDirectory(true)}
            tintColor={theme.color.secondary}
          />
        }
      >
        <View style={[styles.headerRow, directionStyle]}>
          <View style={[styles.titleCluster, directionStyle]}>
            <Text style={[styles.title, textStyle]}>{t("students")}</Text>
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>
                {t("activeBadgeCount", { count: students.length })}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("addStudent")}
            onPress={() => router.push("/student-form")}
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          >
            <PlusIcon size={16} color={theme.color.onPrimary} />
          </Pressable>
        </View>

        <View style={[styles.searchBox, directionStyle]}>
          <SearchIcon size={18} color={theme.color.onSurfaceVariant} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t("searchStudents")}
            placeholderTextColor={theme.color.outline}
            style={[styles.searchInput, textStyle]}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.chipsContent, directionStyle]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => setSelectedClassId("all")}
            style={[
              styles.chip,
              selectedClassId === "all" ? styles.chipActive : styles.chipIdle,
            ]}
          >
            <Text
              style={[
                styles.chipText,
                selectedClassId === "all"
                  ? styles.chipTextActive
                  : styles.chipTextIdle,
              ]}
            >
              {t("allClasses")}
            </Text>
          </Pressable>

          {classes.map((cls) => {
            const active = selectedClassId === cls.id;
            return (
              <Pressable
                key={cls.id}
                accessibilityRole="button"
                onPress={() => setSelectedClassId(cls.id)}
                style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
              >
                <Text
                  style={[
                    styles.chipText,
                    active ? styles.chipTextActive : styles.chipTextIdle,
                  ]}
                >
                  {cls.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {hasError ? (
          <View style={[styles.errorBanner, directionStyle]}>
            <Text style={[styles.errorText, textStyle]}>{t("loadError")}</Text>
            <Pressable onPress={() => void loadDirectory(false)}>
              <Text style={styles.retryLink}>{t("retry")}</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading && students.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={theme.color.secondary} />
          </View>
        ) : filteredStudents.length === 0 ? (
          <View style={styles.emptyBox}>
            <GroupIcon size={28} color={theme.color.outline} />
            <Text style={[styles.emptyText, textStyle]}>
              {students.length === 0
                ? t("studentListEmpty")
                : t("noMatchingStudents")}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {filteredStudents.map((student) => {
              const enrolled = student.classes ?? [];
              const classSubtitle =
                enrolled.length > 0
                  ? enrolled.map((cls) => cls.name).join(" • ")
                  : t("notEnrolledYet");
              const badgeLabel =
                enrolled.length === 1
                  ? t("oneClass")
                  : t("classesCount", { count: enrolled.length });

              return (
                <Pressable
                  key={student.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: "/student/[id]",
                      params: { id: student.id },
                    })
                  }
                  style={({ pressed }) => [
                    styles.studentCard,
                    directionStyle,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <View style={styles.studentCopy}>
                    <Text
                      numberOfLines={1}
                      style={[styles.studentName, textStyle]}
                    >
                      {student.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.studentClass, textStyle]}
                    >
                      {classSubtitle}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.classCountPill,
                      enrolled.length > 0
                        ? styles.pillActive
                        : styles.pillNeutral,
                    ]}
                  >
                    <Text
                      style={[
                        styles.classCountText,
                        enrolled.length > 0
                          ? styles.pillActiveText
                          : styles.pillNeutralText,
                      ]}
                    >
                      {badgeLabel}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 32,
    gap: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  titleCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  title: {
    color: theme.color.onSurface,
    fontSize: 24,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
  activeBadge: {
    backgroundColor: theme.color.secondaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  activeBadgeText: {
    color: theme.color.onSecondaryContainer,
    fontSize: 12,
    fontWeight: "600",
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.color.primaryContainer,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.85,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: theme.color.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    color: theme.color.onSurface,
    fontSize: 14,
    paddingVertical: 0,
  },
  chipsContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingBottom: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  chipActive: {
    backgroundColor: theme.color.primaryContainer,
  },
  chipIdle: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.75)",
  },
  chipText: {
    fontSize: 12,
  },
  chipTextActive: {
    color: theme.color.onPrimary,
    fontWeight: "600",
  },
  chipTextIdle: {
    color: theme.color.onSurfaceVariant,
    fontWeight: "500",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.color.errorContainer,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: {
    color: theme.color.onErrorContainer,
    fontSize: 13,
    flex: 1,
  },
  retryLink: {
    color: theme.color.onErrorContainer,
    fontSize: 13,
    fontWeight: "700",
    marginStart: 12,
  },
  loadingBox: {
    paddingVertical: 32,
    alignItems: "center",
  },
  emptyBox: {
    paddingVertical: 40,
    alignItems: "center",
    gap: 8,
  },
  emptyText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    textAlign: "center",
  },
  list: {
    gap: 10,
  },
  studentCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.65)",
    padding: 15,
  },
  cardPressed: {
    backgroundColor: theme.color.surfaceContainerLow,
  },
  studentCopy: {
    flex: 1,
    gap: 2,
  },
  studentName: {
    color: theme.color.onSurface,
    fontSize: 15,
    fontWeight: "600",
  },
  studentClass: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
  },
  classCountPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillActive: {
    backgroundColor: theme.color.secondaryContainer,
  },
  pillNeutral: {
    backgroundColor: theme.color.surfaceContainerLow,
  },
  classCountText: {
    fontSize: 12,
    fontWeight: "600",
  },
  pillActiveText: {
    color: theme.color.onSecondaryContainer,
  },
  pillNeutralText: {
    color: theme.color.onSurfaceVariant,
  },
});
