import {
  createJapaneseDirectChallenges,
  parseEnglishChallengeText,
  parseJapaneseChallengeText,
  type DirectChallenge,
} from "@/src/lib/challenge-text";
import type { ModeGroup } from "@/src/lib/typing";
import { getChallengeCount } from "./challenge-utils-core";
import type { ChallengeThemeId } from "./challenge-theme-schedule";
import type { ChallengeLanguage } from "./types";
import { loadJapaneseChallengeText } from "@/src/lib/challenge-theme-loaders";

const challengeCollectionCache = new Map<string, Promise<DirectChallenge[]>>();
const challengeCollectionCacheLimit = 4;

function getChallengeCollectionKey(
  language: ChallengeLanguage,
  group: ModeGroup,
  themeId: ChallengeThemeId,
) {
  return `${language}:${group}:${themeId}`;
}

function loadBaseChallengeCollection(language: ChallengeLanguage, group: ModeGroup) {
  const modulePromise = language === "en"
    ? group === "practice"
      ? import("@/src/lib/challenge-data/en-practice.txt")
      : import("@/src/lib/challenge-data/en-production.txt")
    : group === "practice"
      ? import("@/src/lib/challenge-data/ja-practice.txt")
      : import("@/src/lib/challenge-data/ja-production.txt");

  return modulePromise.then(({ default: source }) => {
    const challenges = language === "en"
      ? parseEnglishChallengeText(source).map((display) => ({ display, input: display }))
      : createJapaneseDirectChallenges(parseJapaneseChallengeText(source));
    return validateChallengeCollection(challenges, language, group);
  });
}

function validateChallengeCollection(
  challenges: DirectChallenge[],
  language: ChallengeLanguage,
  group: ModeGroup,
) {
  if (
    challenges.length !== getChallengeCount(language, group) ||
    challenges.some(({ display, input }) => !display.trim() || !input.trim())
  ) {
    throw new Error(`Invalid challenge collection for ${language}/${group}`);
  }

  return challenges;
}

export function loadChallengeCollection(
  language: ChallengeLanguage,
  group: ModeGroup,
  themeId: ChallengeThemeId,
) {
  const key = getChallengeCollectionKey(language, group, themeId);
  const existing = challengeCollectionCache.get(key);
  if (existing) {
    challengeCollectionCache.delete(key);
    challengeCollectionCache.set(key, existing);
    return existing;
  }

  const collection = language === "ja" && themeId !== "typing-tips"
    ? loadJapaneseChallengeText(themeId, group).then((source) =>
        validateChallengeCollection(
          createJapaneseDirectChallenges(parseJapaneseChallengeText(source)),
          language,
          group,
        ),
      )
    : loadBaseChallengeCollection(language, group);

  challengeCollectionCache.set(key, collection);
  if (challengeCollectionCache.size > challengeCollectionCacheLimit) {
    const leastRecentlyUsedKey = challengeCollectionCache.keys().next().value;
    if (leastRecentlyUsedKey !== undefined) {
      challengeCollectionCache.delete(leastRecentlyUsedKey);
    }
  }
  void collection.catch(() => {
    if (challengeCollectionCache.get(key) === collection) {
      challengeCollectionCache.delete(key);
    }
  });
  return collection;
}
