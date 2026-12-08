import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { fetchClasses, type ClassRecord } from "../features/classes/api";
import PerformanceView from "../features/reporter/screens/PerformanceView";
import { reporterText } from "../features/reporter/strings";
import { useAuth, useLocalization } from "../providers";
import { theme } from "../theme";

export default function PerformanceRoute() {
  const { accessToken, isLoading } = useAuth();
  const { locale, directionStyle, textStyle } = useLocalization();
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    const load = async () => {
      try {
        const allClasses: ClassRecord[] = [];
        let page = 1;
        let totalCount = 0;
        do {
          const result = await fetchClasses(accessToken, { page, limit: 100 });
          allClasses.push(...result.items);
          totalCount = result.totalCount;
          page += 1;
        } while (allClasses.length < totalCount);
        if (active) {
          setClasses(allClasses);
          setError("");
        }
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
  }, [accessToken, locale, reloadVersion]);

  if (isLoading || (accessToken && loading)) {
    return (
      <View style={[styles.centered, directionStyle]}>
        <ActivityIndicator color={theme.color.teal} />
      </View>
    );
  }

  if (!accessToken) return null;

  return (
    <View style={styles.page}>
      <View style={[styles.header, directionStyle]}>
        <Pressable
          accessibilityRole="button"
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={[styles.headerTitle, textStyle]}>
          {reporterText(locale, "performance")}
        </Text>
      </View>
      {error ? (
        <View style={styles.errorPanel}>
          <Text style={[styles.errorText, textStyle]}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.retryButton}
            onPress={() => {
              setLoading(true);
              setReloadVersion((version) => version + 1);
            }}
          >
            <Text style={styles.retryText}>{reporterText(locale, "retry")}</Text>
          </Pressable>
        </View>
      ) : (
        <PerformanceView accessToken={accessToken} classes={classes} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: theme.color.canvas,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.color.canvas,
  },
  header: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border,
    backgroundColor: theme.color.white,
  },
  backButton: {
    minWidth: 40,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.canvas,
  },
  backText: {
    color: theme.color.navy,
    fontSize: 24,
  },
  headerTitle: {
    color: theme.color.navy,
    fontSize: 17,
    fontWeight: "700",
  },
  errorPanel: {
    margin: theme.spacing.md,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.color.border,
    backgroundColor: theme.color.white,
  },
  errorText: {
    color: theme.color.rose,
    fontSize: 14,
  },
  retryButton: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.navy,
  },
  retryText: {
    color: theme.color.white,
    fontWeight: "700",
  },
});
