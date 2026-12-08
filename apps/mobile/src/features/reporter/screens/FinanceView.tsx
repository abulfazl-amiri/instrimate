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

import { useLocalization } from "../../../providers";
import { theme } from "../../../theme";
import {
  fetchReporterStudents,
  fetchTeacherIncomePercentage,
  updateTeacherIncomePercentage,
  type ReporterStudent,
} from "../api";
import { reporterText } from "../strings";

type Props = {
  accessToken: string;
};

function formatMoney(value: number, locale: "en" | "fa"): string {
  return new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US", {
    maximumFractionDigits: 2,
  }).format(value);
}

export default function FinanceView({ accessToken }: Props) {
  const { locale, isRTL } = useLocalization();
  const [students, setStudents] = useState<ReporterStudent[]>([]);
  const [rate, setRate] = useState("100");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [records, incomeRate] = await Promise.all([
        fetchReporterStudents(accessToken),
        fetchTeacherIncomePercentage(accessToken),
      ]);
      setStudents(records);
      setRate(String(incomeRate));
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

  const gross = useMemo(
    () =>
      students.reduce(
        (sum, student) =>
          sum +
          (student.registrationFee ?? 0) +
          student.registrationHistory.reduce(
            (historySum, registration) => historySum + (registration.registrationFee ?? 0),
            0,
          ),
        0,
      ),
    [students],
  );
  const percentage = Number(rate);
  const validRate = Number.isFinite(percentage) && percentage >= 0 && percentage <= 100;

  const save = async () => {
    if (!validRate) {
      setError("Enter a percentage from 0 to 100.");
      return;
    }
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const savedRate = await updateTeacherIncomePercentage(accessToken, percentage);
      setRate(String(savedRate));
      setSaved(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : reporterText(locale, "loadFailed"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{reporterText(locale, "finance")}</Text>
      <View style={styles.calculationCard}>
        <Text style={styles.sectionTitle}>{reporterText(locale, "gross")}</Text>
        <Text style={styles.label}>{reporterText(locale, "sharePercent")}</Text>
        <TextInput
          value={rate}
          onChangeText={(value) => {
            setRate(value);
            setSaved(false);
          }}
          keyboardType="decimal-pad"
          style={[styles.input, { textAlign: isRTL ? "right" : "left" }]}
        />
        <View style={styles.stats}>
          <Stat label={reporterText(locale, "gross")} value={formatMoney(gross, locale)} />
          <Stat
            label={reporterText(locale, "sharePercent")}
            value={`${formatMoney(validRate ? percentage : 0, locale)}%`}
          />
          <Stat
            label={reporterText(locale, "net")}
            value={formatMoney(validRate ? (gross * percentage) / 100 : 0, locale)}
            emphasis
          />
        </View>
        <Text style={styles.notice}>{reporterText(locale, "calculationNotice")}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {saved ? <Text style={styles.success}>{reporterText(locale, "savedServer")}</Text> : null}
        <Pressable
          disabled={saving || !validRate}
          style={[styles.saveButton, (saving || !validRate) && styles.disabled]}
          onPress={() => void save()}
        >
          {saving ? (
            <ActivityIndicator color={theme.color.white} />
          ) : (
            <Text style={styles.saveButtonText}>{reporterText(locale, "save")}</Text>
          )}
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>{reporterText(locale, "students")}</Text>
      {loading ? (
        <ActivityIndicator color={theme.color.teal} style={styles.loader} />
      ) : (
        students.map((student) => (
          <View key={student.id} style={styles.studentCard}>
            <View style={styles.row}>
              <Text style={styles.studentName}>{student.name}</Text>
              <Text style={styles.fee}>{formatMoney(student.registrationFee ?? 0, locale)}</Text>
            </View>
            <Text style={styles.meta}>
              {student.classes.map((item) => item.name).join(" · ")}
            </Text>
            <Text style={styles.meta}>
              {reporterText(locale, "father")}: {student.fatherName || "—"} ·{" "}
              {reporterText(locale, "registrationId")}: {student.registrationId || "—"}
            </Text>
            {student.registrationHistory.map((item) => (
              <Text key={item.id} style={styles.meta}>
                {reporterText(locale, "history")}: {formatMoney(item.registrationFee ?? 0, locale)}
              </Text>
            ))}
          </View>
        ))
      )}
      {!loading && students.length === 0 ? (
        <Text style={styles.notice}>{reporterText(locale, "empty")}</Text>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value, emphasis = false }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, emphasis && styles.statEmphasis]}>{value}</Text>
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
  calculationCard: {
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
  label: {
    color: theme.color.body,
    fontSize: 12,
    fontWeight: "700",
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    color: theme.color.navy,
    paddingHorizontal: 12,
  },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
  },
  stat: {
    flexGrow: 1,
    flexBasis: "30%",
    minHeight: 68,
    borderRadius: theme.radius.md,
    backgroundColor: "#F8FAFC",
    padding: 10,
    justifyContent: "space-between",
  },
  statLabel: {
    color: theme.color.muted,
    fontSize: 10,
  },
  statValue: {
    color: theme.color.navy,
    fontSize: 15,
    fontWeight: "700",
  },
  statEmphasis: {
    color: theme.color.emeraldText,
  },
  notice: {
    color: theme.color.muted,
    fontSize: 12,
    lineHeight: 19,
  },
  saveButton: {
    minHeight: 46,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: {
    color: theme.color.white,
    fontSize: 14,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.6,
  },
  error: {
    color: theme.color.rose,
    fontSize: 13,
  },
  success: {
    color: theme.color.emeraldText,
    fontSize: 13,
  },
  studentCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  studentName: {
    color: theme.color.navy,
    fontSize: 15,
    fontWeight: "700",
  },
  fee: {
    color: theme.color.emeraldText,
    fontWeight: "700",
  },
  meta: {
    color: theme.color.muted,
    fontSize: 11,
  },
  loader: {
    margin: theme.spacing.lg,
  },
});
