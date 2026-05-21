const COLOR_CONFIG: Record<string, { label: string; hex: string }> = {
  W: { label: "白", hex: "#F0DFA0" },
  U: { label: "蓝", hex: "#1A6FB5" },
  B: { label: "黑", hex: "#2A2A2A" },
  R: { label: "红", hex: "#D4200A" },
  G: { label: "绿", hex: "#00773E" },
  C: { label: "无色", hex: "#9A9A9A" },
};

const SIZE_CLASS: Record<string, string> = {
  sm: "w-2.5 h-2.5",
  md: "w-3.5 h-3.5",
  lg: "w-5 h-5",
};

export function colorLabel(color: string): string {
  return COLOR_CONFIG[color]?.label ?? color;
}

export function colorHex(color: string): string {
  return COLOR_CONFIG[color]?.hex ?? "#888";
}

export default function ColorDot({
  color,
  size = "md",
}: {
  color: string;
  size?: "sm" | "md" | "lg";
}) {
  const config = COLOR_CONFIG[color];
  if (!config) return null;

  return (
    <span
      className={`inline-block rounded-full shrink-0 ${SIZE_CLASS[size]}`}
      style={{
        backgroundColor: config.hex,
        boxShadow: `0 0 0 1px ${config.hex}66`,
      }}
      title={config.label}
    />
  );
}
