import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { fetchClass, type ClassDetail, type ClassRecord } from "../../classes/api";
import { fetchClassSessions, type ClassSessionRecord } from "../../sessions/api";
import { useLocalization } from "../../../providers";
import { theme } from "../../../theme";
import { fetchDailyReport, type ReporterEntry } from "../api";
import { formatReportDate, localISODate } from "../dates";
import { addISODate, reportPeriod } from "../report-utils";
import { shareReportFile } from "../share";
import { reporterText, type ReporterMessage } from "../strings";

type Props = {
  accessToken: string;
  classes: ClassRecord[];
};

type Period = "week" | "month" | "year";
type DatedEntry = ReporterEntry & { date: string };

const entryLabels: Record<
  NonNullable<
    ReporterEntry["status"] | ReporterEntry["performance"] | ReporterEntry["homework"]
  >,
  ReporterMessage
> = {
  PRESENT: "present",
  ABSENT: "absent",
  EXCELLENT: "excellent",
  GOOD: "good",
  WEAK: "weak",
  DONE: "done",
  INCOMPLETE: "incomplete",
  NOT_DONE: "notDone",
  NO_HOMEWORK: "noHomework",
  LATE: "late",
  EXCUSED: "excused",
};

function entryLabel(
  locale: "en" | "fa",
  value: ReporterEntry["status"] | ReporterEntry["performance"] | ReporterEntry["homework"],
): string {
  return value ? reporterText(locale, entryLabels[value]) : "—";
}

async function fetchPeriodEntries(
  accessToken: string,
  classId: string,
  from: string,
  to: string,
): Promise<DatedEntry[]> {
  const sessions: ClassSessionRecord[] = [];
  let page = 1;
  let totalCount = 0;
  do {
    const result = await fetchClassSessions(accessToken, classId, {
      from: `${from}T00:00:00.000Z`,
      to: `${addISODate(to, 1)}T00:00:00.000Z`,
      page,
      limit: 100,
    });
    sessions.push(...result.items);
    totalCount = result.totalCount;
    page += 1;
  } while (sessions.length < totalCount);

  const reports = await Promise.all(
    sessions
      .filter((session) => {
        if (!session.reporterDate) return false;
        const date = session.reporterDate.slice(0, 10);
        return date >= from && date <= to;
      })
      .map(async (session) => {
        const date = session.reporterDate!.slice(0, 10);
        const report = await fetchDailyReport(accessToken, classId, date);
        return report.records.map((record) => ({ ...record, date }));
      }),
  );
  return reports.flat();
}

function percentage(value: number, total: number): number | null {
  return total > 0 ? Math.round((value / total) * 100) : null;
}

function tally(records: DatedEntry[]) {
  const present = records.filter((item) => item.status === "PRESENT").length;
  const absent = records.filter((item) => item.status === "ABSENT").length;
  const excellent = records.filter((item) => item.performance === "EXCELLENT").length;
  const good = records.filter((item) => item.performance === "GOOD").length;
  const weak = records.filter((item) => item.performance === "WEAK").length;
  const done = records.filter((item) => item.homework === "DONE").length;
  const incomplete = records.filter((item) => item.homework === "INCOMPLETE").length;
  const notDone = records.filter((item) => item.homework === "NOT_DONE").length;
  const performanceCount = excellent + good + weak;
  const homeworkCount = done + incomplete + notDone;
  const score =
    performanceCount > 0
      ? (excellent * 3 + good * 2 + weak) / performanceCount
      : null;
  return {
    present,
    absent,
    excellent,
    good,
    weak,
    done,
    incomplete,
    notDone,
    attendanceRate: percentage(present, present + absent),
    performanceScore: score,
    performanceRate: score === null ? null : Math.round((score / 3) * 100),
    homeworkRate: percentage(done, homeworkCount),
  };
}

function percent(value: number | null): string {
  return value === null ? "—" : `${value}%`;
}

