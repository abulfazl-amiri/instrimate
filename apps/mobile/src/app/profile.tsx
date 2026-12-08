import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { useAuth, useLocalization } from "../providers";
import { theme } from "../theme";

function getInitials(name?: string | null): string {
  if (!name) return "T";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { locale, setLocale, t, directionStyle, textStyle } = useLocalization();

  const handleSignOut = async () => {
    await signOut();
    router.replace("/");
  };

  return (
    <ScrollView
      style={[styles.scroll, directionStyle]}
      contentContainerStyle={[styles.container, directionStyle]}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={[styles.back, textStyle]}>← {t("back")}</Text>
      </Pressable>

      <Text style={[styles.title, textStyle]}>{t("accountSettings")}</Text>

      <View style={styles.card}>
        <View style={[styles.profileRow, directionStyle]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={[styles.userName, textStyle]}>
              {user?.name || t("loadingAccount")}
            </Text>
            {user?.email ? (
              <Text style={[styles.userEmail, textStyle]}>{user.email}</Text>
            ) : null}
            <View style={styles.roleBadge}>
              <Text style={styles.roleText}>
                {user?.role === "ADMIN" ? t("adminRole") : t("teacherRole")}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={[styles.sectionTitle, textStyle]}>{t("language")}</Text>
        <View style={[styles.langRow, directionStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: locale === "en" }}
            onPress={() => void setLocale("en")}
            style={[styles.langPill, locale === "en" && styles.langPillActive]}
          >
            <Text style={[styles.langText, locale === "en" && styles.langTextActive]}>
              {t("english")}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: locale === "fa" }}
            onPress={() => void setLocale("fa")}
            style={[styles.langPill, locale === "fa" && styles.langPillActive]}
          >
            <Text style={[styles.langText, locale === "fa" && styles.langTextActive]}>
              {t("dari")}
            </Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => void handleSignOut()}
        style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}
      >
        <Text style={styles.signOutText}>{t("signOutAccount")}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: theme.color.surface,
  },
  container: {
    flexGrow: 1,
    padding: 20,
    gap: 16,
  },
  back: {
    color: theme.color.secondary,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  title: {
    color: theme.color.onSurface,
    fontSize: 24,
    fontWeight: "700",
  },
  card: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 18,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.color.secondaryContainer,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: theme.color.onSecondaryContainer,
    fontSize: 18,
    fontWeight: "700",
  },
  profileCopy: {
    flex: 1,
    gap: 4,
  },
  userName: {
    color: theme.color.onSurface,
    fontSize: 17,
    fontWeight: "700",
  },
  userEmail: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
  },
  roleBadge: {
    alignSelf: "flex-start",
    backgroundColor: theme.color.surfaceContainerLow,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 2,
  },
  roleText: {
    color: theme.color.secondary,
    fontSize: 11,
    fontWeight: "600",
  },
  sectionTitle: {
    color: theme.color.onSurface,
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 12,
  },
  langRow: {
    flexDirection: "row",
    gap: 10,
  },
  langPill: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    backgroundColor: theme.color.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  langPillActive: {
    backgroundColor: theme.color.secondaryContainer,
    borderColor: theme.color.secondary,
  },
  langText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    fontWeight: "600",
  },
  langTextActive: {
    color: theme.color.onSecondaryContainer,
  },
  signOutBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.color.errorContainer,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  signOutText: {
    color: theme.color.onErrorContainer,
    fontSize: 15,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
  },
});
