import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import {
  createStudent,
  fetchStudent,
  updateStudent,
  type ApiError,
} from "../lib/api";
import { useAuth } from "../lib/auth-context";
import { useLocalization } from "../lib/localization";
import { theme } from "../lib/theme";

export default function StudentFormScreen() {
  const { accessToken } = useAuth();
  const { t, directionStyle, textStyle, writingDirectionStyle } = useLocalization();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : undefined;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [loading, setLoading] = useState(Boolean(id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!accessToken || !id) return;
    void fetchStudent(accessToken, id)
      .then((record) => {
        setName(record.name);
        setPhone(record.phone ?? "");
        setGuardianName(record.guardianName ?? "");
        setGuardianPhone(record.guardianPhone ?? "");
      })
      .catch((requestError: ApiError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [accessToken, id]);

  const submit = async () => {
    setError("");
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedGuardianName = guardianName.trim();
    const trimmedGuardianPhone = guardianPhone.trim();
    const phonePattern = /^\+?\d{7,15}$/;

    if (!trimmedName) {
      setError(t("requiredName"));
      return;
    }
    if (trimmedName.length > 100 || trimmedGuardianName.length > 100) {
      setError("Name cannot exceed 100 characters");
      return;
    }
    if (trimmedPhone && !phonePattern.test(trimmedPhone)) {
      setError(t("invalidPhone"));
      return;
    }
    if (trimmedGuardianPhone && !phonePattern.test(trimmedGuardianPhone)) {
      setError(t("invalidPhone"));
      return;
    }
    if (!accessToken) return;

    setBusy(true);
    try {
      const input = {
        name: trimmedName,
        phone: trimmedPhone || null,
        guardianName: trimmedGuardianName || null,
        guardianPhone: trimmedGuardianPhone || null,
      };
      if (id) {
        await updateStudent(accessToken, id, input);
        router.replace(`/student/${id}`);
      } else {
        const record = await createStudent(accessToken, input);
        router.replace(`/student/${record.id}`);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("saveError"),
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.centered, directionStyle]}>
        <ActivityIndicator color={theme.color.teal} />
      </View>
    );
  }

  return (
    <ScrollView
      style={directionStyle}
      contentContainerStyle={[styles.container, directionStyle]}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable onPress={() => router.back()}>
        <Text style={[styles.back, textStyle]}>← {t("back")}</Text>
      </Pressable>
      <Text style={[styles.title, textStyle]}>
        {id ? t("editStudent") : t("createStudent")}
      </Text>

      <Text style={[styles.label, textStyle]}>{t("studentName")}</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t("studentName")}
        maxLength={100}
        style={[styles.input, writingDirectionStyle]}
      />

      <Text style={[styles.label, textStyle]}>{t("phone")}</Text>
      <TextInput
        value={phone}
        onChangeText={setPhone}
        placeholder="+93701234567"
        keyboardType="phone-pad"
        style={[styles.input, writingDirectionStyle]}
      />

      <Text style={[styles.label, textStyle]}>{t("guardianName")}</Text>
      <TextInput
        value={guardianName}
        onChangeText={setGuardianName}
        placeholder={t("guardianName")}
        maxLength={100}
        style={[styles.input, writingDirectionStyle]}
      />

      <Text style={[styles.label, textStyle]}>{t("guardianPhone")}</Text>
      <TextInput
        value={guardianPhone}
        onChangeText={setGuardianPhone}
        placeholder="+93701234567"
        keyboardType="phone-pad"
        style={[styles.input, writingDirectionStyle]}
      />

      {error ? <Text style={[styles.error, textStyle]}>{error}</Text> : null}

      <Pressable
        disabled={busy}
        style={({ pressed }) => [
          styles.saveButton,
          (pressed || busy) && styles.buttonPressed,
        ]}
        onPress={() => void submit()}
      >
        {busy ? (
          <ActivityIndicator color={theme.color.white} />
        ) : (
          <Text style={styles.saveButtonText}>{t("save")}</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.color.canvas,
  },
  container: {
    flexGrow: 1,
    padding: theme.spacing.lg,
    backgroundColor: theme.color.canvas,
  },
  back: {
    color: theme.color.teal,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: theme.spacing.lg,
  },
  title: {
    color: theme.color.navy,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "700",
    marginBottom: theme.spacing.lg,
  },
  label: {
    color: theme.color.body,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.white,
    paddingHorizontal: 14,
    marginBottom: theme.spacing.md,
    color: theme.color.navy,
  },
  error: {
    color: theme.color.rose,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: theme.spacing.sm,
  },
  saveButton: {
    height: 48,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPressed: {
    opacity: 0.75,
  },
  saveButtonText: {
    color: theme.color.white,
    fontSize: 16,
    fontWeight: "700",
  },
});
