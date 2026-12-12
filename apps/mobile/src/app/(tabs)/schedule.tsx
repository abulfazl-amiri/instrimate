import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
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
import {
  addDays,
  formatDayNumber,
  formatHeaderDate,
  formatMonthYear,
  formatShortWeekday,
  formatTimeRange,
  getWeekDays,
  getWeekRange,
  isSameLocalDay,
  startOfDay,
} from "../../lib/date";
import { useAuth, useLocalization } from "../../providers";
import { theme } from "../../theme";

type ScheduleEntry = ClassSessionRecord & {
  className: string;
  studentCount: number;
};

type TimelinePhase = "COMPLETED" | "IN_PROGRESS" | "UPCOMING" | "CANCELLED";

function getTimelinePhase(session: ClassSessionRecord, nowMs: number): TimelinePhase {
  if (session.status === "CANCELLED") return "CANCELLED";
  if (session.status === "HELD") return "COMPLETED";
  const startMs = new Date(session.startsAt).getTime();
  const endMs = session.endsAt
    ? new Date(session.endsAt).getTime()
    : startMs + 90 * 60 * 1000;
  if (nowMs >= startMs && nowMs <= endMs) return "IN_PROGRESS";
  return "UPCOMING";
}

export default function ScheduleTabScreen() {
  const { accessToken } = useAuth();
  const { locale, isRTL, t, directionStyle, textStyle } = useLocalization();
  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    startOfDay(new Date()),
  );
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [weekSessions, setWeekSessions] = useState<ScheduleEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const weekDays = useMemo(
    () => getWeekDays(selectedDate, locale),
    [locale, selectedDate],
  );
  const weekRange = useMemo(
    () => getWeekRange(selectedDate, locale),
    [locale, selectedDate],
  );

  const loadSchedule = useCallback(
    async (refreshing = false) => {
      if (!accessToken) return;
      if (refreshing) setIsRefreshing(true);
      else setIsLoading(true);
      setHasError(false);

      try {
        const classRes = await fetchClasses(accessToken, {
          page: 1,
          limit: 100,
          status: "ACTIVE",
          sort: "NAME_ASC",
        });
        setClasses(classRes.items);

        const sessionBatches = await Promise.all(
          classRes.items.map(async (cls) => {
            const sessionsRes = await fetchClassSessions(accessToken, cls.id, {
              page: 1,
              limit: 100,
              from: weekRange.from.toISOString(),
              to: weekRange.to.toISOString(),
            });
            const studentCount = cls.students?.length ?? 0;
            return sessionsRes.items.map<ScheduleEntry>((session) => ({
              ...session,
              className: cls.name,
              studentCount,
            }));
          }),
        );

        const combined = sessionBatches
          .flat()
          .sort(
            (a, b) =>
              new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
          );
        setWeekSessions(combined);
        setNowMs(Date.now());
      } catch {
        setHasError(true);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [accessToken, weekRange.from, weekRange.to],
  );

  useFocusEffect(
    useCallback(() => {
      void loadSchedule(false);
    }, [loadSchedule]),
  );

  const daySessions = useMemo(
    () =>
      weekSessions.filter((item) =>
        isSameLocalDay(new Date(item.startsAt), selectedDate),
      ),
    [selectedDate, weekSessions],
  );

  const nonCancelledCount = daySessions.filter(
    (item) => item.status !== "CANCELLED",
  ).length;
  const isTodaySelected = isSameLocalDay(selectedDate, new Date());

  return (
    <Screen>
      <MobileHeader sectionLabel={t("schedule")} />
      <ScrollView
        style={directionStyle}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void loadSchedule(true)}
            tintColor={theme.color.secondary}
          />
        }
      >
        <View style={[styles.headerRow, directionStyle]}>
          <View style={styles.headerCopy}>
            <Text style={[styles.title, textStyle]}>{t("schedule")}</Text>
            <Text style={[styles.subtitle, textStyle]}>
              {t("sessionsTodayCount", { count: nonCancelledCount })}
            </Text>
          </View>

          <View style={[styles.headerActions, directionStyle]}>
            <View style={[styles.monthSwitcher, directionStyle]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("previousWeek")}
                onPress={() => setSelectedDate((prev) => addDays(prev, -7))}
                style={styles.arrowButton}
              >
                <Text style={styles.arrowText}>{isRTL ? "›" : "‹"}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setSelectedDate(startOfDay(new Date()))}
                style={styles.monthPill}
              >
                <Text style={styles.monthText}>
                  {formatMonthYear(selectedDate, locale)}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("nextWeek")}
                onPress={() => setSelectedDate((prev) => addDays(prev, 7))}
                style={styles.arrowButton}
              >
                <Text style={styles.arrowText}>{isRTL ? "‹" : "›"}</Text>
              </Pressable>
            </View>

            {classes.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("addSession")}
                onPress={() => {
                  if (classes.length === 1) {
                    router.push({
                      pathname: "/session-form",
                      params: { id: classes[0].id },
                    });
                  } else {
                    setPickerOpen(true);
                  }
                }}
                style={({ pressed }) => [
                  styles.addSessionBtn,
                  pressed && styles.pressed,
                ]}
              >
                <PlusIcon size={16} color={theme.color.onPrimary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={[styles.weekStrip, directionStyle]}>
          {weekDays.map((day) => {
            const active = isSameLocalDay(day, selectedDate);
            return (
              <Pressable
                key={day.toISOString()}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedDate(day)}
                style={[styles.dayPill, active && styles.dayPillActive]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.dayWeekday,
                    active && styles.dayWeekdayActive,
                  ]}
                >
                  {formatShortWeekday(day, locale)}
                </Text>
                <Text
                  style={[styles.dayNumber, active && styles.dayNumberActive]}
                >
                  {formatDayNumber(day, locale)}
                </Text>
                {active ? <View style={styles.activeDayDot} /> : null}
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.dayHeader, directionStyle]}>
          <Text style={[styles.dayTitle, textStyle]}>
            {formatHeaderDate(selectedDate, locale)}
          </Text>
          {isTodaySelected ? (
            <Text style={styles.todayLabel}>{t("today")}</Text>
          ) : null}
        </View>

        {hasError ? (
          <View style={[styles.errorBanner, directionStyle]}>
            <Text style={[styles.errorText, textStyle]}>{t("loadError")}</Text>
            <Pressable onPress={() => void loadSchedule(false)}>
              <Text style={styles.retryLink}>{t("retry")}</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading && weekSessions.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={theme.color.secondary} />
          </View>
        ) : daySessions.length === 0 ? (
          <View style={styles.emptyCard}>
            <CalendarIcon size={26} color={theme.color.outline} />
            <Text style={[styles.emptyText, textStyle]}>
              {t("noSessionsOnDay")}
            </Text>
          </View>
        ) : (
          <View style={styles.timelineWrap}>
            <View style={styles.timelineLine} />

            {daySessions.map((session) => {
              const phase = getTimelinePhase(session, nowMs);
              const studentLabel =
                session.studentCount === 1
                  ? t("oneStudent")
                  : t("studentsCount", { count: session.studentCount });

              const dotStyle =
                phase === "COMPLETED"
                  ? styles.dotCompleted
                  : phase === "IN_PROGRESS"
                    ? styles.dotInProgress
                    : phase === "CANCELLED"
                      ? styles.dotCancelled
                      : styles.dotUpcoming;

              const badgeStyle =
                phase === "COMPLETED"
                  ? styles.badgeCompleted
                  : phase === "IN_PROGRESS"
                    ? styles.badgeInProgress
                    : phase === "CANCELLED"
                      ? styles.badgeCancelled
                      : styles.badgeUpcoming;

              const badgeTextStyle =
                phase === "COMPLETED"
                  ? styles.badgeTextCompleted
                  : phase === "IN_PROGRESS"
                    ? styles.badgeTextInProgress
                    : phase === "CANCELLED"
                      ? styles.badgeTextCancelled
                      : styles.badgeTextUpcoming;

              const statusLabel =
                phase === "COMPLETED"
                  ? t("completedStatus")
                  : phase === "IN_PROGRESS"
                    ? t("inProgressStatus")
                    : phase === "CANCELLED"
                      ? t("cancelledStatus")
                      : t("upcomingStatus");

              return (
                <View key={session.id} style={styles.timelineItem}>
                  <View style={[styles.timelineDot, dotStyle]} />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: "/class/[id]/session/[sessionId]",
                        params: { id: session.classId, sessionId: session.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.timelineCard,
                      phase === "IN_PROGRESS" && styles.timelineCardActive,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <View style={[styles.cardHeader, directionStyle]}>
                      <View style={styles.cardHeaderCopy}>
                        <Text
                          style={[
                            styles.timeRange,
                            phase === "IN_PROGRESS" && styles.timeRangeActive,
                            textStyle,
                          ]}
                        >
                          {formatTimeRange(
                            session.startsAt,
                            session.endsAt,
                            locale,
                          )}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.classTitle, textStyle]}
                        >
                          {session.className}
                        </Text>
                      </View>

                      <View style={[styles.phaseBadge, badgeStyle]}>
                        <Text style={[styles.phaseBadgeText, badgeTextStyle]}>
                          {statusLabel}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.cardFooter, directionStyle]}>
                      <Text
                        numberOfLines={1}
                        style={[styles.topicText, textStyle]}
                      >
                        {session.topic?.trim() || t("session")}
                      </Text>

                      <View style={[styles.studentRow, directionStyle]}>
                        <GroupIcon
                          size={15}
                          color={theme.color.onSurfaceVariant}
                        />
                        <Text style={styles.studentCount}>{studentLabel}</Text>
                      </View>
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPickerOpen(false)}
        >
          <Pressable
            style={[styles.modalSheet, directionStyle]}
            onPress={() => {}}
          >
            <View style={[styles.modalHeader, directionStyle]}>
              <Text style={[styles.modalTitle, textStyle]}>
                {t("selectClassForSession")}
              </Text>
              <Pressable onPress={() => setPickerOpen(false)}>
                <Text style={styles.modalClose}>{t("close")}</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalList}>
              {classes.map((cls) => (
                <Pressable
                  key={cls.id}
                  style={styles.modalOption}
                  onPress={() => {
                    setPickerOpen(false);
                    router.push({
                      pathname: "/session-form",
                      params: { id: cls.id },
                    });
                  }}
                >
                  <Text style={[styles.modalOptionText, textStyle]}>
                    {cls.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 36,
    gap: 18,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10,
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
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  monthSwitcher: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E8EEF8",
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  arrowButton: {
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  arrowText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 18,
    fontWeight: "600",
  },
  monthPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  monthText: {
    color: theme.color.onSurface,
    fontSize: 13,
    fontWeight: "600",
  },
  addSessionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.color.primaryContainer,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.84,
  },
  weekStrip: {
    flexDirection: "row",
    gap: 6,
  },
  dayPill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: theme.color.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: "#E8EEF8",
  },
  dayPillActive: {
    backgroundColor: theme.color.secondary,
    borderColor: theme.color.secondary,
  },
  dayWeekday: {
    color: theme.color.onSurfaceVariant,
    fontSize: 11,
    fontWeight: "500",
  },
  dayWeekdayActive: {
    color: theme.color.onSecondary,
    opacity: 0.9,
  },
  dayNumber: {
    color: theme.color.onSurface,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 4,
  },
  dayNumberActive: {
    color: theme.color.onSecondary,
    fontWeight: "700",
  },
  activeDayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.color.onSecondary,
    marginTop: 4,
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dayTitle: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    fontWeight: "600",
  },
  todayLabel: {
    color: theme.color.secondary,
    fontSize: 12,
    fontWeight: "600",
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
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 8,
  },
  emptyText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    textAlign: "center",
  },
  timelineWrap: {
    position: "relative",
    paddingStart: 22,
    gap: 16,
  },
  timelineLine: {
    position: "absolute",
    start: 6.5,
    top: 14,
    bottom: 14,
    width: 1.5,
    backgroundColor: "rgba(198, 198, 205, 0.65)",
  },
  timelineItem: {
    position: "relative",
  },
  timelineDot: {
    position: "absolute",
    start: -22,
    top: 16,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: theme.color.surfaceContainerLowest,
  },
  dotCompleted: {
    backgroundColor: theme.color.tertiaryFixed,
  },
  dotInProgress: {
    backgroundColor: theme.color.secondary,
    borderColor: theme.color.secondaryContainer,
    borderWidth: 3,
  },
  dotUpcoming: {
    backgroundColor: theme.color.surfaceContainerHighest,
  },
  dotCancelled: {
    backgroundColor: theme.color.errorContainer,
  },
  timelineCard: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.55)",
    padding: 14,
    gap: 10,
  },
  timelineCardActive: {
    borderStartWidth: 4,
    borderStartColor: theme.color.secondary,
  },
  cardPressed: {
    backgroundColor: theme.color.surfaceContainerLow,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  cardHeaderCopy: {
    flex: 1,
    gap: 3,
  },
  timeRange: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "500",
  },
  timeRangeActive: {
    color: theme.color.secondary,
    fontWeight: "600",
  },
  classTitle: {
    color: theme.color.onSurface,
    fontSize: 16,
    fontWeight: "600",
  },
  phaseBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeCompleted: {
    backgroundColor: "rgba(111, 251, 190, 0.48)",
  },
  badgeInProgress: {
    backgroundColor: theme.color.secondaryContainer,
  },
  badgeUpcoming: {
    backgroundColor: theme.color.surfaceContainerLow,
  },
  badgeCancelled: {
    backgroundColor: theme.color.errorContainer,
  },
  phaseBadgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  badgeTextCompleted: {
    color: theme.color.onTertiaryFixedVariant,
  },
  badgeTextInProgress: {
    color: theme.color.onSecondaryContainer,
  },
  badgeTextUpcoming: {
    color: theme.color.onSurfaceVariant,
  },
  badgeTextCancelled: {
    color: theme.color.onErrorContainer,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(198, 198, 205, 0.35)",
  },
  topicText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    flex: 1,
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  studentCount: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "500",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(11, 28, 48, 0.28)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "60%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  modalTitle: {
    color: theme.color.onSurface,
    fontSize: 16,
    fontWeight: "700",
  },
  modalClose: {
    color: theme.color.secondary,
    fontSize: 14,
    fontWeight: "600",
  },
  modalList: {
    maxHeight: 300,
  },
  modalOption: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.surfaceContainerLow,
  },
  modalOptionText: {
    color: theme.color.onSurface,
    fontSize: 15,
    fontWeight: "500",
  },
});
