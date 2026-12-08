import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerChangeEvent,
} from "@react-native-community/datetimepicker";
import { useNetworkState } from "expo-network";
import { router } from "expo-router";

import { fetchClass, type ClassDetail, type ClassRecord } from "../../classes/api";
import { useLocalization } from "../../../providers";
import { theme } from "../../../theme";
import {
  fetchDailyReport,
  saveDailyReport,
  type DailyReport,
} from "../api";
import {
  getCachedData,
  getDraft,
  getPendingDrafts,
  saveCachedData,
  saveDraft,
  type LocalEntry,
  type ReporterDraft,
} from "../drafts";
import { datePickerValue, formatReportDate, localISODate } from "../dates";
import { buildDailyCsv, buildDailyText, reportRows } from "../report-utils";
import { shareReportFile } from "../share";
import { reporterText } from "../strings";

type Props = {
  accessToken: string;
  ownerId: string;
  classes: ClassRecord[];
};

type DailyEntries = Record<string, LocalEntry>;

const EMPTY_ENTRY: LocalEntry = {
  status: null,
  performance: null,
  homework: null,
  note: "",
  updatedAt: null,
};

const ATTENDANCE_OPTIONS = [
  ["PRESENT", "present"],
  ["ABSENT", "absent"],
] as const;
const PERFORMANCE_OPTIONS = [
  ["EXCELLENT", "excellent"],
  ["GOOD", "good"],
  ["WEAK", "weak"],
] as const;
const HOMEWORK_OPTIONS = [
  ["DONE", "done"],
  ["INCOMPLETE", "incomplete"],
  ["NOT_DONE", "notDone"],
  ["NO_HOMEWORK", "noHomework"],
] as const;

function entryIsComplete(entry: LocalEntry | undefined): boolean {
  if (!entry?.status) return false;
  return entry.status === "ABSENT" || Boolean(entry.performance && entry.homework);
}

function mapServerEntries(report: DailyReport): DailyEntries {
  return Object.fromEntries(
    report.records
      .filter((record) => record.status)
      .map((record) => [
        record.studentId,
        {
          status: record.status,
          performance: record.performance,
          homework: record.homework,
          note: record.note ?? "",
          updatedAt: record.updatedAt,
        },
      ]),
  );
}

function mergeRemoteEntries(
  local: DailyEntries,
  remote: DailyReport["records"],
): DailyEntries {
  const next = { ...local };
  for (const record of remote) {
    const existing = next[record.studentId];
    if (!existing || !existing.status) {
      next[record.studentId] = {
        status: record.status,
        performance: record.performance,
        homework: record.homework,
        note: record.note ?? "",
        updatedAt: record.updatedAt,
      };
    } else if (record.status === existing.status) {
      next[record.studentId] = { ...existing, updatedAt: record.updatedAt };
    }
  }
  return next;
}

function dateLabel(date: Date, locale: "en" | "fa"): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "medium",
  }).format(date);
}

