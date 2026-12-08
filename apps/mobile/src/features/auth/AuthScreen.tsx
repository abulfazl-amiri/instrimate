import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { resendVerification, signIn, signUp, verifyEmail } from "../../lib/api";
import { useAuth, useLocalization } from "../../providers";
import { theme } from "../../theme";

type AuthMode = "signin" | "signup" | "verify";

export function AuthScreen() {
  const { setSession } = useAuth();
  const { locale, setLocale, t, directionStyle, textStyle, writingDirectionStyle } =
    useLocalization();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (mode === "signup") {
        await signUp(name.trim(), email.trim().toLowerCase(), password);
        setMode("verify");
        setMessage(t("checkInbox"));
      } else if (mode === "verify") {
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
        requestError instanceof Error ? requestError.message : t("couldNotResend"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={[styles.scroll, directionStyle]}
      contentContainerStyle={[styles.container, directionStyle]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.languageRow, directionStyle]}>
        <Text style={styles.languageLabel}>{t("language")}</Text>
        <View style={[styles.languageToggle, directionStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: locale === "fa" }}
            style={[styles.langBtn, locale === "fa" && styles.langBtnActive]}
            onPress={() => void setLocale("fa")}
          >
            <Text style={[styles.langText, locale === "fa" && styles.langTextActive]}>
              {t("dari")}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: locale === "en" }}
            style={[styles.langBtn, locale === "en" && styles.langBtnActive]}
            onPress={() => void setLocale("en")}
          >
            <Text style={[styles.langText, locale === "en" && styles.langTextActive]}>
              {t("english")}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <View style={[styles.brandRow, directionStyle]}>
          <View style={styles.logoWrap}>
            <Image
              source={require("../../../assets/brand-symbol.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <View>
            <Text style={[styles.appTitle, textStyle]}>{t("appName")}</Text>
            <Text style={[styles.appSub, textStyle]}>{t("studioSubheadline")}</Text>
          </View>
        </View>

        <Text style={[styles.heading, textStyle]}>
          {mode === "signup"
            ? t("createAccount")
            : mode === "verify"
              ? t("verifyEmailHeading")
              : t("welcomeBack")}
        </Text>

        {mode === "signup" ? (
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t("name")}
            placeholderTextColor={theme.color.outline}
            autoCapitalize="words"
            style={[styles.input, writingDirectionStyle]}
          />
        ) : null}

        {mode === "verify" ? (
          <Text style={[styles.caption, textStyle]}>{t("codeSentTo", { email })}</Text>
        ) : (
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder={t("email")}
            placeholderTextColor={theme.color.outline}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            style={[styles.input, writingDirectionStyle]}
          />
        )}

        {mode === "verify" ? (
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder={t("verificationCode")}
            placeholderTextColor={theme.color.outline}
            keyboardType="number-pad"
            maxLength={6}
            style={[styles.input, writingDirectionStyle]}
          />
        ) : (
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={t("password")}
            placeholderTextColor={theme.color.outline}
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
            <ActivityIndicator color={theme.color.onPrimary} />
          ) : (
            <Text style={styles.buttonText}>
              {mode === "signup"
                ? t("createAccountButton")
                : mode === "verify"
                  ? t("verifyEmailButton")
                  : t("signIn")}
            </Text>
          )}
        </Pressable>

        {mode === "verify" ? (
          <Pressable disabled={busy} onPress={() => void resend()}>
            <Text style={[styles.link, textStyle]}>{t("resendCode")}</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError("");
              setMessage("");
            }}
          >
            <Text style={[styles.link, textStyle]}>
              {mode === "signin" ? t("createAccountLink") : t("alreadyHaveAccount")}
            </Text>
          </Pressable>
        )}
      </View>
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
    justifyContent: "center",
    padding: 20,
    backgroundColor: theme.color.surface,
  },
  languageRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  languageLabel: {
    color: theme.color.onSurfaceVariant,
    fontSize: 13,
    fontWeight: "500",
  },
  languageToggle: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 10,
    backgroundColor: theme.color.surfaceContainerLow,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    gap: 4,
  },
  langBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  langBtnActive: {
    backgroundColor: theme.color.secondaryContainer,
  },
  langText: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
    fontWeight: "600",
  },
  langTextActive: {
    color: theme.color.onSecondaryContainer,
  },
  card: {
    backgroundColor: theme.color.surfaceContainerLowest,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 22,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  logoWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.color.surfaceContainerLow,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 28,
    height: 28,
  },
  appTitle: {
    color: theme.color.onSurface,
    fontSize: 20,
    fontWeight: "700",
  },
  appSub: {
    color: theme.color.onSurfaceVariant,
    fontSize: 12,
  },
  heading: {
    color: theme.color.onSurface,
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 16,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.color.outlineVariant,
    borderRadius: 12,
    backgroundColor: theme.color.surfaceContainerLowest,
    paddingHorizontal: 14,
    marginBottom: 12,
    color: theme.color.onSurface,
    fontSize: 14,
  },
  button: {
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.color.primaryContainer,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  buttonPressed: {
    opacity: 0.78,
  },
  buttonText: {
    color: theme.color.onPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
  link: {
    color: theme.color.secondary,
    textAlign: "center",
    marginTop: 18,
    fontSize: 14,
    fontWeight: "600",
  },
  message: {
    color: theme.color.secondary,
    textAlign: "center",
    marginVertical: 8,
    fontSize: 13,
  },
  caption: {
    color: theme.color.onSurfaceVariant,
    textAlign: "center",
    marginBottom: 12,
    fontSize: 13,
  },
  error: {
    color: theme.color.error,
    textAlign: "center",
    marginVertical: 8,
    fontSize: 13,
  },
});
