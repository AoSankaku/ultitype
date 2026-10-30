import { challengeThemeCatalog } from "@/src/lib/challenge-theme-catalog";
import { translate } from "./locale-messages";
import type { AppLanguage, ChallengeLanguage } from "./types";

export type ResultChallengeTheme = { id: string; label: string; group: string };
type ThemeMetadata = { id: string; label: string; group?: string };

const defaultTheme: ResultChallengeTheme = {
  id: "typing-tips", label: "タイピングのコツ", group: "タイピング",
};

export function getResultChallengeTheme(
  activeTheme: ThemeMetadata | undefined,
  practiceLanguage: ChallengeLanguage,
  catalog: readonly ThemeMetadata[] = challengeThemeCatalog,
): ResultChallengeTheme {
  const theme = practiceLanguage === "en" ? defaultTheme : activeTheme ?? defaultTheme;
  const metadata = catalog.find(({ id }) => id === theme.id);
  return { ...theme, group: theme.group ?? metadata?.group ?? (theme.id === "typing-tips" ? "タイピング" : "日常・趣味") };
}

const regionGroupMessages: Record<string, string> = {
  europe: "国外旅行・ヨーロッパ", africa: "国外旅行・アフリカ", asia: "国外旅行・アジア",
  "north-america": "国外旅行・北アメリカ", "south-america": "国外旅行・南アメリカ", oceania: "国外旅行・オセアニア",
};

export function getResultThemeGroupLabel(group: string, language: AppLanguage) {
  return translate(language, regionGroupMessages[group] ?? group);
}
