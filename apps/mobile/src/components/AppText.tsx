import { Text, type TextProps } from "react-native";

import { theme } from "../theme";

export function AppText({ style, ...props }: TextProps) {
  return (
    <Text
      {...props}
      style={[
        {
          color: theme.color.onSurface,
          fontSize: 15,
          lineHeight: 23,
        },
        style,
      ]}
    />
  );
}
