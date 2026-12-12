import { ActivityIndicator, View } from "react-native";
import { Tabs } from "expo-router/js-tabs";

import { MobileTabBar } from "../../components/MobileTabBar";
import { AuthScreen } from "../../features/auth/AuthScreen";
import { useAuth, useLocalization } from "../../providers";
import { theme } from "../../theme";

export default function TabsLayout() {
  const { accessToken, isLoading } = useAuth();
  const { directionStyle } = useLocalization();

  if (isLoading) {
    return (
      <View
        style={[
          {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.color.surface,
          },
          directionStyle,
        ]}
      >
        <ActivityIndicator color={theme.color.secondary} />
      </View>
    );
  }

  if (!accessToken) {
    return <AuthScreen />;
  }

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <MobileTabBar {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="classes" />
      <Tabs.Screen name="students" />
      <Tabs.Screen name="schedule" />
      <Tabs.Screen name="reports" />
    </Tabs>
  );
}
