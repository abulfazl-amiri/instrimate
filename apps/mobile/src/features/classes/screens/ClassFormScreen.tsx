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

import { type ApiError } from "../../../lib/api";
import { createClass, fetchClass, updateClass } from "../api";
import { useAuth, useLocalization } from "../../../providers";
import { theme } from "../../../theme";

export default function ClassFormScreen() {
  const { accessToken } = useAuth();
  const { isRTL, t, directionStyle, textStyle, writingDirectionStyle } = useLocalization();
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
        <Text style={[styles.back, textStyle]}>{isRTL ? "→" : "←"} {t("back")}</Text>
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
    backgroundColor: theme.color.surface,
  },
  container: {
    flexGrow: 1,
    padding: 20,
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
  textArea: {
    height: 112,
    paddingTop: 12,
  },
  statusRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  statusOption: {
    height: 40,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 999,
    backgroundColor: theme.color.surfaceContainerLowest,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  statusOptionActive: {
    borderColor: theme.color.secondary,
    backgroundColor: theme.color.secondaryContainer,
  },
  statusOptionText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
    fontWeight: "600",
  },
  statusOptionTextActive: {
    color: theme.color.onSecondaryContainer,
  },
  error: {
    color: theme.color.error,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 10,
  },
  saveButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.color.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPressed: {
    opacity: 0.85,
  },
  saveButtonText: {
    color: theme.color.onPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
});
