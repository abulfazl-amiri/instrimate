import { Pressable, Text, type PressableProps, type StyleProp, type TextStyle } from "react-native";

import { theme } from "../theme";

type AppButtonProps = PressableProps & {
  label: string;
  variant?: "primary" | "secondary" | "danger";
  labelStyle?: StyleProp<TextStyle>;
};

export function AppButton({
  label,
  variant = "primary",
  labelStyle,
  style,
  ...props
}: AppButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          height: 48,
          borderRadius: theme.radius.lg,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: theme.spacing.md,
        },
        variant === "primary" && { backgroundColor: theme.color.primary },
        variant === "secondary" && {
          borderWidth: 1,
          borderColor: theme.color.outlineVariant,
          backgroundColor: theme.color.surfaceContainerLowest,
        },
        variant === "danger" && { backgroundColor: theme.color.errorContainer },
        pressed && { opacity: 0.8 },
        typeof style === "function" ? style({ pressed }) : style,
      ]}
      {...props}
    >
      <Text
        style={[
          {
            color:
              variant === "primary"
                ? theme.color.onPrimary
                : variant === "danger"
                  ? theme.color.onErrorContainer
                  : theme.color.onSurface,
            fontSize: 15,
            fontWeight: "600",
          },
          labelStyle,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
