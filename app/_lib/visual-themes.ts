import type { Theme, VisualStyle } from "./types";

export type VisualStyleOption = {
  id: VisualStyle;
  label: string;
  description: string;
};

export const visualStyleOptions = [
  {
    id: "chronograph",
    label: "クロノグラフ",
    description: "精密計測器のようなシャープなスレートとアンバー基調",
  },
  {
    id: "editorial",
    label: "インク＆ペーパー",
    description: "余白と罫線で長文を読みやすくする静謐な紙面調",
  },
  {
    id: "monolith",
    label: "ソフト・モノリス",
    description: "立体レイヤーと滑らかな角丸の現代的なツールUI",
  },
] as const satisfies readonly VisualStyleOption[];

export type ShareCardPalette = {
  background: string;
  surface: string;
  surfaceInset: string;
  border: string;
  divider: string;
  text: string;
  muted: string;
  soft: string;
  accent: string;
  accent2: string;
  gold: string;
  accentBar: [string, string, string];
  cardRadius: number;
  subtlePattern: "ticks" | "rules" | "none";
};

const shareCardPalettes: Record<VisualStyle, Record<Theme, ShareCardPalette>> = {
  chronograph: {
    dark: {
      background: "#0c1016",
      surface: "#121821",
      surfaceInset: "#0f151e",
      border: "#253042",
      divider: "#1d2736",
      text: "#edf2f8",
      muted: "#93a4bc",
      soft: "#63738b",
      accent: "#f2b749",
      accent2: "#3dd9a5",
      gold: "#f5c969",
      accentBar: ["#f2b749", "#3dd9a5", "#5ea8ff"],
      cardRadius: 8,
      subtlePattern: "ticks",
    },
    light: {
      background: "#eef2f7",
      surface: "#ffffff",
      surfaceInset: "#f6f8fb",
      border: "#cfd8e5",
      divider: "#dce3ee",
      text: "#111927",
      muted: "#4b5d76",
      soft: "#7b8ba3",
      accent: "#b87300",
      accent2: "#0a8261",
      gold: "#a56c00",
      accentBar: ["#b87300", "#0a8261", "#2463eb"],
      cardRadius: 8,
      subtlePattern: "ticks",
    },
  },
  editorial: {
    dark: {
      background: "#141311",
      surface: "#1b1916",
      surfaceInset: "#171512",
      border: "#343029",
      divider: "#282520",
      text: "#efeae0",
      muted: "#a9a192",
      soft: "#756e61",
      accent: "#e06d53",
      accent2: "#6bc497",
      gold: "#d9a74e",
      accentBar: ["#e06d53", "#d9a74e", "#6bc497"],
      cardRadius: 4,
      subtlePattern: "rules",
    },
    light: {
      background: "#f5f2eb",
      surface: "#fcfaf5",
      surfaceInset: "#f4f0e6",
      border: "#d6cec0",
      divider: "#e3dcd0",
      text: "#1c1a17",
      muted: "#5d564b",
      soft: "#898173",
      accent: "#b84228",
      accent2: "#1f7a56",
      gold: "#96660e",
      accentBar: ["#b84228", "#96660e", "#1f7a56"],
      cardRadius: 4,
      subtlePattern: "rules",
    },
  },
  monolith: {
    dark: {
      background: "#101114",
      surface: "#181b21",
      surfaceInset: "#14161b",
      border: "#2a2f3a",
      divider: "#222630",
      text: "#f3f5f8",
      muted: "#9aa2b1",
      soft: "#666e7d",
      accent: "#4cc2ff",
      accent2: "#48d597",
      gold: "#f5c35b",
      accentBar: ["#4cc2ff", "#48d597", "#a78bfa"],
      cardRadius: 16,
      subtlePattern: "none",
    },
    light: {
      background: "#f1f2f5",
      surface: "#ffffff",
      surfaceInset: "#f6f7fa",
      border: "#d5d9e2",
      divider: "#e4e7ee",
      text: "#14171f",
      muted: "#555e6f",
      soft: "#828b9c",
      accent: "#0073b8",
      accent2: "#0d855c",
      gold: "#a36b00",
      accentBar: ["#0073b8", "#0d855c", "#6366f1"],
      cardRadius: 16,
      subtlePattern: "none",
    },
  },
};

export function getShareCardPalette(
  visualStyle: VisualStyle = "chronograph",
  theme: Theme = "dark",
): ShareCardPalette {
  return shareCardPalettes[visualStyle]?.[theme] ?? shareCardPalettes.chronograph.dark;
}
