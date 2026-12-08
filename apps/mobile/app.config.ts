export default {
  expo: {
    name: "Instrimate",
    slug: "instrimate",
    owner: "0xamiri",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    ios: {
      supportsTablet: true,
      bundleIdentifier:
        process.env.EXPO_IOS_BUNDLE_IDENTIFIER ?? "com.instrimate.app",
    },
    android: {
      package: process.env.EXPO_ANDROID_PACKAGE ?? "com.instrimate.app",
      supportsRTL: true,
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/android-icon-foreground.png",
        backgroundImage: "./assets/android-icon-background.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    plugins: [
      "expo-secure-store",
      "expo-sqlite",
      "expo-sharing",
      "expo-router",
      "@react-native-community/datetimepicker",
    ],
    extra: {
      eas: {
        projectId: "cfb60a5e-1dbb-4dfe-90e8-8bfd36855669",
      },
    },
  },
};
