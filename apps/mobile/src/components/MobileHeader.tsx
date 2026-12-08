import { useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";

import { BellIcon, CheckCircleIcon } from "./AppIcons";
import {
  fetchTeacherDashboard,
  type TeacherDashboardSession,
} from "../lib/api";
import { formatTimeOnly, getLocalDayRange } from "../lib/date";
import { useAuth, useLocalization } from "../providers";
import { theme } from "../theme";

function getInitials(name?: string | null): string {
  if (!name) return "T";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function MobileHeader({
  sectionLabel,
  hasPendingDot = true,
}: {
  sectionLabel: string;
  hasPendingDot?: boolean;
}) {
  const { accessToken, user } = useAuth();
  const { locale, t, directionStyle, textStyle } = useLocalization();
  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingSessions, setPendingSessions] = useState<TeacherDashboardSession[]>([]);
  const [loadingNotif, setLoadingNotif] = useState(false);

  const openNotifications = async () => {
    setNotifOpen(true);
    if (!accessToken) return;
    setLoadingNotif(true);
    try {
      const range = getLocalDayRange();
      const dash = await fetchTeacherDashboard(accessToken, range);
      setPendingSessions(
        dash.todaySessions.filter((s) => s.status !== "CANCELLED" && s.attendance.unmarked > 0),
      );
    } catch {
      setPendingSessions([]);
    } finally {
      setLoadingNotif(false);
    }
  };

  return (
    <>
      <View style={[styles.header, directionStyle]}>
        <View style={[styles.brandCluster, directionStyle]}>
          <View style={styles.logoWrap}>
            <Image
              source={require("../../assets/brand-symbol.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <View style={styles.titleCluster}>
            <Text style={[styles.brandName, textStyle]}>{t("appName")}</Text>
            <Text style={[styles.sectionName, textStyle]}>{sectionLabel}</Text>
          </View>
        </View>

        <View style={[styles.actionsCluster, directionStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("notifications")}
            onPress={() => void openNotifications()}
            style={({ pressed }) => [styles.bellButton, pressed && styles.pressed]}
          >
            <BellIcon size={20} color={theme.color.onSurfaceVariant} />
            {hasPendingDot ? <View style={styles.notifDot} /> : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("profile")}
            onPress={() => router.push("/profile")}
            style={({ pressed }) => [styles.avatarButton, pressed && styles.pressed]}
          >
            <Text style={styles.avatarInitials}>{getInitials(user?.name)}</Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={notifOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setNotifOpen(false)}>
          <Pressable style={[styles.modalSheet, directionStyle]} onPress={() => {}}>
            <View style={[styles.modalHeader, directionStyle]}>
              <Text style={[styles.modalTitle, textStyle]}>{t("pendingRollCalls")}</Text>
              <Pressable onPress={() => setNotifOpen(false)}>
                <Text style={styles.modalClose}>{t("close")}</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalBody}>
              {loadingNotif ? (
                <Text style={[styles.modalEmpty, textStyle]}>{t("loading")}</Text>
              ) : pendingSessions.length === 0 ? (
                <View style={styles.emptyNotifWrap}>
                  <CheckCircleIcon size={26} color={theme.color.secondary} />
                  <Text style={[styles.modalEmpty, textStyle]}>{t("noNotifications")}</Text>
                </View>
              ) : (
                pendingSessions.map((session) => (
                  <Pressable
                    key={session.id}
                    style={[styles.notifCard, directionStyle]}
                    onPress={() => {
                      setNotifOpen(false);
                      router.push({
                        pathname: "/class/[id]/session/[sessionId]",
                        params: { id: session.classId, sessionId: session.id },
                      });
                    }}
                  >
                    <View style={styles.notifCopy}>
                      <Text style={[styles.notifTitle, textStyle]}>{session.className}</Text>
                      <Text style={[styles.notifMeta, textStyle]}>
                        {formatTimeOnly(session.startsAt, locale)}
                        {session.topic ? ` • ${session.topic}` : ""}
                      </Text>
                    </View>
                    <View style={styles.unmarkedPill}>
                      <Text style={styles.unmarkedText}>
                        {t("unmarkedCount", { count: session.attendance.unmarked })}
                      </Text>
                    </View>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: theme.color.surfaceContainerLowest,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#E8EEF8",
  },
  brandCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  logoWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.color.surfaceContainerLow,
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
  },
  logo: {
    width: 24,
    height: 24,
  },
  titleCluster: {
    flex: 1,
  },
  brandName: {
    color: theme.color.onSurface,
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 20,
    letterSpacing: -0.3,
  },
  sectionName: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "500",
    marginTop: 1,
  },
  actionsCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bellButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  notifDot: {
    position: "absolute",
    top: 8,
    end: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.color.secondary,
  },
  avatarButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.color.secondaryContainer,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    color: theme.color.onSecondaryContainer,
    fontSize: 13,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.72,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(11, 28, 48, 0.25)",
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
    fontSize: 17,
    fontWeight: "700",
  },
  modalClose: {
    color: theme.color.secondary,
    fontSize: 14,
    fontWeight: "600",
  },
  modalBody: {
    maxHeight: 340,
  },
  emptyNotifWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    gap: 8,
  },
  modalEmpty: {
    color: theme.color.onSurfaceVariant,
    fontSize: 14,
    textAlign: "center",
  },
  notifCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: theme.color.surface,
    marginBottom: 10,
  },
  notifCopy: {
    flex: 1,
  },
  notifTitle: {
    color: theme.color.onSurface,
    fontSize: 14,
    fontWeight: "600",
  },
  notifMeta: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    marginTop: 2,
  },
  unmarkedPill: {
    backgroundColor: theme.color.secondaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  unmarkedText: {
    color: theme.color.onSecondaryContainer,
    fontSize: 11,
    fontWeight: "600",
  },
});
