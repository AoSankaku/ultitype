import { createJapaneseDirectChallenges, parseJapaneseChallengeText } from "./challenges";
import type { ChallengeThemeId } from "./challenge-theme-catalog";

export type ChallengeTheme = {
  id: ChallengeThemeId;
  label: string;
  readonly shortChallenges: ReturnType<typeof createJapaneseDirectChallenges>;
  readonly longChallenges: ReturnType<typeof createJapaneseDirectChallenges>;
};

/** Parse each text collection once, when it is first used rather than when the menu is built. */
export function createChallengeTheme(
  id: ChallengeThemeId,
  label: string,
  practiceText: string,
  productionText: string,
): ChallengeTheme {
  let shortChallenges: ChallengeTheme["shortChallenges"] | undefined;
  let longChallenges: ChallengeTheme["longChallenges"] | undefined;

  return {
    id,
    label,
    get shortChallenges() {
      return shortChallenges ??= createJapaneseDirectChallenges(parseJapaneseChallengeText(practiceText));
    },
    get longChallenges() {
      return longChallenges ??= createJapaneseDirectChallenges(parseJapaneseChallengeText(productionText));
    },
  };
}
