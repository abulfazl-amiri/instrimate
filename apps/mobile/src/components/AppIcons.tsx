import { View } from "react-native";

type IconProps = {
  size?: number;
  color?: string;
  filled?: boolean;
};

export function DashboardIcon({ size = 20, color = "#45464D", filled = false }: IconProps) {
  const unit = Math.max(6, Math.round(size * 0.36));
  const gap = Math.max(2, Math.round(size * 0.1));
  const borderWidth = filled ? 0 : 1.7;
  const fill = filled ? color : "transparent";

  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View style={{ flexDirection: "row", gap }}>
        <View
          style={{
            width: unit,
            height: unit + 1,
            borderRadius: 2,
            borderWidth,
            borderColor: color,
            backgroundColor: fill,
          }}
        />
        <View
          style={{
            width: unit,
            height: unit - 2,
            borderRadius: 2,
            borderWidth,
            borderColor: color,
            backgroundColor: fill,
          }}
        />
      </View>
      <View style={{ flexDirection: "row", gap, marginTop: gap }}>
        <View
          style={{
            width: unit,
            height: unit - 2,
            borderRadius: 2,
            borderWidth,
            borderColor: color,
            backgroundColor: fill,
          }}
        />
        <View
          style={{
            width: unit,
            height: unit + 1,
            borderRadius: 2,
            borderWidth,
            borderColor: color,
            backgroundColor: fill,
          }}
        />
      </View>
    </View>
  );
}

export function SchoolIcon({ size = 20, color = "#45464D", filled = false }: IconProps) {
  const w = Math.round(size * 0.78);
  const h = Math.round(size * 0.42);
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: w,
          height: h * 0.68,
          borderRadius: 2,
          borderWidth: 1.7,
          borderColor: color,
          backgroundColor: filled ? color : "transparent",
          transform: [{ rotate: "0deg" }],
        }}
      />
      <View
        style={{
          width: w * 0.66,
          height: h * 0.65,
          borderBottomLeftRadius: 4,
          borderBottomRightRadius: 4,
          borderWidth: 1.7,
          borderTopWidth: 0,
          borderColor: color,
          backgroundColor: filled ? color : "transparent",
          marginTop: 1,
        }}
      />
    </View>
  );
}

export function GroupIcon({ size = 20, color = "#45464D", filled = false }: IconProps) {
  const head = Math.round(size * 0.34);
  const bodyW = Math.round(size * 0.54);
  const bodyH = Math.round(size * 0.28);
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        <View style={{ alignItems: "center" }}>
          <View
            style={{
              width: head,
              height: head,
              borderRadius: head / 2,
              borderWidth: 1.7,
              borderColor: color,
              backgroundColor: filled ? color : "transparent",
            }}
          />
          <View
            style={{
              width: bodyW,
              height: bodyH,
              marginTop: 2,
              borderTopLeftRadius: bodyW / 2,
              borderTopRightRadius: bodyW / 2,
              borderWidth: 1.7,
              borderColor: color,
              backgroundColor: filled ? color : "transparent",
            }}
          />
        </View>
        <View
          style={{
            width: Math.max(4, Math.round(head * 0.7)),
            height: Math.max(4, Math.round(head * 0.7)),
            borderRadius: head,
            borderWidth: 1.5,
            borderColor: color,
            marginStart: -2,
            marginBottom: bodyH + 1,
            backgroundColor: filled ? color : "transparent",
          }}
        />
      </View>
    </View>
  );
}

export function CalendarIcon({ size = 20, color = "#45464D", filled = false }: IconProps) {
  const box = Math.round(size * 0.74);
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View style={{ flexDirection: "row", gap: Math.round(box * 0.36), marginBottom: -1 }}>
        <View style={{ width: 2, height: 3, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ width: 2, height: 3, backgroundColor: color, borderRadius: 1 }} />
      </View>
      <View
        style={{
          width: box,
          height: box * 0.9,
          borderRadius: 3,
          borderWidth: 1.7,
          borderColor: color,
          backgroundColor: filled ? color : "transparent",
          overflow: "hidden",
        }}
      >
        <View
          style={{
            height: 4,
            backgroundColor: filled ? "#FFFFFF" : color,
            opacity: filled ? 0.35 : 0.85,
          }}
        />
      </View>
    </View>
  );
}

