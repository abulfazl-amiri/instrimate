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

import {
  graphql,
  resendVerification,
  signIn,
  signUp,
  verifyEmail,
  type ApiError,
} from "../lib/api";
import { useAuth } from "../lib/auth-context";
import { useLocalization } from "../lib/localization";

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

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    void graphql<Me>("query { me { name email } }", accessToken)
      .then((result) => setProfile(result.me))
      .catch((requestError: ApiError) => setError(requestError.message));
  }, [accessToken]);

  if (isLoading) {
    return (
      <View style={[styles.centered, directionStyle]}>
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (accessToken) {
    return (
      <ScrollView
        style={directionStyle}
        contentContainerStyle={[styles.signedIn, directionStyle]}
      >
        <LanguageSelector />
        <Text style={styles.title}>{t("appName")}</Text>
        <Text style={[styles.message, textStyle]}>
          {profile
            ? t("welcome", { name: profile.name })
            : t("loadingAccount")}
        </Text>
        {profile ? <Text style={[styles.caption, textStyle]}>{profile.email}</Text> : null}
        {error ? <Text style={[styles.error, textStyle]}>{error}</Text> : null}
        <Pressable
          style={({ pressed }) => [
            styles.button,
            styles.secondaryButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => void signOut()}
        >
          <Text style={styles.secondaryButtonText}>{t("signOut")}</Text>
        </Pressable>
      </ScrollView>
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
});
