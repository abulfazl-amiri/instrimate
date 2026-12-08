import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";

import {
  CheckCircleIcon,
  ClockIcon,
  GroupIcon,
  PlusIcon,
} from "../../components/AppIcons";
import { MobileHeader } from "../../components/MobileHeader";
import { Screen } from "../../components/Screen";
import {
  fetchClassSessions,
  type ClassSessionRecord,
} from "../../features/sessions/api";
import { fetchClasses, type ClassRecord } from "../../lib/api";
import { formatHeaderDate, formatTimeOnly } from "../../lib/date";
import { useAuth, useLocalization } from "../../providers";
import { theme } from "../../theme";

type ClassFilter = "ALL" | "ACTIVE" | "ARCHIVED";

export default function ClassesTabScreen() {
  const { accessToken } = useAuth();
  const { locale, t, directionStyle, textStyle } = useLocalization();
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [nextSessions, setNextSessions] = useState<
    Record<string, ClassSessionRecord | null>
  >({});
  const [filter, setFilter] = useState<ClassFilter>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);

  const loadClasses = useCallback(
    async (refreshing = false) => {
      if (!accessToken) return;
      if (refreshing) setIsRefreshing(true);
      else setIsLoading(true);
      setHasError(false);

      try {
        const result = await fetchClasses(accessToken, {
          page: 1,
          limit: 100,
          sort: "NAME_ASC",
        });
        setClasses(result.items);

        const nowIso = new Date().toISOString();
        const activeList = result.items.filter((c) => c.status === "ACTIVE");
        const pairs = await Promise.all(
          activeList.map(async (cls) => {
            try {
              const res = await fetchClassSessions(accessToken, cls.id, {
                page: 1,
                limit: 5,
                from: nowIso,
              });
              const upcoming =
                res.items.find((item) => item.status !== "CANCELLED") ?? null;
              return [cls.id, upcoming] as const;
            } catch {
              return [cls.id, null] as const;
            }
          }),
        );
        setNextSessions(Object.fromEntries(pairs));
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
      void loadClasses(false);
    }, [loadClasses]),
  );

  const activeCount = classes.filter((item) => item.status === "ACTIVE").length;
  const filteredClasses = classes.filter((item) =>
    filter === "ALL" ? true : item.status === filter,
  );

  const filters: { value: ClassFilter; label: string }[] = [
    { value: "ALL", label: t("all") },
    { value: "ACTIVE", label: t("active") },
    { value: "ARCHIVED", label: t("archived") },
  ];

  return (
    <Screen>
      <MobileHeader sectionLabel={t("classes")} />
      <ScrollView
        style={directionStyle}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void loadClasses(true)}
            tintColor={theme.color.secondary}
          />
        }
      >
        <View style={[styles.headerRow, directionStyle]}>
          <View style={styles.headerCopy}>
            <Text style={[styles.title, textStyle]}>{t("myClassesTitle")}</Text>
            <Text style={[styles.subtitle, textStyle]}>
              {t("activeCohortsThisTerm", { count: activeCount })}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/class-form")}
            style={({ pressed }) => [
              styles.newButton,
              directionStyle,
              pressed && styles.pressed,
            ]}
          >
            <PlusIcon size={16} color={theme.color.onPrimary} />
            <Text style={styles.newButtonText}>{t("newShort")}</Text>
          </Pressable>
        </View>

        <View style={[styles.chipRow, directionStyle]}>
          {filters.map((chip) => {
            const active = filter === chip.value;
            return (
              <Pressable
                key={chip.value}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setFilter(chip.value)}
                style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
              >
                <Text
                  style={[
                    styles.chipText,
                    active ? styles.chipTextActive : styles.chipTextIdle,
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {hasError ? (
          <View style={[styles.errorBanner, directionStyle]}>
            <Text style={[styles.errorText, textStyle]}>{t("loadError")}</Text>
            <Pressable onPress={() => void loadClasses(false)}>
              <Text style={styles.retryLink}>{t("retry")}</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading && classes.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={theme.color.secondary} />
          </View>
        ) : filteredClasses.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={[styles.emptyTitle, textStyle]}>
              {t("classListEmpty")}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {filteredClasses.map((cls) => {
              const studentCount = cls.students?.length ?? 0;
              const upcoming = nextSessions[cls.id] ?? null;
              const isActive = cls.status === "ACTIVE";
              const studentLabel =
                studentCount === 1
                  ? t("oneStudent")
                  : t("studentsCount", { count: studentCount });

              const subtitleText = upcoming
                ? t("nextSessionLabel", {
                    date: `${formatHeaderDate(new Date(upcoming.startsAt), locale)} • ${formatTimeOnly(upcoming.startsAt, locale)}`,
                  })
                : cls.description?.trim() || t("noUpcomingSession");

              return (
                <Pressable
                  key={cls.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: "/class/[id]", params: { id: cls.id } })
                  }
                  style={({ pressed }) => [
                    styles.card,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <View style={[styles.cardTop, directionStyle]}>
                    <View style={styles.cardCopy}>
                      <Text
                        numberOfLines={1}
                        style={[styles.cardTitle, textStyle]}
                      >
                        {cls.name}
                      </Text>
                      <View style={[styles.cardMetaRow, directionStyle]}>
                        <ClockIcon
                          size={14}
                          color={
                            upcoming
                              ? theme.color.secondary
                              : theme.color.onSurfaceVariant
                          }
                        />
                        <Text
                          numberOfLines={1}
                          style={[styles.cardMeta, textStyle]}
                        >
                          {subtitleText}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        isActive ? styles.badgeActive : styles.badgeArchived,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          isActive
                            ? styles.badgeActiveText
                            : styles.badgeArchivedText,
                        ]}
                      >
                        {isActive ? t("active") : t("archived")}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.cardBottom, directionStyle]}>
                    <View style={[styles.studentRow, directionStyle]}>
                      <GroupIcon size={16} color={theme.color.onSurfaceVariant} />
                      <Text style={styles.studentCount}>{studentLabel}</Text>
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      onPress={(event) => {
                        event.stopPropagation();
                        if (upcoming) {
                          router.push({
                            pathname: "/class/[id]/session/[sessionId]",
                            params: { id: cls.id, sessionId: upcoming.id },
                          });
                        } else {
                          router.push({
                            pathname: "/class/[id]",
                            params: { id: cls.id },
                          });
                        }
                      }}
                      style={({ pressed }) => [
                        styles.rollCallBtn,
                        directionStyle,
                        pressed && styles.pressed,
                      ]}
                    >
                      <CheckCircleIcon size={15} color={theme.color.onSecondary} />
                      <Text style={styles.rollCallText}>{t("rollCall")}</Text>
                    </Pressable>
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
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: theme.color.onSurface,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  subtitle: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
  },
  newButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.color.primaryContainer,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  newButtonText: {
    color: theme.color.onPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.85,
  },
  chipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
  emptyCard: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E8EEF8",
    padding: 24,
    alignItems: "center",
  },
  emptyTitle: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    fontWeight: "500",
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.65)",
    padding: 14,
    gap: 12,
  },
  cardPressed: {
    borderColor: theme.color.outline,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  cardCopy: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    color: theme.color.onSurface,
    fontSize: 16,
    fontWeight: "600",
  },
  cardMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardMeta: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeActive: {
    backgroundColor: "rgba(111, 251, 190, 0.45)",
  },
  badgeArchived: {
    backgroundColor: theme.color.surfaceContainerLow,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  badgeActiveText: {
    color: theme.color.onTertiaryFixedVariant,
  },
  badgeArchivedText: {
    color: theme.color.onSurfaceVariant,
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.color.surfaceContainer,
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  studentCount: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "500",
  },
  rollCallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: theme.color.secondary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  rollCallText: {
    color: theme.color.onSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
});
