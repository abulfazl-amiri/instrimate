import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { router } from "expo-router";

import type { ClassRecord } from "../../classes/api";
import { useLocalization } from "../../../providers";
import { theme } from "../../../theme";
import { analyzeReporterBackup, importReporterBackup } from "../backup-import";
import { formatReporterText, reporterText } from "../strings";

type Props = {
  accessToken: string;
  classes: ClassRecord[];
  onRefresh: () => Promise<void>;
};

export default function ClassesView({ accessToken, classes, onRefresh }: Props) {
  const { locale } = useLocalization();
  const [importing, setImporting] = useState(false);

  const selectBackup = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error(reporterText(locale, "importInvalid"));
      const preview = analyzeReporterBackup(await new File(asset.uri).text());
      const previewText = [
        `${reporterText(locale, "classes")}: ${preview.classCount}`,
        `${reporterText(locale, "students")}: ${preview.studentCount}`,
        `${reporterText(locale, "reports")}: ${preview.reportCount}`,
        `${reporterText(locale, "importCounts").replace("{imported}", "0").replace("{skipped}", "0").replace("{invalid}", String(preview.invalidCount))}`,
        reporterText(locale, "importNotice"),
      ].join("\n");
      Alert.alert(reporterText(locale, "importBackup"), previewText, [
        { text: reporterText(locale, "cancel"), style: "cancel" },
        {
          text: reporterText(locale, "importConfirm"),
          onPress: () => void runImport(preview),
        },
      ]);
    } catch (error) {
      Alert.alert(
        reporterText(locale, "importBackup"),
        error instanceof Error ? error.message : reporterText(locale, "importInvalid"),
      );
    }
  };

  const runImport = async (preview: ReturnType<typeof analyzeReporterBackup>) => {
    setImporting(true);
    try {
      const summary = await importReporterBackup(accessToken, preview);
      await onRefresh();
      Alert.alert(
        reporterText(locale, "importBackup"),
        formatReporterText(locale, "importCounts", summary),
      );
    } catch (error) {
      Alert.alert(
        reporterText(locale, "importBackup"),
        error instanceof Error ? error.message : reporterText(locale, "loadFailed"),
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headingRow}>
        <Text style={styles.title}>{reporterText(locale, "classes")}</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.push("/class-form")}>
          <Text style={styles.primaryText}>+ {reporterText(locale, "addClass")}</Text>
        </Pressable>
      </View>
      {classes.length ? (
        classes.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            style={styles.classCard}
            onPress={() => router.push({ pathname: "/class/[id]", params: { id: item.id } })}
          >
            <View style={styles.classCopy}>
              <Text style={styles.className}>{item.name}</Text>
              {item.description ? (
                <Text style={styles.description}>{item.description}</Text>
              ) : null}
            </View>
            <Text style={styles.open}>{reporterText(locale, "openClass")} ›</Text>
          </Pressable>
        ))
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.bodyText}>{reporterText(locale, "noClasses")}</Text>
        </View>
      )}

      <View style={styles.importCard}>
        <Text style={styles.sectionTitle}>{reporterText(locale, "importBackup")}</Text>
        <Text style={styles.bodyText}>{reporterText(locale, "importNotice")}</Text>
        <Pressable
          disabled={importing}
          style={[styles.secondaryButton, importing && styles.disabled]}
          onPress={() => void selectBackup()}
        >
          {importing ? (
            <ActivityIndicator color={theme.color.teal} />
          ) : (
            <Text style={styles.secondaryText}>{reporterText(locale, "importBackup")}</Text>
          )}
        </Pressable>
      </View>
    </ScrollView>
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
  classCard: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
  },
  classCopy: {
    flex: 1,
  },
  className: {
    color: theme.color.navy,
    fontSize: 16,
    fontWeight: "700",
  },
  description: {
    color: theme.color.muted,
    fontSize: 12,
    marginTop: 4,
  },
  open: {
    color: theme.color.tealDark,
    fontSize: 12,
    fontWeight: "700",
  },
  importCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.color.navy,
    fontSize: 16,
    fontWeight: "700",
  },
  bodyText: {
    color: theme.color.body,
    fontSize: 13,
    lineHeight: 20,
  },
  secondaryButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  secondaryText: {
    color: theme.color.navy,
    fontSize: 13,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.6,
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
});
