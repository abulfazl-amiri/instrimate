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
          borderRadius: theme.radius.md,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: theme.spacing.md,
        },
        variant === "primary" && { backgroundColor: theme.color.navy },
        variant === "secondary" && {
          borderWidth: 1,
          borderColor: theme.color.border,
          backgroundColor: theme.color.white,
        },
        variant === "danger" && { backgroundColor: "#FFF1F2" },
        pressed && { opacity: 0.75 },
        typeof style === "function" ? style({ pressed }) : style,
      ]}
      {...props}
    >
      <Text
        style={[
          {
            color:
              variant === "primary"
                ? theme.color.white
                : variant === "danger"
                  ? "#9F1239"
                  : theme.color.navy,
            fontSize: 16,
            fontWeight: "700",
          },
          labelStyle,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
