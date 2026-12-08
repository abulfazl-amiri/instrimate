import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";

import { BarChartIcon, ChevronDownIcon } from "../../components/AppIcons";
import { MobileHeader } from "../../components/MobileHeader";
import { Screen } from "../../components/Screen";
import {
  fetchAttendance,
  fetchClassSessions,
  type AttendanceRecord,
  type ClassSessionRecord,
} from "../../features/sessions/api";
import {
  fetchClasses,
  fetchStudents,
  type ClassRecord,
  type StudentRecord,
} from "../../lib/api";
import {
  addDays,
  formatPeriodLabel,
  getPeriodRange,
  startOfDay,
  type ReportPeriod,
} from "../../lib/date";
import {
  exportMobileReport,
  type MobileReportPayload,
  type MobileReportRow,
} from "../../lib/report-export";
import { useAuth, useLocalization } from "../../providers";
import { theme } from "../../theme";

type ReportScope = "classes" | "students";

type SessionBundle = {
  cls: ClassRecord;
  session: ClassSessionRecord;
  attendance: AttendanceRecord[];
};

function getDurationHours(session: ClassSessionRecord): number {
  if (!session.endsAt) return 0;
  const diffMs =
    new Date(session.endsAt).getTime() - new Date(session.startsAt).getTime();
  return diffMs > 0 ? diffMs / 3600000 : 0;
}

