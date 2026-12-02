import englishProductionText from "./challenge-data/en-production.txt" with { type: "text" };
import englishPracticeText from "./challenge-data/en-practice.txt" with { type: "text" };
import japaneseProductionText from "./challenge-data/ja-production.txt" with { type: "text" };
import japanesePracticeText from "./challenge-data/ja-practice.txt" with { type: "text" };
import { createJapaneseDirectChallenges, parseEnglishChallengeText, parseJapaneseChallengeText, type DirectChallenge } from "./challenge-text";
export * from "./challenge-text";
const japanesePracticeChallenges = parseJapaneseChallengeText(japanesePracticeText);
const japaneseProductionChallenges = parseJapaneseChallengeText(japaneseProductionText);

export const shortChallenges = japanesePracticeChallenges.map(({ display }) => display);
export const longChallenges = japaneseProductionChallenges.map(({ display }) => display);
export const shortChallengeReadings = japanesePracticeChallenges.map(({ reading }) => reading);
export const longChallengeReadings = japaneseProductionChallenges.map(({ reading }) => reading);
export const shortChallengeFurigana = japanesePracticeChallenges.map(({ furigana }) => furigana);
export const longChallengeFurigana = japaneseProductionChallenges.map(({ furigana }) => furigana);

export const directShortChallenges = createJapaneseDirectChallenges(japanesePracticeChallenges);
export const directLongChallenges = createJapaneseDirectChallenges(japaneseProductionChallenges);

export const englishShortChallenges = parseEnglishChallengeText(englishPracticeText);
export const englishLongChallenges = parseEnglishChallengeText(englishProductionText);

export const englishDirectShortChallenges: DirectChallenge[] = englishShortChallenges.map(
  (display) => ({
    display,
    input: display,
  }),
);

export const englishDirectLongChallenges: DirectChallenge[] = englishLongChallenges.map(
  (display) => ({
    display,
    input: display,
  }),
);