export default function PerformanceView({ accessToken, classes }: Props) {
  const { locale } = useLocalization();
  const [classId, setClassId] = useState("");
  const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
  const [kind, setKind] = useState<Period>("week");
  const [offset, setOffset] = useState(0);
  const [entries, setEntries] = useState<DatedEntry[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentPeriod, setStudentPeriod] = useState<Period>("week");
  const [studentOffset, setStudentOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [studentError, setStudentError] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [individualResult, setIndividualResult] = useState<{
    key: string;
    entries: DatedEntry[];
  } | null>(null);
  const activeClassId = classes.some((item) => item.id === classId)
    ? classId
    : classes[0]?.id ?? "";

  const range = useMemo(
    () => reportPeriod(localISODate(), kind, offset),
    [kind, offset],
  );
  const studentRange = useMemo(
    () => reportPeriod(localISODate(), studentPeriod, studentOffset),
    [studentOffset, studentPeriod],
  );
  const studentQueryKey = `${activeClassId}:${selectedStudentId}:${studentRange.from}:${studentRange.to}`;

  useEffect(() => {
    if (!activeClassId) return;
    let active = true;
    const load = async () => {
      try {
        const [detail, periodEntries] = await Promise.all([
          fetchClass(accessToken, activeClassId),
          fetchPeriodEntries(accessToken, activeClassId, range.from, range.to),
        ]);
        if (!active) return;
        setClassDetail(detail);
        setEntries(periodEntries);
        setError("");
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : reporterText(locale, "loadFailed"),
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [accessToken, activeClassId, locale, range.from, range.to, reloadVersion]);

  useEffect(() => {
    if (!selectedStudentId || !activeClassId) return;
    let active = true;
    const key = studentQueryKey;
    void fetchPeriodEntries(
      accessToken,
      activeClassId,
      studentRange.from,
      studentRange.to,
    )
      .then((result) => {
        if (active) {
          setIndividualResult({ key, entries: result });
        }
      })
      .catch((requestError) => {
        if (active) {
          setStudentError({
            key,
            message:
              requestError instanceof Error
                ? requestError.message
                : reporterText(locale, "loadFailed"),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [
    accessToken,
    activeClassId,
    locale,
    selectedStudentId,
    studentRange.from,
    studentRange.to,
    studentQueryKey,
    reloadVersion,
  ]);

  const total = tally(entries);
  const selectedStudent = classDetail?.students.find(
    (student) => student.id === selectedStudentId,
  );
  const studentEntries =
    individualResult?.key === studentQueryKey ? individualResult.entries : [];
  const studentRangeLoaded = individualResult?.key === studentQueryKey;
  const currentStudentError =
    studentError?.key === studentQueryKey ? studentError.message : "";
  const filteredStudentEntries = studentEntries
    .filter(
      (entry) =>
        entry.studentId === selectedStudentId &&
        entry.date >= studentRange.from &&
        entry.date <= studentRange.to,
    )
    .sort((left, right) => left.date.localeCompare(right.date));
  const individual = tally(filteredStudentEntries);

  const studentReport = async () => {
    if (!selectedStudent) return;
    const text = [
      reporterText(locale, "reports"),
      `${selectedStudent.name} · ${classDetail?.name ?? ""}`,
      `${formatReportDate(studentRange.from, locale)} – ${formatReportDate(studentRange.to, locale)}`,
      "",
      `${reporterText(locale, "attendance")}: ${individual.present} / ${individual.present + individual.absent} (${percent(individual.attendanceRate)})`,
      `${reporterText(locale, "schoolwork")}: ${individual.excellent} / ${individual.good} / ${individual.weak}; ${percent(individual.performanceRate)}`,
      `${reporterText(locale, "homework")}: ${individual.done} / ${individual.incomplete} / ${individual.notDone} (${percent(individual.homeworkRate)})`,
      "",
      ...filteredStudentEntries.map(
        (entry) =>
          `${formatReportDate(entry.date, locale)}: ${entryLabel(locale, entry.status)} | ${entryLabel(locale, entry.performance)} | ${entryLabel(locale, entry.homework)}${entry.note ? ` | ${entry.note}` : ""}`,
      ),
    ].join("\n");
    try {
      await shareReportFile(`student-report-${selectedStudent.id}.txt`, "text/plain", text);
    } catch (requestError) {
      setStudentError({
        key: studentQueryKey,
        message:
          requestError instanceof Error
            ? requestError.message
            : reporterText(locale, "loadFailed"),
      });
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {classes.map((item) => (
          <Pressable
            key={item.id}
            style={[styles.chip, activeClassId === item.id && styles.chipActive]}
            onPress={() => {
              setLoading(true);
              setClassId(item.id);
              setSelectedStudentId("");
            }}
          >
            <Text style={[styles.chipText, activeClassId === item.id && styles.chipTextActive]}>
              {item.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.periodRow}>
        {(["week", "month"] as const).map((value) => (
          <Pressable
            key={value}
            style={[styles.periodButton, kind === value && styles.periodButtonActive]}
            onPress={() => {
              setLoading(true);
              setKind(value);
              setOffset(0);
            }}
          >
            <Text style={[styles.periodText, kind === value && styles.periodTextActive]}>
              {reporterText(locale, value)}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.rangeRow}>
        <Pressable
          accessibilityRole="button"
          style={styles.rangeButton}
          onPress={() => {
            setLoading(true);
            setOffset((value) => value - 1);
          }}
        >
          <Text style={styles.rangeButtonText}>{reporterText(locale, "previous")}</Text>
        </Pressable>
        <Text style={styles.rangeLabel}>
          {formatReportDate(range.from, locale)} – {formatReportDate(range.to, locale)}
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={offset >= 0}
          style={[styles.rangeButton, offset >= 0 && styles.disabled]}
          onPress={() => {
            setLoading(true);
            setOffset((value) => Math.min(0, value + 1));
          }}
        >
          <Text style={styles.rangeButtonText}>{reporterText(locale, "next")}</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={theme.color.teal} style={styles.loader} />
      ) : error ? (
        <View style={styles.emptyCard}>
          <Text style={styles.error}>{error}</Text>
          <Pressable
            onPress={() => {
              setLoading(true);
              setReloadVersion((value) => value + 1);
            }}
          >
            <Text style={styles.link}>{reporterText(locale, "retry")}</Text>
          </Pressable>
        </View>
      ) : entries.length ? (
        <>
          <View style={styles.statGrid}>
            <Metric label={reporterText(locale, "attendance")} value={percent(total.attendanceRate)} />
            <Metric label={reporterText(locale, "schoolwork")} value={percent(total.performanceRate)} />
            <Metric label={reporterText(locale, "homework")} value={percent(total.homeworkRate)} />
          </View>
          <Distribution
            title={reporterText(locale, "attendance")}
            labels={[reporterText(locale, "present"), reporterText(locale, "absent")]}
            values={[total.present, total.absent]}
            colors={[theme.color.emerald, theme.color.rose]}
          />
          <Distribution
            title={reporterText(locale, "schoolwork")}
            labels={[
              reporterText(locale, "excellent"),
              reporterText(locale, "good"),
              reporterText(locale, "weak"),
            ]}
            values={[total.excellent, total.good, total.weak]}
            colors={[theme.color.emerald, "#F59E0B", theme.color.rose]}
          />
          <Distribution
            title={reporterText(locale, "homework")}
            labels={[
              reporterText(locale, "done"),
              reporterText(locale, "incomplete"),
              reporterText(locale, "notDone"),
              reporterText(locale, "noHomework"),
            ]}
            values={[
              total.done,
              total.incomplete,
              total.notDone,
              entries.filter((entry) => entry.homework === "NO_HOMEWORK").length,
            ]}
            colors={[theme.color.emerald, "#F59E0B", theme.color.rose, theme.color.border]}
          />

          <Text style={styles.sectionTitle}>{reporterText(locale, "students")}</Text>
          {classDetail?.students.map((student) => {
            const summary = tally(entries.filter((entry) => entry.studentId === student.id));
            const selected = student.id === selectedStudentId;
            return (
              <Pressable
                key={student.id}
                style={[styles.studentRow, selected && styles.studentRowSelected]}
                onPress={() => {
                  setSelectedStudentId(selected ? "" : student.id);
                  setStudentPeriod(kind);
                  setStudentOffset(offset);
                }}
              >
                <Text style={styles.studentName}>{student.name}</Text>
                <Text style={styles.studentMeta}>
                  {reporterText(locale, "attendance")} {percent(summary.attendanceRate)} ·{" "}
                  {reporterText(locale, "homework")} {percent(summary.homeworkRate)}
                </Text>
                <Text style={styles.studentScore}>
                  {summary.performanceScore === null
                    ? reporterText(locale, "noRecords")
                    : `${summary.performanceScore.toFixed(1)} / 3`}
                </Text>
              </Pressable>
            );
          })}
        </>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.meta}>{reporterText(locale, "noRecords")}</Text>
        </View>
      )}

      {selectedStudent ? (
        <View style={styles.reportCard}>
          <View style={styles.studentReportHeading}>
            <Text style={styles.sectionTitle}>{selectedStudent.name}</Text>
            <Pressable
              disabled={!studentRangeLoaded}
              onPress={() => void studentReport()}
            >
              <Text style={styles.link}>{reporterText(locale, "shareAction")}</Text>
            </Pressable>
          </View>
          <View style={styles.periodRow}>
            {(["week", "month", "year"] as const).map((value) => (
              <Pressable
                key={value}
                style={[styles.periodButton, studentPeriod === value && styles.periodButtonActive]}
                onPress={() => {
                  setStudentPeriod(value);
                  setStudentOffset(0);
                }}
              >
                <Text style={[styles.periodText, studentPeriod === value && styles.periodTextActive]}>
                  {reporterText(locale, value)}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.rangeRow}>
            <Pressable style={styles.rangeButton} onPress={() => setStudentOffset((value) => value - 1)}>
              <Text style={styles.rangeButtonText}>{reporterText(locale, "previous")}</Text>
            </Pressable>
            <Text style={styles.rangeLabel}>
              {formatReportDate(studentRange.from, locale)} – {formatReportDate(studentRange.to, locale)}
            </Text>
            <Pressable
              style={[styles.rangeButton, studentOffset >= 0 && styles.disabled]}
              disabled={studentOffset >= 0}
              onPress={() => setStudentOffset((value) => Math.min(0, value + 1))}
            >
              <Text style={styles.rangeButtonText}>{reporterText(locale, "next")}</Text>
            </Pressable>
          </View>
          <Text style={styles.meta}>
            {reporterText(locale, "attendance")}: {individual.present}/{individual.present + individual.absent} ·{" "}
            {reporterText(locale, "schoolwork")}: {individual.excellent}/{individual.good}/{individual.weak} ·{" "}
            {reporterText(locale, "homework")}: {individual.done}/{individual.incomplete}/{individual.notDone}
          </Text>
          {currentStudentError ? (
            <View>
              <Text style={styles.error}>{currentStudentError}</Text>
              <Pressable onPress={() => setReloadVersion((version) => version + 1)}>
                <Text style={styles.link}>{reporterText(locale, "retry")}</Text>
              </Pressable>
            </View>
          ) : !studentRangeLoaded ? (
            <ActivityIndicator color={theme.color.teal} style={styles.loader} />
          ) : filteredStudentEntries.length ? (
            filteredStudentEntries.map((entry) => (
              <Text key={entry.date} style={styles.entryLine}>
                {formatReportDate(entry.date, locale)}: {entryLabel(locale, entry.status)} ·{" "}
                {entryLabel(locale, entry.performance)} · {entryLabel(locale, entry.homework)}
                {entry.note ? ` · ${entry.note}` : ""}
              </Text>
            ))
          ) : (
            <Text style={styles.meta}>{reporterText(locale, "noRecords")}</Text>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.meta}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function Distribution({
  title,
  labels,
  values,
  colors,
}: {
  title: string;
  labels: string[];
  values: number[];
  colors: string[];
}) {
  const total = values.reduce((sum, value) => sum + value, 0);
  return (
    <View style={styles.distributionCard}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.stackedBar}>
        {values.map((value, index) =>
          value > 0 && total > 0 ? (
            <View
              key={labels[index]}
              style={{
                width: `${(value / total) * 100}%`,
                height: 10,
                backgroundColor: colors[index],
              }}
            />
          ) : null,
        )}
      </View>
      <View style={styles.legend}>
        {labels.map((label, index) => (
          <Text key={label} style={styles.legendText}>
            <Text style={{ color: colors[index] }}>● </Text>
            {label}: {values[index]}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: theme.spacing.md,
    gap: theme.spacing.md,
    paddingBottom: 52,
  },
  title: {
    color: theme.color.navy,
    fontSize: 22,
    fontWeight: "700",
  },
  chips: {
    gap: theme.spacing.xs,
  },
  chip: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    justifyContent: "center",
    paddingHorizontal: 13,
  },
  chipActive: {
    backgroundColor: theme.color.navy,
    borderColor: theme.color.navy,
  },
  chipText: {
    color: theme.color.body,
    fontSize: 12,
    fontWeight: "700",
  },
  chipTextActive: {
    color: theme.color.white,
  },
  periodRow: {
    flexDirection: "row",
    gap: theme.spacing.xs,
  },
  periodButton: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  periodButtonActive: {
    borderColor: theme.color.teal,
    backgroundColor: "#F0FDFA",
  },
  periodText: {
    color: theme.color.body,
    fontSize: 12,
    fontWeight: "700",
  },
  periodTextActive: {
    color: theme.color.tealDark,
  },
  rangeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.xs,
  },
  rangeButton: {
    minHeight: 38,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 9,
  },
  rangeButtonText: {
    color: theme.color.navy,
    fontSize: 11,
    fontWeight: "700",
  },
  rangeLabel: {
    flex: 1,
    color: theme.color.body,
    fontSize: 12,
    textAlign: "center",
  },
  disabled: {
    opacity: 0.4,
  },
  statGrid: {
    flexDirection: "row",
    gap: theme.spacing.xs,
  },
  metric: {
    flex: 1,
    minHeight: 68,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: 10,
    justifyContent: "space-between",
  },
  metricValue: {
    color: theme.color.navy,
    fontSize: 19,
    fontWeight: "700",
  },
  distributionCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.color.navy,
    fontSize: 15,
    fontWeight: "700",
  },
  stackedBar: {
    height: 10,
    borderRadius: 999,
    backgroundColor: "#E2E8F0",
    overflow: "hidden",
    flexDirection: "row",
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  legendText: {
    color: theme.color.body,
    fontSize: 10,
  },
  studentRow: {
    minHeight: 70,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    gap: 4,
  },
  studentRowSelected: {
    borderColor: theme.color.teal,
    backgroundColor: "#F0FDFA",
  },
  studentName: {
    color: theme.color.navy,
    fontSize: 14,
    fontWeight: "700",
  },
  studentMeta: {
    color: theme.color.body,
    fontSize: 11,
  },
  studentScore: {
    color: theme.color.tealDark,
    fontSize: 12,
    fontWeight: "700",
  },
  reportCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  studentReportHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  entryLine: {
    color: theme.color.body,
    fontSize: 11,
    lineHeight: 18,
  },
  meta: {
    color: theme.color.muted,
    fontSize: 11,
    lineHeight: 18,
  },
  loader: {
    margin: theme.spacing.lg,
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
  error: {
    color: theme.color.rose,
    fontSize: 13,
  },
  link: {
    color: theme.color.tealDark,
    fontWeight: "700",
  },
});
