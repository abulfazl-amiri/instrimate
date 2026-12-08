import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  BarChartIcon,
  CalendarIcon,
  DashboardIcon,
  GroupIcon,
  SchoolIcon,
} from "./AppIcons";
import { useLocalization } from "../providers";
import { theme } from "../theme";

type TabKey = "index" | "classes" | "students" | "schedule" | "reports";

const TAB_CONFIG: Record<
  TabKey,
  {
    labelKey: "overview" | "classes" | "students" | "schedule" | "reports";
    Icon: typeof DashboardIcon;
  }
> = {
  index: { labelKey: "overview", Icon: DashboardIcon },
  classes: { labelKey: "classes", Icon: SchoolIcon },
  students: { labelKey: "students", Icon: GroupIcon },
  schedule: { labelKey: "schedule", Icon: CalendarIcon },
  reports: { labelKey: "reports", Icon: BarChartIcon },
};

export function MobileTabBar({
  state,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const { t, directionStyle } = useLocalization();

  return (
    <View style={[styles.bar, directionStyle]}>
      {state.routes.map((route, index) => {
        const config = TAB_CONFIG[route.name as TabKey];
        if (!config) return null;
        const focused = state.index === index;
        const Icon = config.Icon;
        const color = focused
          ? theme.color.onSecondaryContainer
          : theme.color.onSurfaceVariant;

        const onPress = () => {
          const event = emitter.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            style={({ pressed }) => [
              styles.tabItem,
              focused && styles.tabItemActive,
              pressed && styles.tabPressed,
            ]}
          >
            <Icon size={20} color={color} filled={focused} />
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, focused && styles.tabLabelActive]}
            >
              {t(config.labelKey)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: theme.color.surfaceContainerLowest,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: "#E8EEF8",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 12,
    gap: 3,
  },
  tabItemActive: {
    backgroundColor: theme.color.secondaryContainer,
  },
  tabPressed: {
    opacity: 0.78,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: theme.color.onSurfaceVariant,
  },
  tabLabelActive: {
    color: theme.color.onSecondaryContainer,
    fontWeight: "600",
  },
});
