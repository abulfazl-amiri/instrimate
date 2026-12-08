import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";

import {
  graphql,
  resendVerification,
  signIn,
  signUp,
  verifyEmail,
  type ApiError,
} from "../lib/api";
import { fetchClasses, type ClassRecord } from "../features/classes/api";
import { reporterText } from "../features/reporter/strings";
import { fetchStudents, type StudentRecord } from "../features/students/api";
import { useAuth, useLocalization } from "../providers";
import { theme } from "../theme";

type Screen = "signin" | "signup" | "verify";

type Me = {
  me: {
    name: string;
    email: string;
  };
};

function LanguageSelector() {
  const { locale, setLocale, t, directionStyle } = useLocalization();

  return (
    <View style={[styles.languageRow, directionStyle]}>
      <Text style={styles.languageLabel}>{t("language")}</Text>
      <View style={[styles.languageButtons, directionStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: locale === "fa" }}
          style={[
            styles.languageButton,
            locale === "fa" && styles.languageButtonActive,
          ]}
          onPress={() => void setLocale("fa")}
        >
          <Text
            style={[
              styles.languageButtonText,
              locale === "fa" && styles.languageButtonTextActive,
            ]}
          >
            {t("dari")}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: locale === "en" }}
          style={[
            styles.languageButton,
            locale === "en" && styles.languageButtonActive,
          ]}
          onPress={() => void setLocale("en")}
        >
          <Text
            style={[
              styles.languageButtonText,
              locale === "en" && styles.languageButtonTextActive,
            ]}
          >
            {t("english")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function IndexScreen() {
  const { accessToken, isLoading, setSession, signOut } = useAuth();
  const {
    locale,
    t,
    directionStyle,
    textStyle,
    writingDirectionStyle,
  } = useLocalization();
  const [screen, setScreen] = useState<Screen>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState<Me["me"] | null>(null);
  const [rosterTab, setRosterTab] = useState<"classes" | "students">("classes");
  const [classStatus, setClassStatus] = useState<"ALL" | "ACTIVE" | "ARCHIVED">("ALL");
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [rosterLoading, setRosterLoading] = useState(true);
  const [rosterRefreshing, setRosterRefreshing] = useState(false);
  const [rosterError, setRosterError] = useState("");

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    void graphql<Me>("query { me { name email } }", accessToken)
      .then((result) => setProfile(result.me))
      .catch((requestError: ApiError) => setError(requestError.message));
  }, [accessToken]);

  const loadRoster = async (refresh = false) => {
    if (!accessToken) return;
    if (refresh) setRosterRefreshing(true);
    else setRosterLoading(true);
    setRosterError("");
    try {
      if (rosterTab === "classes") {
        const result = await fetchClasses(accessToken, {
          page: 1,
          limit: 100,
          ...(classStatus === "ALL" ? {} : { status: classStatus }),
        });
        setClasses(result.items);
      } else {
        const result = await fetchStudents(accessToken, {
          page: 1,
          limit: 100,
          ...(studentSearch.trim() ? { search: studentSearch.trim() } : {}),
        });
        setStudents(result.items);
      }
    } catch (requestError) {
      setRosterError(
        requestError instanceof Error ? requestError.message : t("loadError"),
      );
    } finally {
      setRosterLoading(false);
      setRosterRefreshing(false);
    }
  };

  useEffect(() => {
    if (!accessToken) return;
    if (rosterTab === "classes") {
      void fetchClasses(accessToken, {
        page: 1,
        limit: 100,
        ...(classStatus === "ALL" ? {} : { status: classStatus }),
      })
        .then((result) => setClasses(result.items))
        .catch((requestError) =>
          setRosterError(
            requestError instanceof Error ? requestError.message : t("loadError"),
          ),
        )
        .finally(() => setRosterLoading(false));
    } else {
      void fetchStudents(accessToken, {
        page: 1,
        limit: 100,
      })
        .then((result) => setStudents(result.items))
        .catch((requestError) =>
          setRosterError(
            requestError instanceof Error ? requestError.message : t("loadError"),
          ),
        )
        .finally(() => setRosterLoading(false));
    }
  }, [accessToken, rosterTab, classStatus, t]);

  if (isLoading) {
    return (
      <View style={[styles.centered, directionStyle]}>
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (accessToken) {
    return (
      <View style={[styles.rosterPage, directionStyle]}>
        <View style={styles.rosterHeader}>
          <View>
            <Text style={styles.rosterEyebrow}>{t("roster")}</Text>
            <Text style={styles.rosterTitle}>
              {profile ? t("welcome", { name: profile.name }) : t("loadingAccount")}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              style={styles.performanceButton}
              onPress={() => router.push("/performance")}
            >
              <Text style={styles.performanceButtonText}>
                {reporterText(locale, "performance")}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={styles.signOutButton}
              onPress={() => void signOut()}
            >
              <Text style={styles.signOutText}>{t("signOutAccount")}</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.segmentedControl, directionStyle]}>
          {(["classes", "students"] as const).map((tab) => (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: rosterTab === tab }}
              style={[
                styles.segment,
                rosterTab === tab && styles.segmentActive,
              ]}
              onPress={() => setRosterTab(tab)}
            >
              <Text
                style={[
                  styles.segmentText,
                  rosterTab === tab && styles.segmentTextActive,
                ]}
              >
                {t(tab)}
              </Text>
            </Pressable>
          ))}
        </View>

        {rosterTab === "classes" ? (
          <View style={styles.toolbar}>
            <View style={[styles.filterRow, directionStyle]}>
              {(["ALL", "ACTIVE", "ARCHIVED"] as const).map((status) => (
                <Pressable
                  key={status}
                  style={[
                    styles.filterChip,
                    classStatus === status && styles.filterChipActive,
                  ]}
                  onPress={() => setClassStatus(status)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      classStatus === status && styles.filterChipTextActive,
                    ]}
                  >
                    {status === "ALL" ? t("all") : t(status.toLowerCase() as "active" | "archived")}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={styles.addButton}
              onPress={() => router.push("/class-form")}
            >
              <Text style={styles.addButtonText}>+ {t("addClass")}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.searchRow}>
            <TextInput
              value={studentSearch}
              onChangeText={setStudentSearch}
              onSubmitEditing={() => void loadRoster()}
              placeholder={t("searchStudents")}
              returnKeyType="search"
              style={[styles.searchInput, writingDirectionStyle]}
            />
            <Pressable
              style={styles.addButtonCompact}
              onPress={() => router.push("/student-form")}
            >
              <Text style={styles.addButtonText}>+ {t("addStudent")}</Text>
            </Pressable>
          </View>
        )}

        {rosterError ? (
          <View style={styles.errorPanel}>
            <Text style={[styles.error, textStyle]}>{rosterError}</Text>
            <Pressable onPress={() => void loadRoster()}>
              <Text style={[styles.link, textStyle]}>{t("retry")}</Text>
            </Pressable>
          </View>
        ) : rosterLoading ? (
          <View style={styles.rosterLoading}>
            <ActivityIndicator color={theme.color.teal} />
            <Text style={[styles.caption, textStyle]}>{t("loading")}</Text>
          </View>
        ) : rosterTab === "classes" ? (
          <FlatList
            data={classes}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl
                refreshing={rosterRefreshing}
                onRefresh={() => void loadRoster(true)}
                tintColor={theme.color.teal}
              />
            }
            contentContainerStyle={
              classes.length === 0 ? styles.emptyList : styles.list
            }
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyTitle}>{t("classListEmpty")}</Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [
                  styles.recordCard,
                  pressed && styles.recordCardPressed,
                ]}
                onPress={() => router.push(`/class/${item.id}`)}
              >
                <View style={styles.recordTitleRow}>
                  <Text style={[styles.recordTitle, textStyle]}>{item.name}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      item.status === "ACTIVE"
                        ? styles.statusActive
                        : styles.statusArchived,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        item.status === "ARCHIVED" && styles.statusArchivedText,
                      ]}
                    >
                      {t(item.status === "ACTIVE" ? "active" : "archived")}
                    </Text>
                  </View>
                </View>
                {item.description ? (
                  <Text style={[styles.recordDescription, textStyle]} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}
              </Pressable>
            )}
          />
        ) : (
          <FlatList
            data={students}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl
                refreshing={rosterRefreshing}
                onRefresh={() => void loadRoster(true)}
                tintColor={theme.color.teal}
              />
            }
            contentContainerStyle={
              students.length === 0 ? styles.emptyList : styles.list
            }
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyTitle}>{t("studentListEmpty")}</Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [
                  styles.recordCard,
                  pressed && styles.recordCardPressed,
                ]}
                onPress={() => router.push(`/student/${item.id}`)}
              >
                <Text style={[styles.recordTitle, textStyle]}>{item.name}</Text>
                {item.phone ? (
                  <Text style={[styles.recordDescription, textStyle]}>{item.phone}</Text>
                ) : null}
                {item.guardianName ? (
                  <Text style={[styles.recordMeta, textStyle]}>
                    {item.guardianName}
                  </Text>
                ) : null}
              </Pressable>
            )}
          />
        )}
      </View>
    );
  }

  const submit = async () => {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (screen === "signup") {
        await signUp(name.trim(), email.trim().toLowerCase(), password);
        setScreen("verify");
        setMessage(t("checkInbox"));
      } else if (screen === "verify") {
        await setSession(await verifyEmail(email.trim().toLowerCase(), code));
      } else {
        await setSession(await signIn(email.trim().toLowerCase(), password));
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("authenticationFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const result = await resendVerification(email.trim().toLowerCase());
      setMessage(
        result.retryAfterSeconds > 0
          ? t("resendAvailable", { seconds: result.retryAfterSeconds })
          : t("verificationResent"),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("couldNotResend"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={directionStyle}
      contentContainerStyle={[styles.container, directionStyle]}
      keyboardShouldPersistTaps="handled"
    >
      <LanguageSelector />
      <Text style={styles.title}>{t("appName")}</Text>
      <Text style={[styles.heading, textStyle]}>
        {screen === "signup"
          ? t("createAccount")
          : screen === "verify"
            ? t("verifyEmailHeading")
            : t("welcomeBack")}
      </Text>

      {screen === "signup" ? (
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t("name")}
          autoCapitalize="words"
          style={[styles.input, writingDirectionStyle]}
        />
      ) : null}

      {screen === "verify" ? (
        <Text style={[styles.caption, textStyle]}>{t("codeSentTo", { email })}</Text>
      ) : (
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder={t("email")}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          style={[styles.input, writingDirectionStyle]}
        />
      )}

      {screen === "verify" ? (
        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder={t("verificationCode")}
          keyboardType="number-pad"
          maxLength={6}
          style={[styles.input, writingDirectionStyle]}
        />
      ) : (
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder={t("password")}
          secureTextEntry
          autoComplete="password"
          style={[styles.input, writingDirectionStyle]}
        />
      )}

      {error ? <Text style={[styles.error, textStyle]}>{error}</Text> : null}
      {message ? <Text style={[styles.message, textStyle]}>{message}</Text> : null}

      <Pressable
        disabled={busy}
        style={({ pressed }) => [
          styles.button,
          (pressed || busy) && styles.buttonPressed,
        ]}
        onPress={() => void submit()}
      >
        {busy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>
            {screen === "signup"
              ? t("createAccountButton")
              : screen === "verify"
                ? t("verifyEmailButton")
                : t("signIn")}
          </Text>
        )}
      </Pressable>

      {screen === "verify" ? (
        <Pressable disabled={busy} onPress={() => void resend()}>
          <Text style={[styles.link, textStyle]}>{t("resendCode")}</Text>
        </Pressable>
      ) : (
        <Pressable
          onPress={() => {
            setScreen(screen === "signin" ? "signup" : "signin");
            setError("");
            setMessage("");
          }}
        >
          <Text style={[styles.link, textStyle]}>
            {screen === "signin"
              ? t("createAccountLink")
              : t("alreadyHaveAccount")}
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  languageRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  languageLabel: {
    color: "#64748B",
    fontSize: 14,
  },
  languageButtons: {
    flexDirection: "row",
  },
  languageButton: {
    minWidth: 72,
    height: 36,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  languageButtonActive: {
    borderColor: "#0D9488",
    backgroundColor: "#CCFBF1",
  },
  languageButtonText: {
    color: "#475569",
    fontSize: 14,
    fontWeight: "600",
  },
  languageButtonTextActive: {
    color: "#0F766E",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#F8FAFC",
  },
  signedIn: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#F8FAFC",
  },
  title: {
    color: "#0F172A",
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 24,
  },
  heading: {
    color: "#0F172A",
    fontSize: 22,
    fontWeight: "600",
    marginBottom: 20,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    marginBottom: 12,
    color: "#0F172A",
  },
  button: {
    height: 48,
    borderRadius: 8,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  buttonPressed: {
    opacity: 0.75,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    width: 180,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  secondaryButtonText: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "600",
  },
  link: {
    color: "#0D9488",
    textAlign: "center",
    marginTop: 20,
    fontWeight: "600",
  },
  message: {
    color: "#475569",
    textAlign: "center",
    marginVertical: 8,
  },
  caption: {
    color: "#64748B",
    textAlign: "center",
    marginBottom: 12,
  },
  error: {
    color: "#F43F5E",
    textAlign: "center",
    marginVertical: 8,
  },
  rosterPage: {
    flex: 1,
    backgroundColor: theme.color.canvas,
  },
  rosterHeader: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rosterEyebrow: {
    color: theme.color.teal,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  rosterTitle: {
    color: theme.color.navy,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700",
    marginTop: 2,
  },
  headerActions: {
    flexDirection: "row",
    gap: theme.spacing.xs,
  },
  performanceButton: {
    height: 40,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  performanceButtonText: {
    color: theme.color.white,
    fontSize: 13,
    fontWeight: "600",
  },
  signOutButton: {
    height: 40,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  signOutText: {
    color: theme.color.body,
    fontSize: 13,
    fontWeight: "600",
  },
  segmentedControl: {
    marginHorizontal: theme.spacing.lg,
    height: 44,
    padding: 4,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.border,
    flexDirection: "row",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.md,
  },
  segmentActive: {
    backgroundColor: theme.color.white,
  },
  segmentText: {
    color: theme.color.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  segmentTextActive: {
    color: theme.color.navy,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  filterRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  filterChip: {
    height: 36,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: 999,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  filterChipActive: {
    borderColor: theme.color.teal,
    backgroundColor: "#CCFBF1",
  },
  filterChipText: {
    color: theme.color.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  filterChipTextActive: {
    color: theme.color.tealDark,
  },
  addButton: {
    height: 40,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  addButtonCompact: {
    height: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  addButtonText: {
    color: theme.color.white,
    fontSize: 13,
    fontWeight: "700",
  },
  searchRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  searchInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    paddingHorizontal: 14,
    color: theme.color.navy,
  },
  list: {
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  emptyList: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.lg,
  },
  recordCard: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.white,
    padding: theme.spacing.lg,
  },
  recordCardPressed: {
    backgroundColor: "#F8FAFC",
  },
  recordTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  recordTitle: {
    flex: 1,
    color: theme.color.navy,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
  },
  recordDescription: {
    color: theme.color.body,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 6,
  },
  recordMeta: {
    color: theme.color.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  statusBadge: {
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  statusActive: {
    borderColor: "#A7F3D0",
    backgroundColor: theme.color.emeraldSurface,
  },
  statusArchived: {
    borderColor: theme.color.amberBorder,
    backgroundColor: theme.color.amberSurface,
  },
  statusBadgeText: {
    color: theme.color.emeraldText,
    fontSize: 12,
    fontWeight: "700",
  },
  statusArchivedText: {
    color: theme.color.amberText,
  },
  rosterLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    flex: 1,
    minHeight: 260,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    color: theme.color.muted,
    fontSize: 15,
  },
  errorPanel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
