import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";

import { useLocalization } from "../../../providers";
import { theme } from "../../../theme";
import { fetchReporterStudents, type ReporterStudent } from "../api";
import { formatReportDate, localISODate } from "../dates";
import {
  isProfileComplete,
  registrationMonth,
  registrationState,
} from "../report-utils";
import { reporterText } from "../strings";

type Props = {
  accessToken: string;
};

type StudentStatus = "all" | "active" | "expired" | "inactive" | "none";
type InfoStatus = "all" | "complete" | "incomplete";

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

function money(value: number | null, locale: "en" | "fa"): string {
  return new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US", {
    maximumFractionDigits: 2,
  }).format(value ?? 0);
}

export default function StudentsView({ accessToken }: Props) {
  const { locale, isRTL } = useLocalization();
  const [students, setStudents] = useState<ReporterStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StudentStatus>("all");
  const [infoFilter, setInfoFilter] = useState<InfoStatus>("all");
  const [month, setMonth] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setStudents(await fetchReporterStudents(accessToken));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : reporterText(locale, "loadFailed"),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken]);

  const classes = useMemo(() => {
    const result = new Map<string, string>();
    students.forEach((student) => student.classes.forEach((item) => result.set(item.id, item.name)));
    return [...result.entries()];
  }, [students]);

  const counts = useMemo(() => {
    const today = localISODate();
    return {
      total: students.length,
      active: students.filter((student) => registrationState(student, today) === "active").length,
      expired: students.filter((student) => registrationState(student, today) === "expired").length,
      inactive: students.filter((student) => registrationState(student, today) === "inactive").length,
    };
  }, [students]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const monthKey = toLatinDigits(month.trim());
    const today = localISODate();
    return students.filter((student) => {
      const state = registrationState(student, today);
      const complete = isProfileComplete(student);
      const searchable = [
        student.name,
        student.fatherName ?? "",
        student.phone ?? "",
        student.registrationId ?? "",
        student.profileNote ?? "",
        ...student.classes.map((item) => item.name),
      ]
        .join(" ")
        .toLocaleLowerCase();
      const matchesMonth =
        !monthKey ||
        [student.registrationStart, ...student.registrationHistory.map((item) => item.registrationStart)]
          .some((value) => value && toLatinDigits(registrationMonth(value, locale)) === monthKey);
      return (
        (!query || searchable.includes(query)) &&
        (classFilter === "all" || student.classes.some((item) => item.id === classFilter)) &&
        (statusFilter === "all" || state === statusFilter) &&
        (infoFilter === "all" || complete === (infoFilter === "complete")) &&
        matchesMonth
      );
    });
  }, [classFilter, infoFilter, locale, month, search, statusFilter, students]);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.headingRow}>
        <Text style={styles.title}>{reporterText(locale, "students")}</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.push("/student-form")}>
          <Text style={styles.primaryText}>+ {reporterText(locale, "addStudent")}</Text>
        </Pressable>
      </View>

      <View style={styles.statsGrid}>
        {[
          [reporterText(locale, "totalStudents"), counts.total],
          [reporterText(locale, "activeStudents"), counts.active],
          [reporterText(locale, "expiredStudents"), counts.expired],
          [reporterText(locale, "inactiveStudents"), counts.inactive],
        ].map(([label, count]) => (
          <View key={String(label)} style={styles.statCard}>
            <Text style={styles.statLabel}>{label}</Text>
            <Text style={styles.statValue}>{count}</Text>
          </View>
        ))}
      </View>

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder={reporterText(locale, "search")}
        placeholderTextColor={theme.color.placeholder}
        style={[styles.input, { textAlign: isRTL ? "right" : "left" }]}
      />
      <TextInput
        value={month}
        onChangeText={setMonth}
        placeholder={reporterText(locale, "registrationMonth")}
        placeholderTextColor={theme.color.placeholder}
        keyboardType="numbers-and-punctuation"
        style={[styles.input, styles.monthInput, { textAlign: isRTL ? "right" : "left" }]}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {(["all", "active", "expired", "inactive", "none"] as const).map((value) => (
          <FilterChip
            key={value}
            label={value === "all" ? reporterText(locale, "allStates") : reporterText(locale, value === "none" ? "noDate" : value)}
            selected={statusFilter === value}
            onPress={() => setStatusFilter(value)}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        <FilterChip
          label={reporterText(locale, "classes")}
          selected={classFilter === "all"}
          onPress={() => setClassFilter("all")}
        />
        {classes.map(([id, name]) => (
          <FilterChip
            key={id}
            label={name}
            selected={classFilter === id}
            onPress={() => setClassFilter(id)}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {(["all", "complete", "incomplete"] as const).map((value) => (
          <FilterChip
            key={value}
            label={
              value === "all"
                ? reporterText(locale, "allStates")
                : reporterText(locale, value === "complete" ? "completeInfo" : "incompleteInfo")
            }
            selected={infoFilter === value}
            onPress={() => setInfoFilter(value)}
          />
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={theme.color.teal} style={styles.loader} />
      ) : error ? (
        <View style={styles.emptyCard}>
          <Text style={styles.error}>{error}</Text>
          <Pressable style={styles.secondaryButton} onPress={() => void load()}>
            <Text style={styles.secondaryText}>{reporterText(locale, "retry")}</Text>
          </Pressable>
        </View>
      ) : filtered.length ? (
        filtered.map((student) => {
          const state = registrationState(student, localISODate());
          const complete = isProfileComplete(student);
          return (
            <View key={student.id} style={styles.studentCard}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/student/${student.id}`)}
              >
                <View style={styles.studentTitleRow}>
                  <Text style={styles.studentName}>{student.name}</Text>
                  <Text style={[styles.badge, state === "active" ? styles.activeBadge : styles.inactiveBadge]}>
                    {reporterText(locale, state === "none" ? "noDate" : state)}
                  </Text>
                </View>
                <Text style={styles.meta}>{student.classes.map((item) => item.name).join(" · ") || "—"}</Text>
                <View style={styles.profileGrid}>
                  <ProfileField label={reporterText(locale, "father")} value={student.fatherName} />
                  <ProfileField label={reporterText(locale, "registrationId")} value={student.registrationId} />
                  <ProfileField label={reporterText(locale, "fee")} value={money(student.registrationFee, locale)} />
                  <ProfileField
                    label={reporterText(locale, "registrationStart")}
                    value={student.registrationStart ? formatReportDate(student.registrationStart, locale) : "—"}
                  />
                  <ProfileField
                    label={reporterText(locale, "registrationEnd")}
                    value={student.registrationEnd ? formatReportDate(student.registrationEnd, locale) : "—"}
                  />
                  <ProfileField
                    label={reporterText(locale, "history")}
                    value={String(student.registrationHistory.length)}
                  />
                </View>
                <Text style={[styles.completeness, complete ? styles.activeText : styles.inactiveText]}>
                  {reporterText(locale, complete ? "completeInfo" : "incompleteInfo")}
                </Text>
              </Pressable>
              <View style={styles.actionRow}>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={() => router.push({ pathname: "/student-form", params: { id: student.id } })}
                >
                  <Text style={styles.secondaryText}>{reporterText(locale, "editRegistration")}</Text>
                </Pressable>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={() => router.push({ pathname: "/student-renew", params: { id: student.id } })}
                >
                  <Text style={styles.secondaryText}>{reporterText(locale, "renewRegistration")}</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.meta}>{reporterText(locale, "empty")}</Text>
        </View>
      )}
    </ScrollView>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.filterChip, selected && styles.filterChipSelected]} onPress={onPress}>
      <Text style={[styles.filterText, selected && styles.filterTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function ProfileField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View style={styles.profileField}>
      <Text style={styles.profileLabel}>{label}</Text>
      <Text style={styles.profileValue}>{value || "—"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: theme.spacing.md,
    gap: theme.spacing.md,
    paddingBottom: 52,
  },
  headingRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  title: {
    color: theme.color.navy,
    fontSize: 22,
    fontWeight: "700",
  },
  primaryButton: {
    minHeight: 42,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
  },
  primaryText: {
    color: theme.color.white,
    fontSize: 13,
    fontWeight: "700",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: "45%",
    minHeight: 72,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: 12,
    justifyContent: "space-between",
  },
  statLabel: {
    color: theme.color.muted,
    fontSize: 11,
  },
  statValue: {
    color: theme.color.navy,
    fontSize: 22,
    fontWeight: "700",
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    paddingHorizontal: 12,
    color: theme.color.navy,
  },
  monthInput: {
    maxWidth: 240,
  },
  filters: {
    gap: theme.spacing.xs,
  },
  filterChip: {
    minHeight: 38,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: 999,
    backgroundColor: theme.color.white,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  filterChipSelected: {
    borderColor: theme.color.navy,
    backgroundColor: theme.color.navy,
  },
  filterText: {
    color: theme.color.body,
    fontSize: 12,
    fontWeight: "600",
  },
  filterTextSelected: {
    color: theme.color.white,
  },
  studentCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  studentTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  studentName: {
    flex: 1,
    color: theme.color.navy,
    fontSize: 17,
    fontWeight: "700",
  },
  badge: {
    overflow: "hidden",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: "700",
  },
  activeBadge: {
    color: theme.color.emeraldText,
    backgroundColor: theme.color.emeraldSurface,
  },
  inactiveBadge: {
    color: theme.color.amberText,
    backgroundColor: theme.color.amberSurface,
  },
  meta: {
    color: theme.color.muted,
    fontSize: 12,
  },
  profileGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderColor: "#F1F5F9",
    paddingTop: theme.spacing.sm,
    rowGap: theme.spacing.sm,
  },
  profileField: {
    width: "50%",
    paddingEnd: 8,
  },
  profileLabel: {
    color: theme.color.muted,
    fontSize: 10,
  },
  profileValue: {
    color: theme.color.navy,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  completeness: {
    fontSize: 12,
    fontWeight: "700",
  },
  activeText: {
    color: theme.color.emeraldText,
  },
  inactiveText: {
    color: theme.color.amberText,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
  },
  secondaryButton: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  secondaryText: {
    color: theme.color.navy,
    fontSize: 11,
    fontWeight: "700",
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
    textAlign: "center",
  },
  loader: {
    margin: theme.spacing.lg,
  },
});