export default function ReportsTabScreen() {
  const { accessToken } = useAuth();
  const { locale, isRTL, t, directionStyle, textStyle } = useLocalization();
  const [scope, setScope] = useState<ReportScope>("classes");
  const [period, setPeriod] = useState<ReportPeriod>("weekly");
  const [targetId, setTargetId] = useState<string>("all");
  const [anchorDate, setAnchorDate] = useState<Date>(() =>
    startOfDay(new Date()),
  );
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [bundles, setBundles] = useState<SessionBundle[]>([]);
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const periodRange = useMemo(
    () => getPeriodRange(anchorDate, period, locale),
    [anchorDate, locale, period],
  );
  const periodLabel = useMemo(
    () => formatPeriodLabel(anchorDate, period, locale),
    [anchorDate, locale, period],
  );

  const generateReport = useCallback(async () => {
    if (!accessToken) return;
    setIsLoading(true);
    setHasError(false);
    setExportError(null);

    try {
      const [classRes, studentRes] = await Promise.all([
        fetchClasses(accessToken, { page: 1, limit: 100, sort: "NAME_ASC" }),
        fetchStudents(accessToken, { page: 1, limit: 100, sort: "NAME_ASC" }),
      ]);
      setClasses(classRes.items);
      setStudents(studentRes.items);

      let targetClasses = classRes.items;
      if (scope === "classes" && targetId !== "all") {
        targetClasses = classRes.items.filter((cls) => cls.id === targetId);
      } else if (scope === "students" && targetId !== "all") {
        const selectedStudent = studentRes.items.find(
          (stu) => stu.id === targetId,
        );
        const enrolledIds = new Set(
          (selectedStudent?.classes ?? []).map((cls) => cls.id),
        );
        if (enrolledIds.size > 0) {
          targetClasses = classRes.items.filter((cls) =>
            enrolledIds.has(cls.id),
          );
        }
      }

      const sessionsByClass = await Promise.all(
        targetClasses.map(async (cls) => {
          const res = await fetchClassSessions(accessToken, cls.id, {
            page: 1,
            limit: 100,
            from: periodRange.from.toISOString(),
            to: periodRange.to.toISOString(),
          });
          return res.items
            .filter((session) => session.status !== "CANCELLED")
            .map((session) => ({ cls, session }));
        }),
      );

      const flat = sessionsByClass.flat();
      const loaded = await Promise.all(
        flat.map(async ({ cls, session }) => {
          const attendance = await fetchAttendance(accessToken, session.id);
          return { cls, session, attendance };
        }),
      );
      setBundles(loaded);
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, periodRange.from, periodRange.to, scope, targetId]);

  useFocusEffect(
    useCallback(() => {
      void generateReport();
    }, [generateReport]),
  );

  const reportPayload = useMemo<MobileReportPayload>(() => {
    const map = new Map<
      string,
      {
        id: string;
        label: string;
        sessionHours: Map<string, number>;
        present: number;
        late: number;
        absent: number;
        excused: number;
      }
    >();

    const totalSessionsSet = new Map<string, number>();
    let totalPresent = 0;
    let totalLate = 0;
    let totalAbsent = 0;
    let totalExcused = 0;

    for (const entry of bundles) {
      const hours = getDurationHours(entry.session);
      const relevantAttendance =
        scope === "students" && targetId !== "all"
          ? entry.attendance.filter((rec) => rec.studentId === targetId)
          : entry.attendance;

      if (scope === "classes") {
        totalSessionsSet.set(entry.session.id, hours);
        let agg = map.get(entry.cls.id);
        if (!agg) {
          agg = {
            id: entry.cls.id,
            label: entry.cls.name,
            sessionHours: new Map<string, number>(),
            present: 0,
            late: 0,
            absent: 0,
            excused: 0,
          };
          map.set(entry.cls.id, agg);
        }
        agg.sessionHours.set(entry.session.id, hours);
        for (const rec of relevantAttendance) {
          if (rec.status === "PRESENT") {
            agg.present += 1;
            totalPresent += 1;
          } else if (rec.status === "LATE") {
            agg.late += 1;
            totalLate += 1;
          } else if (rec.status === "ABSENT") {
            agg.absent += 1;
            totalAbsent += 1;
          } else if (rec.status === "EXCUSED") {
            agg.excused += 1;
            totalExcused += 1;
          }
        }
      } else {
        for (const rec of relevantAttendance) {
          totalSessionsSet.set(entry.session.id, hours);
          let agg = map.get(rec.studentId);
          if (!agg) {
            agg = {
              id: rec.studentId,
              label: rec.studentName,
              sessionHours: new Map<string, number>(),
              present: 0,
              late: 0,
              absent: 0,
              excused: 0,
            };
            map.set(rec.studentId, agg);
          }
          agg.sessionHours.set(entry.session.id, hours);
          if (rec.status === "PRESENT") {
            agg.present += 1;
            totalPresent += 1;
          } else if (rec.status === "LATE") {
            agg.late += 1;
            totalLate += 1;
          } else if (rec.status === "ABSENT") {
            agg.absent += 1;
            totalAbsent += 1;
          } else if (rec.status === "EXCUSED") {
            agg.excused += 1;
            totalExcused += 1;
          }
        }
      }
    }

    const rows: MobileReportRow[] = Array.from(map.values())
      .map((agg) => {
        const marked = agg.present + agg.late + agg.absent + agg.excused;
        const rate =
          marked > 0
            ? Math.round(((agg.present + agg.late) / marked) * 100)
            : 0;
        const sumHours = Array.from(agg.sessionHours.values()).reduce(
          (acc, h) => acc + h,
          0,
        );
        return {
          id: agg.id,
          label: agg.label,
          sessionsCount: agg.sessionHours.size,
          hoursTotal: Math.round(sumHours * 10) / 10,
          presentCount: agg.present,
          lateCount: agg.late,
          absentCount: agg.absent,
          excusedCount: agg.excused,
          attendanceRate: rate,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));

    const totalMarked = totalPresent + totalLate + totalAbsent + totalExcused;
    const avgRate =
      totalMarked > 0
        ? Math.round(((totalPresent + totalLate) / totalMarked) * 100)
        : 0;
    const sumAllHours = Array.from(totalSessionsSet.values()).reduce(
      (acc, h) => acc + h,
      0,
    );

    const targetLabel =
      targetId === "all"
        ? scope === "classes"
          ? t("allClasses")
          : t("allStudents")
        : scope === "classes"
          ? classes.find((c) => c.id === targetId)?.name ?? t("allClasses")
          : students.find((s) => s.id === targetId)?.name ?? t("allStudents");

    return {
      title: t("summaryTitle", { timeframe: t(period) }),
      subtitle: `${targetLabel} • ${periodLabel}`,
      rows,
      summary: {
        attendanceRate: avgRate,
        totalSessions: totalSessionsSet.size,
        totalHours: Math.round(sumAllHours * 10) / 10,
      },
    };
  }, [bundles, classes, period, periodLabel, scope, students, t, targetId]);

  const targetOptions =
    scope === "classes"
      ? [
          { id: "all", label: t("allClasses") },
          ...classes.map((c) => ({ id: c.id, label: c.name })),
        ]
      : [
          { id: "all", label: t("allStudents") },
          ...students.map((s) => ({ id: s.id, label: s.name })),
        ];

  const selectedTargetLabel =
    targetOptions.find((opt) => opt.id === targetId)?.label ??
    (scope === "classes" ? t("allClasses") : t("allStudents"));

  const shiftPeriod = (direction: -1 | 1) => {
    setAnchorDate((current) => {
      if (period === "daily") return addDays(current, direction);
      if (period === "weekly") return addDays(current, direction * 7);
      if (period === "monthly") {
        return new Date(current.getFullYear(), current.getMonth() + direction, 1);
      }
      return new Date(current.getFullYear() + direction, 0, 1);
    });
  };

  const handleExport = async (format: "txt" | "csv" | "xlsx") => {
    if (reportPayload.rows.length === 0) return;
    setExportError(null);
    try {
      await exportMobileReport(format, reportPayload);
    } catch {
      setExportError(t("loadError"));
    }
  };

  return (
    <Screen>
      <MobileHeader sectionLabel={t("reports")} />
      <ScrollView
        style={directionStyle}
        contentContainerStyle={styles.content}
      >
        <View style={styles.headerBlock}>
          <Text style={[styles.title, textStyle]}>{t("reports")}</Text>
          <Text style={[styles.subtitle, textStyle]}>
            {t("reportsSubtitle")}
          </Text>
        </View>

        <View style={styles.configBlock}>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, textStyle]}>{t("scope")}</Text>
            <View style={[styles.segmentedBox, directionStyle]}>
              {(["classes", "students"] as const).map((option) => {
                const active = scope === option;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setScope(option);
                      setTargetId("all");
                    }}
                    style={[
                      styles.segmentedOption,
                      active && styles.segmentedOptionActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentedText,
                        active && styles.segmentedTextActive,
                      ]}
                    >
                      {t(option)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, textStyle]}>{t("timeframe")}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.timeframeRow, directionStyle]}
            >
              {(["daily", "weekly", "monthly", "yearly"] as const).map(
                (option) => {
                  const active = period === option;
                  return (
                    <Pressable
                      key={option}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      onPress={() => setPeriod(option)}
                      style={[
                        styles.timeframePill,
                        active
                          ? styles.timeframePillActive
                          : styles.timeframePillIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.timeframeText,
                          active
                            ? styles.timeframeTextActive
                            : styles.timeframeTextIdle,
                        ]}
                      >
                        {t(option)}
                      </Text>
                    </Pressable>
                  );
                },
              )}
            </ScrollView>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, textStyle]}>{t("target")}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setTargetPickerOpen(true)}
              style={[styles.selectButton, directionStyle]}
            >
              <Text
                numberOfLines={1}
                style={[styles.selectButtonText, textStyle]}
              >
                {selectedTargetLabel}
              </Text>
              <ChevronDownIcon size={16} color={theme.color.onSurfaceVariant} />
            </Pressable>
          </View>

          <View style={[styles.periodNavigator, directionStyle]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => shiftPeriod(-1)}
              style={styles.periodArrowBtn}
            >
              <Text style={styles.periodArrowText}>{isRTL ? "›" : "‹"}</Text>
            </Pressable>
            <Text style={styles.periodLabelText}>{periodLabel}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => shiftPeriod(1)}
              style={styles.periodArrowBtn}
            >
              <Text style={styles.periodArrowText}>{isRTL ? "‹" : "›"}</Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={isLoading}
            onPress={() => void generateReport()}
            style={({ pressed }) => [
              styles.generateBtn,
              directionStyle,
              pressed && styles.pressed,
            ]}
          >
            <BarChartIcon size={18} color={theme.color.onPrimary} filled />
            <Text style={styles.generateBtnText}>
              {isLoading ? t("generatingReport") : t("generateReport")}
            </Text>
          </Pressable>
        </View>

        {hasError || exportError ? (
          <View style={[styles.errorBanner, directionStyle]}>
            <Text style={[styles.errorText, textStyle]}>
              {exportError ?? t("loadError")}
            </Text>
            <Pressable onPress={() => void generateReport()}>
              <Text style={styles.retryLink}>{t("retry")}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.previewCard}>
          <View style={[styles.previewHeader, directionStyle]}>
            <View style={styles.previewHeaderCopy}>
              <Text style={[styles.previewTitle, textStyle]}>
                {reportPayload.title}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.previewSubtitle, textStyle]}
              >
                {reportPayload.subtitle}
              </Text>
            </View>
            <View style={styles.readyBadge}>
              <Text style={styles.readyBadgeText}>{t("ready")}</Text>
            </View>
          </View>

          <View style={[styles.metricsRow, directionStyle]}>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>{t("attendanceMetric")}</Text>
              <Text style={styles.metricValue}>
                {reportPayload.summary.attendanceRate}%
              </Text>
            </View>
            <View style={[styles.metricCell, styles.metricDivider]}>
              <Text style={styles.metricLabel}>{t("sessionsMetric")}</Text>
              <Text style={styles.metricValue}>
                {reportPayload.summary.totalSessions}
              </Text>
            </View>
            <View style={[styles.metricCell, styles.metricDivider]}>
              <Text style={styles.metricLabel}>{t("totalHoursMetric")}</Text>
              <Text style={styles.metricValue}>
                {t("hoursUnit", { hours: reportPayload.summary.totalHours })}
              </Text>
            </View>
          </View>

          <View style={styles.rowsContainer}>
            {isLoading && reportPayload.rows.length === 0 ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={theme.color.secondary} />
              </View>
            ) : reportPayload.rows.length === 0 ? (
              <View style={styles.emptyRows}>
                <Text style={[styles.emptyRowsText, textStyle]}>
                  {t("noReportData")}
                </Text>
              </View>
            ) : (
              reportPayload.rows.map((row, index) => (
                <View
                  key={row.id}
                  style={[
                    styles.reportRow,
                    directionStyle,
                    index > 0 && styles.reportRowBorder,
                  ]}
                >
                  <View style={styles.reportRowCopy}>
                    <Text
                      numberOfLines={1}
                      style={[styles.rowTitle, textStyle]}
                    >
                      {row.label}
                    </Text>
                    <Text style={[styles.rowMeta, textStyle]}>
                      {t("sessionsAndHours", {
                        sessions: row.sessionsCount,
                        hours: row.hoursTotal,
                      })}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.rowRate,
                      row.attendanceRate >= 90
                        ? styles.rowRateHigh
                        : styles.rowRateMuted,
                    ]}
                  >
                    {row.attendanceRate}%
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.exportSection}>
            <Text style={[styles.exportLabel, textStyle]}>
              {t("exportReport")}
            </Text>
            <View style={[styles.exportButtons, directionStyle]}>
              <Pressable
                accessibilityRole="button"
                disabled={reportPayload.rows.length === 0}
                onPress={() => void handleExport("txt")}
                style={[
                  styles.exportBtn,
                  reportPayload.rows.length === 0 && styles.disabledBtn,
                ]}
              >
                <Text style={styles.exportBtnText}>{t("exportTxt")}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={reportPayload.rows.length === 0}
                onPress={() => void handleExport("xlsx")}
                style={[
                  styles.exportBtn,
                  reportPayload.rows.length === 0 && styles.disabledBtn,
                ]}
              >
                <Text style={styles.exportBtnText}>{t("exportExcel")}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={reportPayload.rows.length === 0}
                onPress={() => void handleExport("csv")}
                style={[
                  styles.exportBtn,
                  reportPayload.rows.length === 0 && styles.disabledBtn,
                ]}
              >
                <Text style={styles.exportBtnText}>{t("exportCsv")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={targetPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTargetPickerOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setTargetPickerOpen(false)}
        >
          <Pressable
            style={[styles.modalSheet, directionStyle]}
            onPress={() => {}}
          >
            <View style={[styles.modalHeader, directionStyle]}>
              <Text style={[styles.modalTitle, textStyle]}>{t("target")}</Text>
              <Pressable onPress={() => setTargetPickerOpen(false)}>
                <Text style={styles.modalClose}>{t("close")}</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalList}>
              {targetOptions.map((option) => {
                const selected = option.id === targetId;
                return (
                  <Pressable
                    key={option.id}
                    style={[
                      styles.modalOption,
                      selected && styles.modalOptionSelected,
                    ]}
                    onPress={() => {
                      setTargetId(option.id);
                      setTargetPickerOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.modalOptionText,
                        selected && styles.modalOptionTextSelected,
                        textStyle,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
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
    gap: 20,
  },
  headerBlock: {
    gap: 4,
  },
  title: {
    color: theme.color.onSurface,
    fontSize: 24,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
  subtitle: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
  },
  configBlock: {
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "500",
    paddingHorizontal: 2,
  },
  segmentedBox: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 12,
    backgroundColor: theme.color.surfaceContainerLow,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.45)",
    gap: 4,
  },
  segmentedOption: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentedOptionActive: {
    backgroundColor: theme.color.surfaceContainerLowest,
  },
  segmentedText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "500",
  },
  segmentedTextActive: {
    color: theme.color.onSurface,
    fontWeight: "600",
  },
  timeframeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timeframePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  timeframePillActive: {
    backgroundColor: theme.color.secondaryContainer,
  },
  timeframePillIdle: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.55)",
  },
  timeframeText: {
    fontSize: 12,
    fontWeight: "500",
  },
  timeframeTextActive: {
    color: theme.color.onSecondaryContainer,
    fontWeight: "600",
  },
  timeframeTextIdle: {
    color: theme.color.onSurfaceVariant,
  },
  selectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.color.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.65)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  selectButtonText: {
    color: theme.color.onSurface,
    fontSize: 14,
    flex: 1,
  },
  periodNavigator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.color.surfaceContainerLow,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  periodArrowBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  periodArrowText: {
    color: theme.color.onSurface,
    fontSize: 18,
    fontWeight: "600",
  },
  periodLabelText: {
    color: theme.color.onSurface,
    fontSize: 13,
    fontWeight: "600",
  },
  generateBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: theme.color.primary,
    borderRadius: 12,
    paddingVertical: 13,
  },
  generateBtnText: {
    color: theme.color.onPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.86,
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
  previewCard: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.45)",
    overflow: "hidden",
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(198, 198, 205, 0.35)",
  },
  previewHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  previewTitle: {
    color: theme.color.onSurface,
    fontSize: 14,
    fontWeight: "600",
  },
  previewSubtitle: {
    color: theme.color.onSurfaceVariant,
    fontSize: 11,
  },
  readyBadge: {
    backgroundColor: "rgba(111, 251, 190, 0.48)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  readyBadgeText: {
    color: theme.color.onTertiaryFixedVariant,
    fontSize: 11,
    fontWeight: "600",
  },
  metricsRow: {
    flexDirection: "row",
    backgroundColor: "rgba(239, 244, 255, 0.55)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(198, 198, 205, 0.35)",
  },
  metricCell: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 3,
  },
  metricDivider: {
    borderStartWidth: 1,
    borderStartColor: "rgba(198, 198, 205, 0.35)",
  },
  metricLabel: {
    color: theme.color.onSurfaceVariant,
    fontSize: 11,
  },
  metricValue: {
    color: theme.color.onSurface,
    fontSize: 18,
    fontWeight: "600",
  },
  rowsContainer: {
    paddingHorizontal: 16,
  },
  loadingBox: {
    paddingVertical: 28,
    alignItems: "center",
  },
  emptyRows: {
    paddingVertical: 24,
    alignItems: "center",
  },
  emptyRowsText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
    textAlign: "center",
  },
  reportRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
  },
  reportRowBorder: {
    borderTopWidth: 1,
    borderTopColor: "rgba(198, 198, 205, 0.35)",
  },
  reportRowCopy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: theme.color.onSurface,
    fontSize: 13,
    fontWeight: "600",
  },
  rowMeta: {
    color: theme.color.onSurfaceVariant,
    fontSize: 11,
  },
  rowRate: {
    fontSize: 12,
    fontWeight: "600",
  },
  rowRateHigh: {
    color: theme.color.secondary,
  },
  rowRateMuted: {
    color: theme.color.onSurfaceVariant,
  },
  exportSection: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "rgba(239, 244, 255, 0.6)",
    borderTopWidth: 1,
    borderTopColor: "rgba(198, 198, 205, 0.35)",
    gap: 10,
  },
  exportLabel: {
    color: theme.color.onSurfaceVariant,
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  exportButtons: {
    flexDirection: "row",
    gap: 8,
  },
  exportBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 9,
    backgroundColor: theme.color.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: "rgba(198, 198, 205, 0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  disabledBtn: {
    opacity: 0.45,
  },
  exportBtnText: {
    color: theme.color.onSurface,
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
    maxHeight: "65%",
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
    maxHeight: 320,
  },
  modalOption: {
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.surfaceContainerLow,
  },
  modalOptionSelected: {
    backgroundColor: theme.color.surfaceContainerLow,
  },
  modalOptionText: {
    color: theme.color.onSurface,
    fontSize: 14,
    fontWeight: "500",
  },
  modalOptionTextSelected: {
    color: theme.color.secondary,
    fontWeight: "600",
  },
});
