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
  createClass,
  fetchClass,
  updateClass,
  type ApiError,
} from "../lib/api";
import { useAuth } from "../lib/auth-context";
import { useLocalization } from "../lib/localization";
import { theme } from "../lib/theme";

export default function ClassFormScreen() {
  const { accessToken } = useAuth();
  const { t, directionStyle, textStyle, writingDirectionStyle } = useLocalization();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : undefined;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [loading, setLoading] = useState(Boolean(id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!accessToken || !id) return;
    void fetchClass(accessToken, id)
      .then((record) => {
        setName(record.name);
        setDescription(record.description ?? "");
        setStatus(record.status);
      })
      .catch((requestError: ApiError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [accessToken, id]);

  const submit = async () => {
    setError("");
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (!trimmedName) {
      setError(t("requiredName"));
      return;
    }
    if (trimmedName.length > 100) {
      setError("Name cannot exceed 100 characters");
      return;
    }
    if (trimmedDescription.length > 500) {
      setError(t("descriptionTooLong"));
      return;
    }
    if (!accessToken) return;

    setBusy(true);
    try {
      if (id) {
        await updateClass(accessToken, id, {
          name: trimmedName,
          description: trimmedDescription || null,
          status,
        });
        router.replace(`/class/${id}`);
      } else {
        const record = await createClass(accessToken, {
          name: trimmedName,
          description: trimmedDescription || null,
        });
        router.replace(`/class/${record.id}`);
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
        {id ? t("editClass") : t("createClass")}
      </Text>

      <Text style={[styles.label, textStyle]}>{t("className")}</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t("className")}
        maxLength={100}
        style={[styles.input, writingDirectionStyle]}
      />

      <Text style={[styles.label, textStyle]}>{t("description")}</Text>
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder={t("description")}
        maxLength={500}
        multiline
        textAlignVertical="top"
        style={[styles.input, styles.textArea, writingDirectionStyle]}
      />

      {id ? (
        <>
          <Text style={[styles.label, textStyle]}>{t("status")}</Text>
          <View style={[styles.statusRow, directionStyle]}>
            {(["ACTIVE", "ARCHIVED"] as const).map((item) => (
              <Pressable
                key={item}
                style={[
                  styles.statusOption,
                  status === item && styles.statusOptionActive,
                ]}
                onPress={() => setStatus(item)}
              >
                <Text
                  style={[
                    styles.statusOptionText,
                    status === item && styles.statusOptionTextActive,
                  ]}
                >
                  {t(item === "ACTIVE" ? "active" : "archived")}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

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
  textArea: {
    height: 112,
    paddingTop: 12,
  },
  statusRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  statusOption: {
    height: 40,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: 999,
    backgroundColor: theme.color.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  statusOptionActive: {
    borderColor: theme.color.teal,
    backgroundColor: "#CCFBF1",
  },
  statusOptionText: {
    color: theme.color.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  statusOptionTextActive: {
    color: theme.color.tealDark,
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