export function BarChartIcon({ size = 20, color = "#45464D", filled = false }: IconProps) {
  const barW = Math.max(3, Math.round(size * 0.16));
  const gap = Math.max(2, Math.round(size * 0.1));
  return (
    <View
      style={{
        width: size,
        height: size,
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "center",
        gap,
        paddingBottom: 2,
      }}
    >
      <View
        style={{
          width: barW,
          height: Math.round(size * 0.38),
          borderRadius: 1.5,
          borderWidth: filled ? 0 : 1.5,
          borderColor: color,
          backgroundColor: filled ? color : "transparent",
        }}
      />
      <View
        style={{
          width: barW,
          height: Math.round(size * 0.68),
          borderRadius: 1.5,
          borderWidth: filled ? 0 : 1.5,
          borderColor: color,
          backgroundColor: filled ? color : "transparent",
        }}
      />
      <View
        style={{
          width: barW,
          height: Math.round(size * 0.5),
          borderRadius: 1.5,
          borderWidth: filled ? 0 : 1.5,
          borderColor: color,
          backgroundColor: filled ? color : "transparent",
        }}
      />
    </View>
  );
}

export function BellIcon({ size = 20, color = "#45464D" }: IconProps) {
  const w = Math.round(size * 0.58);
  const h = Math.round(size * 0.56);
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: w,
          height: h,
          borderTopLeftRadius: w / 2,
          borderTopRightRadius: w / 2,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          borderWidth: 1.7,
          borderColor: color,
        }}
      />
      <View
        style={{
          width: Math.round(w * 1.25),
          height: 1.7,
          backgroundColor: color,
          borderRadius: 1,
          marginTop: -1,
        }}
      />
      <View
        style={{
          width: 4,
          height: 2.5,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          backgroundColor: color,
          marginTop: 1,
        }}
      />
    </View>
  );
}

export function SearchIcon({ size = 18, color = "#45464D" }: IconProps) {
  const circle = Math.round(size * 0.62);
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: circle,
          height: circle,
          borderRadius: circle / 2,
          borderWidth: 1.7,
          borderColor: color,
          marginTop: -2,
          marginStart: -2,
        }}
      />
      <View
        style={{
          width: 6,
          height: 1.8,
          backgroundColor: color,
          borderRadius: 1,
          transform: [{ rotate: "45deg" }],
          marginTop: -1,
          marginStart: 8,
        }}
      />
    </View>
  );
}

export function PlusIcon({ size = 18, color = "#FFFFFF" }: IconProps) {
  const len = Math.round(size * 0.62);
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View style={{ width: len, height: 1.8, backgroundColor: color, borderRadius: 1 }} />
      <View
        style={{
          position: "absolute",
          width: 1.8,
          height: len,
          backgroundColor: color,
          borderRadius: 1,
        }}
      />
    </View>
  );
}

export function CheckCircleIcon({ size = 18, color = "#006A61" }: IconProps) {
  const outer = Math.round(size * 0.8);
  return (
    <View
      style={{
        width: size,
        height: size,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <View
        style={{
          width: outer,
          height: outer,
          borderRadius: outer / 2,
          borderWidth: 1.7,
          borderColor: color,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: Math.round(outer * 0.45),
            height: Math.round(outer * 0.26),
            borderLeftWidth: 1.8,
            borderBottomWidth: 1.8,
            borderColor: color,
            transform: [{ rotate: "-45deg" }, { translateY: -1 }],
          }}
        />
      </View>
    </View>
  );
}

export function ChevronDownIcon({ size = 16, color = "#45464D" }: IconProps) {
  const s = Math.round(size * 0.42);
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: s,
          height: s,
          borderRightWidth: 1.8,
          borderBottomWidth: 1.8,
          borderColor: color,
          transform: [{ rotate: "45deg" }, { translateY: -1.5 }],
        }}
      />
    </View>
  );
}

export function ClockIcon({ size = 16, color = "#45464D" }: IconProps) {
  const circle = Math.round(size * 0.78);
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: circle,
          height: circle,
          borderRadius: circle / 2,
          borderWidth: 1.6,
          borderColor: color,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: 4,
            height: 4,
            borderLeftWidth: 1.5,
            borderBottomWidth: 1.5,
            borderColor: color,
            transform: [{ translateX: 1 }, { translateY: -1 }],
          }}
        />
      </View>
    </View>
  );
}
