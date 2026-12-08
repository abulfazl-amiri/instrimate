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
  CalendarIcon,
  CheckCircleIcon,
  GroupIcon,
  SchoolIcon,
} from "../../components/AppIcons";
import { MobileHeader } from "../../components/MobileHeader";
import { Screen } from "../../components/Screen";
import {
  fetchTeacherDashboard,
  type TeacherDashboardData,
  type TeacherDashboardSession,
} from "../../lib/api";
import {
  formatHeaderDate,
  formatTimeOnly,
  getLocalDayRange,
} from "../../lib/date";
import { useAuth, useLocalization } from "../../providers";
import { theme } from "../../theme";

function pickPrimarySession(
  dashboard: TeacherDashboardData | null,
): TeacherDashboardSession | null {
  if (!dashboard) return null;
  if (dashboard.nextSession && dashboard.nextSession.status !== "CANCELLED") {
    return dashboard.nextSession;
  }
  const activeSessions = dashboard.todaySessions.filter(
    (session) => session.status !== "CANCELLED",
  );
  return (
    activeSessions.find((session) => session.attendance.unmarked > 0) ??
    activeSessions[0] ??
    null
  );
}

export default function OverviewTabScreen() {
  const { accessToken, user } = useAuth();
  const { locale, t, directionStyle, textStyle } = useLocalization();
  const [dashboard, setDashboard] = useState<TeacherDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);

  const loadDashboard = useCallback(
    async (refreshing = false) => {
      if (!accessToken) return;
      if (refreshing) setIsRefreshing(true);
      else setIsLoading(true);
      setHasError(false);
      try {
        const data = await fetchTeacherDashboard(accessToken, getLocalDayRange());
        setDashboard(data);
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
      void loadDashboard(false);
    }, [loadDashboard]),
  );

  const now = new Date();
  const hour = now.getHours();
  const greetingKey =
    hour < 12 ? "goodMorning" : hour < 18 ? "goodAfternoon" : "goodEvening";
  const firstName =
    user?.name?.trim().split(/\s+/)[0] || t("teacherRole");

  const todaySessions = (dashboard?.todaySessions ?? []).filter(
    (session) => session.status !== "CANCELLED",
  );
  const primarySession = pickPrimarySession(dashboard);
  const pendingCount = todaySessions.filter(
    (session) => session.attendance.unmarked > 0,
  ).length;

  const ctaLabel =
    primarySession && primarySession.attendance.enrolled > 0
      ? t("takeAttendanceWithCount", {
          count: primarySession.attendance.enrolled,
        })
      : t("takeRollCall");

  const openPrimaryAction = () => {
    if (primarySession) {
      router.push({
        pathname: "/class/[id]/session/[sessionId]",
        params: { id: primarySession.classId, sessionId: primarySession.id },
      });
      return;
    }
    router.push("/classes");
  };

  return (
    <Screen>
      <MobileHeader
        sectionLabel={t("overview")}
        hasPendingDot={pendingCount > 0}
      />
      <ScrollView
        style={directionStyle}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void loadDashboard(true)}
            tintColor={theme.color.secondary}
          />
        }
      >
        <View style={styles.heroSection}>
          <View style={styles.greetingBlock}>
            <Text style={[styles.greetingTitle, textStyle]}>
              {t(greetingKey, { name: firstName })}
            </Text>
            <Text style={[styles.greetingSubtitle, textStyle]}>
              {formatHeaderDate(now, locale)} •{" "}
              {t("sessionsTodayCount", { count: todaySessions.length })}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={openPrimaryAction}
            style={({ pressed }) => [
              styles.primaryCta,
              directionStyle,
              pressed && styles.pressed,
            ]}
          >
            <CheckCircleIcon size={18} color={theme.color.secondaryFixed} />
            <Text style={styles.primaryCtaText}>{ctaLabel}</Text>
          </Pressable>
        </View>

        {hasError ? (
          <View style={[styles.errorBanner, directionStyle]}>
            <Text style={[styles.errorText, textStyle]}>{t("loadError")}</Text>
            <Pressable onPress={() => void loadDashboard(false)}>
              <Text style={styles.retryLink}>{t("retry")}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={[styles.kpiGrid, directionStyle]}>
          <View style={styles.kpiCard}>
            <View style={styles.kpiIconBox}>
              <CalendarIcon size={20} color={theme.color.secondary} />
            </View>
            <Text style={[styles.kpiValue, textStyle]}>
              {todaySessions.length}
            </Text>
            <Text style={[styles.kpiLabel, textStyle]}>{t("lessonsToday")}</Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={styles.kpiIconBox}>
              <GroupIcon size={20} color={theme.color.secondary} />
            </View>
            <Text style={[styles.kpiValue, textStyle]}>
              {dashboard?.enrolledStudentCount ?? 0}
            </Text>
            <Text style={[styles.kpiLabel, textStyle]}>
              {t("activeStudents")}
            </Text>
          </View>
        </View>

        <View style={styles.scheduleSection}>
          <View style={[styles.sectionHeader, directionStyle]}>
            <Text style={[styles.sectionTitle, textStyle]}>
              {t("todaysSchedule")}
            </Text>
            <Pressable onPress={() => router.push("/schedule")}>
              <Text style={styles.sectionLink}>{t("fullAgenda")}</Text>
            </Pressable>
          </View>

          {isLoading && !dashboard ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={theme.color.secondary} />
            </View>
          ) : todaySessions.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyTitle, textStyle]}>
                {t("noSessionsToday")}
              </Text>
              <Text style={[styles.emptyHint, textStyle]}>
                {t("noSessionsTodayHint")}
              </Text>
            </View>
          ) : (
            <View style={styles.sessionList}>
              {todaySessions.map((session, index) => {
                const isFirst = index === 0;
                const studentText =
                  session.attendance.enrolled === 1
                    ? t("oneStudent")
                    : t("studentsCount", { count: session.attendance.enrolled });
                const metaParts = [
                  formatTimeOnly(session.startsAt, locale),
                  session.topic?.trim() || null,
                  studentText,
                ].filter(Boolean);

                return (
                  <Pressable
                    key={session.id}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: "/class/[id]/session/[sessionId]",
                        params: { id: session.classId, sessionId: session.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.sessionCard,
                      directionStyle,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.sessionIconBox,
                        isFirst
                          ? styles.sessionIconBoxHighlight
                          : styles.sessionIconBoxDefault,
                      ]}
                    >
                      <SchoolIcon
                        size={20}
                        color={
                          isFirst
                            ? theme.color.onSecondaryContainer
                            : theme.color.onSurfaceVariant
                        }
                      />
                    </View>
                    <View style={styles.sessionCopy}>
                      <Text
                        numberOfLines={1}
                        style={[styles.sessionTitle, textStyle]}
                      >
                        {session.className}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.sessionMeta, textStyle]}
                      >
                        {metaParts.join(" • ")}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 32,
    gap: 24,
  },
  heroSection: {
    gap: 16,
  },
  greetingBlock: {
    gap: 4,
  },
  greetingTitle: {
    color: theme.color.onSurface,
    fontSize: 26,
    fontWeight: "700",
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  greetingSubtitle: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
    fontWeight: "400",
  },
  primaryCta: {
    height: 50,
    borderRadius: 12,
    backgroundColor: theme.color.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryCtaText: {
    color: theme.color.onPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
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
    fontWeight: "500",
    flex: 1,
  },
  retryLink: {
    color: theme.color.onErrorContainer,
    fontSize: 13,
    fontWeight: "700",
    marginStart: 12,
  },
  kpiGrid: {
    flexDirection: "row",
    gap: 14,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E8EEF8",
    gap: 6,
  },
  kpiIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.color.surfaceContainerLow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  kpiValue: {
    color: theme.color.onSurface,
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 28,
  },
  kpiLabel: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
    fontWeight: "400",
  },
  scheduleSection: {
    gap: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: theme.color.onSurface,
    fontSize: 18,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  sectionLink: {
    color: theme.color.secondary,
    fontSize: 13,
    fontWeight: "600",
  },
  loadingBox: {
    paddingVertical: 28,
    alignItems: "center",
  },
  emptyCard: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8EEF8",
    padding: 20,
    gap: 4,
  },
  emptyTitle: {
    color: theme.color.onSurface,
    fontSize: 15,
    fontWeight: "600",
  },
  emptyHint: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
    lineHeight: 19,
  },
  sessionList: {
    gap: 12,
  },
  sessionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: theme.color.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: "#E8EEF8",
  },
  cardPressed: {
    backgroundColor: theme.color.surfaceContainerLow,
  },
  sessionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sessionIconBoxHighlight: {
    backgroundColor: "rgba(134, 242, 228, 0.42)",
  },
  sessionIconBoxDefault: {
    backgroundColor: theme.color.surfaceContainerLow,
  },
  sessionCopy: {
    flex: 1,
    gap: 2,
  },
  sessionTitle: {
    color: theme.color.onSurface,
    fontSize: 15,
    fontWeight: "600",
  },
  sessionMeta: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
  },
});
