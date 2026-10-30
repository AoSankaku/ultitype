import { getResultChallengeTheme, getResultThemeGroupLabel } from "../../_lib/result-challenge-theme";
import type { ResultChallengeTheme } from "../../_lib/result-challenge-theme";
import { getThemeOptionLabel } from "../../_lib/theme-labels";
import type { AppLanguage, ChallengeLanguage } from "../../_lib/types";

export function getResultShareHeading(
  theme: ResultChallengeTheme | undefined,
  challengeLanguage: ChallengeLanguage,
  language: AppLanguage,
) {
  const normalizedTheme = getResultChallengeTheme(theme, challengeLanguage);
  return {
    category: getResultThemeGroupLabel(normalizedTheme.group, language),
    theme: getThemeOptionLabel(normalizedTheme, language),
  };
}

export function getResultThemeFontSize(measuredWidth: number, maxWidth = 584) {
  const baseSize = 42;
  const minimumSize = 24;
  if (measuredWidth <= maxWidth || measuredWidth <= 0) {
    return baseSize;
  }

  return Math.max(minimumSize, Math.floor((baseSize * maxWidth) / measuredWidth));
}
