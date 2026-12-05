import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";

import { AuthProvider } from "../lib/auth-context";
import { LocalizationProvider, useLocalization } from "../lib/localization";

function LocalizedApp() {
  const { isRTL } = useLocalization();

  return (
    <View
      style={{
        flex: 1,
        direction: isRTL ? "rtl" : "ltr",
      }}
    >
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }} />
      </AuthProvider>
    </View>
  );
}

export default function RootLayout() {
  return (
    <LocalizationProvider>
      <LocalizedApp />
    </LocalizationProvider>
  );
}