export default function DailyReportView({ accessToken, ownerId, classes }: Props) {
  const { locale, isRTL } = useLocalization();
  const network = useNetworkState();
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(localISODate);
  const [roster, setRoster] = useState<ClassDetail | null>(null);
  const [entries, setEntries] = useState<DailyEntries>({});
  const [syncState, setSyncState] = useState<ReporterDraft["syncState"]>("pending");
  const [syncError, setSyncError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [exportFormat, setExportFormat] = useState<"txt" | "csv">("txt");
  const saveQueue = useRef(Promise.resolve());
  const entriesRef = useRef(entries);
  const syncLock = useRef(false);

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  useEffect(() => {
    if (!classId && classes.length) setClassId(classes[0].id);
  }, [classId, classes]);

  const persist = useCallback(
    (next: DailyEntries, state: ReporterDraft["syncState"] = "pending", error: string | null = null) => {
      const draft: ReporterDraft = {
        ownerId,
        classId,
        date,
        entries: next,
        syncState: state,
        syncError: error,
        savedAt: new Date().toISOString(),
      };
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(() => saveDraft(draft))
        .catch((error: unknown) => {
          setSyncState("error");
          setSyncError(
            error instanceof Error ? error.message : reporterText(locale, "syncError"),
          );
        });
      setSyncState(state);
      setSyncError(error ?? "");
    },
    [classId, date, locale, ownerId],
  );

  const loadReport = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    setLoadError("");
    try {
      const cachedRoster = await getCachedData<ClassDetail>(ownerId, `roster:${classId}`);
      if (cachedRoster) setRoster(cachedRoster);

      const localDraft = await getDraft(ownerId, classId, date);
      if (localDraft) {
        entriesRef.current = localDraft.entries;
        setEntries(localDraft.entries);
        setSyncState(localDraft.syncState);
        setSyncError(localDraft.syncError ?? "");
      } else {
        entriesRef.current = {};
        setEntries({});
        setSyncState("pending");
        setSyncError("");
      }

      if (network.isConnected === false) return;
      const [classRecord, remote] = await Promise.all([
        fetchClass(accessToken, classId),
        fetchDailyReport(accessToken, classId, date),
      ]);
      setRoster(classRecord);
      await saveCachedData(ownerId, `roster:${classId}`, classRecord);
      const entriesToUse =
        localDraft && localDraft.syncState !== "synced"
          ? localDraft.entries
          : mapServerEntries(remote);
      entriesRef.current = entriesToUse;
      setEntries(entriesToUse);
      if (!localDraft || localDraft.syncState === "synced") {
        persist(entriesToUse, "synced");
      }
    } catch (requestError) {
      setLoadError(
        requestError instanceof Error
          ? requestError.message
          : reporterText(locale, "loadFailed"),
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, classId, date, locale, network.isConnected, ownerId, persist]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const syncDraft = useCallback(
    async (draft: ReporterDraft) => {
      const records = Object.entries(draft.entries)
        .filter(([, entry]) => entry.status !== null)
        .map(([studentId, entry]) => ({
          studentId,
          status: entry.status!,
          note: entry.note.trim() || null,
          performance: entry.status === "ABSENT" ? null : entry.performance,
          homework: entry.status === "ABSENT" ? null : entry.homework,
          expectedUpdatedAt: entry.updatedAt,
        }));
      if (!records.length) return;

      const saved = await saveDailyReport(accessToken, {
        classId: draft.classId,
        date: draft.date,
        records,
      });
      const merged = mergeRemoteEntries(draft.entries, saved.records);
      const hasUnsubmitted = Object.values(merged).some((entry) => !entry.status);
      const nextState: ReporterDraft["syncState"] = hasUnsubmitted ? "pending" : "synced";
      const nextDraft = {
        ...draft,
        entries: merged,
        syncState: nextState,
        syncError: null,
        savedAt: new Date().toISOString(),
      };
      await saveDraft(nextDraft);
      if (draft.classId === classId && draft.date === date) {
        entriesRef.current = merged;
        setEntries(merged);
        setSyncState(nextState);
        setSyncError("");
      }
    },
    [accessToken, classId, date],
  );

  const syncPending = useCallback(async () => {
    if (!ownerId || !accessToken || network.isConnected !== true || syncLock.current) return;
    syncLock.current = true;
    setSyncing(true);
    try {
      await saveQueue.current;
      const pending = await getPendingDrafts(ownerId);
      for (const draft of pending) {
        try {
          await syncDraft(draft);
        } catch (requestError) {
          const conflict =
            typeof requestError === "object" &&
            requestError !== null &&
            "status" in requestError &&
            requestError.status === 409;
          const message = conflict
            ? reporterText(locale, "conflict")
            : requestError instanceof Error
              ? requestError.message
              : reporterText(locale, "syncError");
          const failed = {
            ...draft,
            syncState: conflict ? ("conflict" as const) : ("error" as const),
            syncError: message,
            savedAt: new Date().toISOString(),
          };
          await saveDraft(failed);
          if (draft.classId === classId && draft.date === date) {
            setSyncState(failed.syncState);
            setSyncError(message);
          }
        }
      }
    } finally {
      syncLock.current = false;
      setSyncing(false);
    }
  }, [accessToken, classId, date, locale, network.isConnected, ownerId, syncDraft]);

  useEffect(() => {
    if (network.isConnected !== true || syncState !== "pending") return;
    const timeout = setTimeout(() => void syncPending(), 700);
    return () => clearTimeout(timeout);
  }, [network.isConnected, syncPending, syncState]);

  const changeEntry = (studentId: string, patch: Partial<LocalEntry>) => {
    const current = entriesRef.current;
    const previous = current[studentId] ?? { ...EMPTY_ENTRY };
    const next = {
      ...current,
      [studentId]: {
        ...previous,
        ...patch,
        ...(patch.status === "ABSENT" ? { performance: null, homework: null } : {}),
      },
    };
    entriesRef.current = next;
    setEntries(next);
    persist(next);
  };

  const markAllPresent = () => {
    const next = { ...entriesRef.current };
    for (const student of roster?.students ?? []) {
      next[student.id] = {
        ...(next[student.id] ?? { ...EMPTY_ENTRY }),
        status: "PRESENT",
      };
    }
    entriesRef.current = next;
    setEntries(next);
    persist(next);
  };

  const keepDraftAndOverwrite = async () => {
    try {
      const remote = await fetchDailyReport(accessToken, classId, date);
      const remoteByStudent = new Map(remote.records.map((record) => [record.studentId, record]));
      const updated = Object.fromEntries(
        Object.entries(entriesRef.current).map(([studentId, entry]) => [
          studentId,
          { ...entry, updatedAt: remoteByStudent.get(studentId)?.updatedAt ?? null },
        ]),
      );
      entriesRef.current = updated;
      setEntries(updated);
      persist(updated);
      setSyncError("");
    } catch (requestError) {
      setSyncError(
        requestError instanceof Error
          ? requestError.message
          : reporterText(locale, "loadFailed"),
      );
    }
  };

  const entriesWithRoster = (roster?.students ?? []).map(
    (student) => entries[student.id] ?? EMPTY_ENTRY,
  );
  const completed = entriesWithRoster.filter(entryIsComplete).length;
  const present = entriesWithRoster.filter((entry) => entry.status === "PRESENT").length;
  const absent = entriesWithRoster.filter((entry) => entry.status === "ABSENT").length;
  const rows = roster
    ? reportRows(
        roster.name,
        formatReportDate(date, locale),
        roster.students,
        Object.entries(entries).map(([studentId, entry]) => ({
          studentId,
          studentName: roster.students.find((student) => student.id === studentId)?.name ?? "",
          status: entry.status,
          note: entry.note,
          markedAt: null,
          performance: entry.performance,
          homework: entry.homework,
          updatedAt: entry.updatedAt,
        })),
      )
    : [];
  const reportText = roster ? buildDailyText(locale, roster.name, formatReportDate(date, locale), rows) : "";
  const reportCsv = roster ? buildDailyCsv(locale, rows) : "";

  const share = async () => {
    if (!roster) return;
    const safeName = roster.name.replace(/[^A-Za-z0-9_-]/g, "_") || "class";
    const content = exportFormat === "txt" ? reportText : `\uFEFF${reportCsv}`;
    const extension = exportFormat;
    const mimeType = exportFormat === "txt" ? "text/plain" : "text/csv";
    try {
      await shareReportFile(
        `report_${safeName}_${date}.${extension}`,
        mimeType,
        content,
      );
    } catch (requestError) {
      setSyncError(
        requestError instanceof Error
          ? requestError.message
          : reporterText(locale, "syncError"),
      );
    }
  };

  const openDatePicker = () => {
    const value = datePickerValue(date);
    if (process.env.EXPO_OS === "android") {
      DateTimePickerAndroid.open({
        value,
        mode: "date",
        onValueChange: (_event: DateTimePickerChangeEvent, selected: Date) => {
          setDate(localISODate(selected));
        },
      });
      return;
    }
    setShowPicker(true);
  };

  if (!classes.length) {
    return (
      <View style={styles.empty}>
        <Text style={[styles.emptyTitle, { textAlign: isRTL ? "right" : "left" }]}>
          {reporterText(locale, "noClasses")}
        </Text>
        <Pressable style={styles.primaryButton} onPress={() => router.push("/class-form")}>
          <Text style={styles.primaryButtonText}>{reporterText(locale, "addClass")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.classChips}>
        {classes.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: item.id === classId }}
            style={[styles.classChip, item.id === classId && styles.classChipActive]}
            onPress={() => setClassId(item.id)}
          >
            <Text style={[styles.classChipText, item.id === classId && styles.classChipTextActive]}>
              {item.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{reporterText(locale, "chooseDate")}</Text>
        <Pressable style={styles.dateButton} onPress={openDatePicker}>
          <Text style={styles.dateValue}>{formatReportDate(date, locale)}</Text>
          <Text style={styles.dateHint}>{dateLabel(datePickerValue(date), locale)}</Text>
        </Pressable>
        {showPicker ? (
          <DateTimePicker
            value={datePickerValue(date)}
            mode="date"
            locale={locale === "fa" ? "fa-IR" : "en-US"}
            onChange={(_event, selected) => {
              setShowPicker(false);
              if (selected) setDate(localISODate(selected));
            }}
          />
        ) : null}
        <View style={styles.progressHeader}>
          <Text style={styles.bodyText}>{reporterText(locale, "progress")}</Text>
          <Text style={styles.progressCount}>{completed}/{roster?.students.length ?? 0}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${roster?.students.length ? (completed / roster.students.length) * 100 : 0}%`,
              },
            ]}
          />
        </View>
        <Text style={styles.metaText}>
          {reporterText(locale, "present")} {present} · {reporterText(locale, "absent")} {absent}
        </Text>
        <Pressable style={styles.secondaryButton} onPress={markAllPresent}>
          <Text style={styles.secondaryButtonText}>{reporterText(locale, "allPresent")}</Text>
        </Pressable>
      </View>

      <View style={styles.syncPanel}>
        <View style={styles.syncCopy}>
          <Text style={styles.syncTitle}>
            {network.isConnected === false
              ? reporterText(locale, "offline")
              : syncState === "synced"
                ? reporterText(locale, "savedServer")
                : syncState === "conflict"
                  ? reporterText(locale, "syncConflicts")
                  : syncState === "error"
                    ? reporterText(locale, "syncError")
                    : reporterText(locale, "savePending")}
          </Text>
          {syncError ? <Text style={styles.errorText}>{syncError}</Text> : null}
        </View>
        <Pressable
          disabled={syncing || network.isConnected === false}
          style={[styles.syncButton, (syncing || network.isConnected === false) && styles.disabled]}
          onPress={() => void syncPending()}
        >
          {syncing ? (
            <ActivityIndicator color={theme.color.white} />
          ) : (
            <Text style={styles.syncButtonText}>{reporterText(locale, "saveNow")}</Text>
          )}
        </Pressable>
        {syncState === "conflict" ? (
          <Pressable style={styles.overwriteButton} onPress={() => void keepDraftAndOverwrite()}>
            <Text style={styles.overwriteText}>{reporterText(locale, "keepDraft")}</Text>
          </Pressable>
        ) : null}
        {loadError ? <Text style={styles.errorText}>{loadError}</Text> : null}
        {loadError && network.isConnected !== false ? (
          <Pressable onPress={() => void loadReport()}>
            <Text style={styles.retryText}>{reporterText(locale, "retry")}</Text>
          </Pressable>
        ) : null}
      </View>

      {loading && !roster ? (
        <ActivityIndicator color={theme.color.teal} style={styles.loader} />
      ) : roster?.students.length ? (
        roster.students.map((student, index) => {
          const entry = entries[student.id] ?? EMPTY_ENTRY;
          const complete = entryIsComplete(entry);
          return (
            <View key={student.id} style={styles.studentCard}>
              <View style={styles.studentHeading}>
                <View style={styles.numberBadge}>
                  <Text style={styles.numberText}>{index + 1}</Text>
                </View>
                <Text style={styles.studentName}>{student.name}</Text>
                <Text style={[styles.statusBadge, complete ? styles.completeBadge : styles.pendingBadge]}>
                  {entry.status === "ABSENT"
                    ? reporterText(locale, "absent")
                    : complete
                      ? reporterText(locale, "complete")
                      : reporterText(locale, "needsWork")}
                </Text>
              </View>
              <OptionGroup
                label={reporterText(locale, "attendance")}
                options={ATTENDANCE_OPTIONS}
                value={entry.status}
                onSelect={(status) => changeEntry(student.id, { status })}
                locale={locale}
              />
              {entry.status !== "ABSENT" ? (
                <>
                  <OptionGroup
                    label={reporterText(locale, "schoolwork")}
                    options={PERFORMANCE_OPTIONS}
                    value={entry.performance}
                    onSelect={(performance) => changeEntry(student.id, { performance })}
                    locale={locale}
                  />
                  <OptionGroup
                    label={reporterText(locale, "homework")}
                    options={HOMEWORK_OPTIONS}
                    value={entry.homework}
                    onSelect={(homework) => changeEntry(student.id, { homework })}
                    locale={locale}
                  />
                </>
              ) : null}
              <TextInput
                value={entry.note}
                onChangeText={(note) => changeEntry(student.id, { note })}
                placeholder={reporterText(locale, entry.status === "ABSENT" ? "absentNote" : "note")}
                maxLength={200}
                style={[styles.noteInput, { textAlign: isRTL ? "right" : "left" }]}
              />
            </View>
          );
        })
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.metaText}>{reporterText(locale, "empty")}</Text>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => router.push({ pathname: "/class/[id]", params: { id: classId } })}
          >
            <Text style={styles.secondaryButtonText}>{reporterText(locale, "manage")}</Text>
          </Pressable>
        </View>
      )}

      <Pressable style={styles.secondaryButton} onPress={() => setShowExport((value) => !value)}>
        <Text style={styles.secondaryButtonText}>{reporterText(locale, "reportExport")}</Text>
      </Pressable>
      {showExport ? (
        <View style={styles.card}>
          <View style={styles.optionRow}>
            {(["txt", "csv"] as const).map((format) => (
              <Pressable
                key={format}
                style={[styles.formatButton, exportFormat === format && styles.formatButtonActive]}
                onPress={() => setExportFormat(format)}
              >
                <Text style={[styles.formatText, exportFormat === format && styles.formatTextActive]}>
                  {reporterText(locale, format)}
                  {format === "csv" ? " · Excel" : ""}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text selectable style={styles.previewText}>
            {exportFormat === "txt" ? reportText : reportCsv}
          </Text>
          <Pressable style={styles.primaryButton} onPress={() => void share()}>
            <Text style={styles.primaryButtonText}>{reporterText(locale, "shareAction")}</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

type OptionGroupProps<T extends string> = {
  label: string;
  options: readonly (readonly [T, Parameters<typeof reporterText>[1]])[];
  value: T | null;
  onSelect: (value: T) => void;
  locale: "en" | "fa";
};

function OptionGroup<T extends string>({
  label,
  options,
  value,
  onSelect,
  locale,
}: OptionGroupProps<T>) {
  return (
    <View style={styles.optionGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.optionRow}>
        {options.map(([option, key]) => {
          const selected = value === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[styles.option, selected && styles.optionSelected]}
              onPress={() => onSelect(option)}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                {reporterText(locale, key)}
              </Text>
            </Pressable>
          );
        })}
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
  classChips: {
    gap: theme.spacing.sm,
    paddingVertical: 2,
  },
  classChip: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  classChipActive: {
    backgroundColor: theme.color.navy,
    borderColor: theme.color.navy,
  },
  classChipText: {
    color: theme.color.body,
    fontSize: 14,
    fontWeight: "600",
  },
  classChipTextActive: {
    color: theme.color.white,
  },
  card: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.color.navy,
    fontSize: 17,
    fontWeight: "700",
  },
  dateButton: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  dateValue: {
    color: theme.color.navy,
    fontSize: 17,
    fontWeight: "700",
  },
  dateHint: {
    color: theme.color.muted,
    fontSize: 11,
    marginTop: 2,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: theme.spacing.xs,
  },
  bodyText: {
    color: theme.color.body,
    fontSize: 14,
    fontWeight: "600",
  },
  progressCount: {
    color: theme.color.navy,
    fontSize: 14,
    fontWeight: "700",
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "#E2E8F0",
    overflow: "hidden",
  },
  progressFill: {
    height: 8,
    borderRadius: 999,
    backgroundColor: theme.color.teal,
  },
  metaText: {
    color: theme.color.muted,
    fontSize: 12,
  },
  secondaryButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  secondaryButtonText: {
    color: theme.color.navy,
    fontSize: 13,
    fontWeight: "700",
  },
  syncPanel: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: "#EFF4FF",
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  syncCopy: {
    gap: 4,
  },
  syncTitle: {
    color: theme.color.navy,
    fontSize: 13,
    fontWeight: "700",
  },
  syncButton: {
    minHeight: 42,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.teal,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  syncButtonText: {
    color: theme.color.white,
    fontSize: 13,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.5,
  },
  overwriteButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.color.rose,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  overwriteText: {
    color: "#9F1239",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  errorText: {
    color: "#9F1239",
    fontSize: 12,
  },
  retryText: {
    color: theme.color.tealDark,
    fontWeight: "700",
  },
  loader: {
    margin: theme.spacing.lg,
  },
  studentCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  studentHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  numberBadge: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: "#EFF4FF",
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    color: theme.color.navy,
    fontSize: 13,
    fontWeight: "700",
  },
  studentName: {
    flex: 1,
    color: theme.color.navy,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "auto",
  },
  statusBadge: {
    overflow: "hidden",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 11,
    fontWeight: "700",
  },
  completeBadge: {
    color: theme.color.emeraldText,
    backgroundColor: theme.color.emeraldSurface,
  },
  pendingBadge: {
    color: theme.color.amberText,
    backgroundColor: theme.color.amberSurface,
  },
  optionGroup: {
    gap: theme.spacing.xs,
  },
  fieldLabel: {
    color: theme.color.body,
    fontSize: 12,
    fontWeight: "700",
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  option: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: 999,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 11,
  },
  optionSelected: {
    borderColor: theme.color.teal,
    backgroundColor: "#F0FDFA",
  },
  optionText: {
    color: theme.color.body,
    fontSize: 12,
    fontWeight: "600",
  },
  optionTextSelected: {
    color: theme.color.tealDark,
  },
  noteInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    paddingHorizontal: 12,
    color: theme.color.navy,
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: theme.color.white,
    fontSize: 14,
    fontWeight: "700",
  },
  formatButton: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  formatButtonActive: {
    borderColor: theme.color.navy,
    backgroundColor: theme.color.navy,
  },
  formatText: {
    color: theme.color.body,
    fontWeight: "700",
  },
  formatTextActive: {
    color: theme.color.white,
  },
  previewText: {
    color: theme.color.navy,
    fontSize: 12,
    lineHeight: 19,
  },
  empty: {
    flex: 1,
    padding: theme.spacing.lg,
    justifyContent: "center",
    gap: theme.spacing.md,
  },
  emptyTitle: {
    color: theme.color.body,
    fontSize: 15,
    lineHeight: 22,
  },
  emptyCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    alignItems: "center",
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
});
