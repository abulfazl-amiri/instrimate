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

type Screen = "signin" | "signup" | "verify";

type Me = {
  me: {
    name: string;
    email: string;
  };
};

export default function IndexScreen() {
  const { accessToken, isLoading, setSession, signOut } = useAuth();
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
      <View style={styles.centered}>
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (accessToken) {
    return (
      <ScrollView contentContainerStyle={styles.signedIn}>
        <Text style={styles.title}>Instrimate</Text>
        <Text style={styles.message}>
          {profile ? `Welcome, ${profile.name}` : "Loading your account..."}
        </Text>
        {profile ? <Text style={styles.caption}>{profile.email}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          style={({ pressed }) => [
            styles.button,
            styles.secondaryButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => void signOut()}
        >
          <Text style={styles.secondaryButtonText}>Sign out</Text>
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
        setMessage("Check your inbox for a 6-digit verification code.");
      } else if (screen === "verify") {
        await setSession(await verifyEmail(email.trim().toLowerCase(), code));
      } else {
        await setSession(await signIn(email.trim().toLowerCase(), password));
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Authentication failed");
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
          ? `You can resend in ${result.retryAfterSeconds} seconds.`
          : "A new verification code has been sent.",
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not resend the code");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Instrimate</Text>
      <Text style={styles.heading}>
        {screen === "signup"
          ? "Create your account"
          : screen === "verify"
            ? "Verify your email"
            : "Welcome back"}
      </Text>

      {screen === "signup" ? (
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Name"
          autoCapitalize="words"
          style={styles.input}
        />
      ) : null}

      {screen === "verify" ? (
        <Text style={styles.caption}>Code sent to {email}</Text>
      ) : (
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          style={styles.input}
        />
      )}

      {screen === "verify" ? (
        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder="6-digit code"
          keyboardType="number-pad"
          maxLength={6}
          style={styles.input}
        />
      ) : (
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          secureTextEntry
          autoComplete="password"
          style={styles.input}
        />
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.message}>{message}</Text> : null}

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
              ? "Create account"
              : screen === "verify"
                ? "Verify email"
                : "Sign in"}
          </Text>
        )}
      </Pressable>

      {screen === "verify" ? (
        <Pressable disabled={busy} onPress={() => void resend()}>
          <Text style={styles.link}>Resend code</Text>
        </Pressable>
      ) : (
        <Pressable
          onPress={() => {
            setScreen(screen === "signin" ? "signup" : "signin");
            setError("");
            setMessage("");
          }}
        >
          <Text style={styles.link}>
            {screen === "signin" ? "Create an account" : "Already have an account"}
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
