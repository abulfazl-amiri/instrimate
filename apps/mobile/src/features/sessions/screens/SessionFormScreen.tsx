import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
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
import { router, useLocalSearchParams } from "expo-router";

import {
  createClassSession,
  type ClassSessionStatus,
} from "../api";
import { useAuth, useLocalization } from "../../../providers";
import { theme } from "../../../theme";

type PickerTarget = "startDate" | "startTime" | "endDate" | "endTime";

function roundedNow(): Date {
  const date = new Date();
  date.setSeconds(0, 0);
  return date;
}

function formatPickerValue(
  value: Date,
  mode: "date" | "time",
  locale: "en" | "fa",
): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    ...(mode === "date"
      ? { calendar: locale === "fa" ? "persian" : "gregory", dateStyle: "medium" as const }
      : { hour: "numeric" as const, minute: "2-digit" as const }),
  }).format(value);
}

function mergePickerValue(
  current: Date,
  selected: Date,
  mode: "date" | "time",
): Date {
  const next = new Date(current);
  if (mode === "date") {
    next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
  } else {
    next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
  }
  return next;
}

export default function SessionFormScreen() {
  const { accessToken } = useAuth();
  const { locale, isRTL, t, directionStyle, textStyle, writingDirectionStyle } =
    useLocalization();
  const params = useLocalSearchParams<{ id: string }>();
  const classId = typeof params.id === "string" ? params.id : "";
  const [startsAt, setStartsAt] = useState(roundedNow);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [topic, setTopic] = useState("");
  const [status, setStatus] = useState<ClassSessionStatus>("SCHEDULED");
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pickerValue =
    pickerTarget === "endDate" || pickerTarget === "endTime"
      ? endsAt ?? new Date(startsAt.getTime() + 60 * 60 * 1000)
      : startsAt;
  const pickerMode =
    pickerTarget === "startDate" || pickerTarget === "endDate" ? "date" : "time";

  const updateDate = (target: PickerTarget, selected: Date) => {
    if (target === "startDate" || target === "startTime") {
      setStartsAt((current) => mergePickerValue(current, selected, pickerMode));
      return;
    }
    setEndsAt((current) =>
      mergePickerValue(
        current ?? new Date(startsAt.getTime() + 60 * 60 * 1000),
        selected,
        pickerMode,
      ),
    );
  };

  const openPicker = (target: PickerTarget) => {
    setError("");
    setPickerTarget(target);
    if (Platform.OS !== "android") return;

    const mode = target === "startDate" || target === "endDate" ? "date" : "time";
    const value =
      target === "endDate" || target === "endTime"
        ? endsAt ?? new Date(startsAt.getTime() + 60 * 60 * 1000)
        : startsAt;
    DateTimePickerAndroid.open({
      value,
      mode,
      is24Hour: true,
      onValueChange: (_event: DateTimePickerChangeEvent, selectedDate: Date) => {
        updateDate(target, selectedDate);
      },
      onDismiss: () => setPickerTarget(null),
    });
  };

  const submit = async () => {
    setError("");
    if (!classId) {
      setError(t("sessionLoadError"));
      return;
    }
    if (topic.trim().length > 200) {
      setError(t("topicTooLong"));
      return;
    }
    if (endsAt && endsAt <= startsAt) {
      setError(t("endsAtInvalid"));
      return;
    }
    if (!accessToken) return;

    setBusy(true);
    try {
      const session = await createClassSession(accessToken, {
        classId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt?.toISOString() ?? null,
        topic: topic.trim() || null,
        status,
      });
      router.replace({
        pathname: "/class/[id]/session/[sessionId]",
        params: { id: classId, sessionId: session.id },
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("saveError"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={directionStyle}
      contentContainerStyle={[styles.container, directionStyle]}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={[styles.back, textStyle]}>{isRTL ? "→" : "←"} {t("back")}</Text>
      </Pressable>
      <Text style={[styles.title, textStyle]}>{t("createSession")}</Text>

      <View style={[styles.pickerRow, directionStyle]}>
        <View style={styles.pickerField}>
          <Text style={[styles.label, textStyle]}>{t("startDate")}</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.pickerButton}
            onPress={() => openPicker("startDate")}
          >
            <Text style={[styles.pickerValue, textStyle]}>
              {formatPickerValue(startsAt, "date", locale)}
            </Text>
          </Pressable>
        </View>
        <View style={styles.pickerField}>
          <Text style={[styles.label, textStyle]}>{t("startTime")}</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.pickerButton}
            onPress={() => openPicker("startTime")}
          >
            <Text style={[styles.pickerValue, textStyle]}>
              {formatPickerValue(startsAt, "time", locale)}
            </Text>
          </Pressable>
        </View>
      </View>

      <Text style={[styles.label, textStyle]}>{t("endDateTime")}</Text>
      {endsAt ? (
        <View style={[styles.pickerRow, directionStyle]}>
          <View style={styles.pickerField}>
            <Text style={[styles.label, textStyle]}>{t("endDate")}</Text>
            <Pressable
              accessibilityRole="button"
              style={styles.pickerButton}
              onPress={() => openPicker("endDate")}
            >
              <Text style={[styles.pickerValue, textStyle]}>
                {formatPickerValue(endsAt, "date", locale)}
              </Text>
            </Pressable>
          </View>
          <View style={styles.pickerField}>
            <Text style={[styles.label, textStyle]}>{t("endTime")}</Text>
            <Pressable
              accessibilityRole="button"
              style={styles.pickerButton}
              onPress={() => openPicker("endTime")}
            >
              <Text style={[styles.pickerValue, textStyle]}>
                {formatPickerValue(endsAt, "time", locale)}
              </Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setEndsAt(null)}
          >
            <Text style={styles.link}>{t("removeEndTime")}</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          style={styles.secondaryButton}
          onPress={() =>
            setEndsAt(new Date(startsAt.getTime() + 60 * 60 * 1000))
          }
        >
          <Text style={[styles.secondaryButtonText, textStyle]}>
            + {t("addEndTime")}
          </Text>
        </Pressable>
      )}

      <Text style={[styles.label, textStyle]}>{t("topic")}</Text>
      <TextInput
        value={topic}
        onChangeText={setTopic}
        placeholder={t("topic")}
        maxLength={200}
        style={[styles.input, writingDirectionStyle]}
      />

      <Text style={[styles.label, textStyle]}>{t("sessionStatus")}</Text>
      <View style={[styles.statusRow, directionStyle]}>
        {(["SCHEDULED", "HELD", "CANCELLED"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: status === item }}
            style={[styles.statusOption, status === item && styles.statusActive]}
            onPress={() => setStatus(item)}
          >
            <Text
              style={[
                styles.statusText,
                status === item && styles.statusTextActive,
              ]}
            >
              {t(item === "SCHEDULED" ? "scheduled" : item === "HELD" ? "held" : "cancelled")}
            </Text>
          </Pressable>
        ))}
      </View>

      {pickerTarget && Platform.OS === "ios" ? (
        <View style={styles.iosPicker}>
          <DateTimePicker
            value={pickerValue}
            mode={pickerMode}
            display="spinner"
            is24Hour
            locale={locale === "fa" ? "fa-IR" : "en-US"}
            onValueChange={(_event, selectedDate) => {
              if (selectedDate) updateDate(pickerTarget, selectedDate);
            }}
          />
          <Pressable
            style={styles.saveButton}
            onPress={() => setPickerTarget(null)}
          >
            <Text style={styles.saveButtonText}>{t("save")}</Text>
          </Pressable>
        </View>
      ) : null}

      {error ? <Text style={[styles.error, textStyle]}>{error}</Text> : null}

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        style={[styles.saveButton, busy && styles.buttonDisabled]}
        onPress={() => void submit()}
      >
        {busy ? (
          <ActivityIndicator color={theme.color.white} />
        ) : (
          <Text style={styles.saveButtonText}>{t("saveSession")}</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 36,
    backgroundColor: theme.color.surface,
  },
  back: {
    color: theme.color.secondary,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 18,
  },
  title: {
    color: theme.color.onSurface,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
    marginBottom: 20,
  },
  label: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  pickerField: {
    flex: 1,
  },
  pickerButton: {
    minHeight: 48,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 12,
    backgroundColor: theme.color.surfaceContainerLowest,
    paddingHorizontal: 14,
  },
  pickerValue: {
    color: theme.color.onSurface,
    fontSize: 14,
  },
  secondaryButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 12,
    backgroundColor: theme.color.surfaceContainerLowest,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  secondaryButtonText: {
    color: theme.color.secondary,
    fontSize: 14,
    fontWeight: "600",
  },
  link: {
    color: theme.color.error,
    fontSize: 12,
    fontWeight: "600",
    padding: 8,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 12,
    backgroundColor: theme.color.surfaceContainerLowest,
    paddingHorizontal: 14,
    marginBottom: 16,
    color: theme.color.onSurface,
  },
  statusRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  statusOption: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 999,
    backgroundColor: theme.color.surfaceContainerLowest,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
  },
  statusActive: {
    borderColor: theme.color.secondary,
    backgroundColor: theme.color.secondaryContainer,
  },
  statusText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "600",
  },
  statusTextActive: {
    color: theme.color.onSecondaryContainer,
  },
  iosPicker: {
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 14,
    backgroundColor: theme.color.surfaceContainerLowest,
    marginBottom: 16,
    overflow: "hidden",
  },
  saveButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: theme.color.primary,
    paddingHorizontal: 16,
    marginTop: 16,
  },
  saveButtonText: {
    color: theme.color.onPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  error: {
    color: theme.color.error,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
});
