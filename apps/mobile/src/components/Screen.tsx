import { View, type ViewProps } from "react-native";

import { theme } from "../theme";

export function Screen({ style, ...props }: ViewProps) {
  return (
    <View
      {...props}
      style={[
        {
          flex: 1,
          backgroundColor: theme.color.surface,
        },
        style,
      ]}
    />
  );
}
