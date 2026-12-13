"use client";

import {
  type ClipboardEvent,
  type CompositionEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type DirectChallenge,
  createJapaneseReadingGuideParts,
  kanaReadingToRomaji,
} from "@/src/lib/challenge-text";
import { challengeThemeCatalog } from "@/src/lib/challenge-theme-catalog";
import {
  type ModeId,
  type RomajiInputTarget,
  applyDirectKey,
  calculateMetrics,
  calculatePureCharacterAccuracy,
  countPreferredRomajiProgressKeystrokes,
  countShortestRomajiKeystrokes,
  createRomajiInputTarget,
  getRomajiInputProgress,
  getRank,
  isDirectKeyCorrect,
  isProductionUnlocked,
  modes,
  scoreImeProductionInput,
  type ImeProductionScore,
  shouldAcceptTextInput,
  type Metrics,
} from "@/src/lib/typing";
import {
  ignoredKeys,
  initialSettings,
  initialStats,
  storageKey,
} from "./constants";
import {
  cacheStoredState,
  cacheExternalStoredState,
  clearAllStoredData,
  clearPendingStoredStateUpdates,
  createClearedStoredState,
  getInitialStoredState,
  normalizeExternalStoredState,
  normalizeAppSettings,
  persistStoredStateUpdate,
  publishStoredState,
  subscribeStoredStateUpdates,
  readStoredState,
} from "./stored-state";
import {
  ALPHA_PRODUCTION_LOCK_MESSAGE,
  PRODUCTION_MODE_PLAYABILITY,
  canPlayProductionMode,
  type ProductionModeId,
} from "./release-gates";
import {
  createOrderedIndexes,
  createShuffledIndexes,
  getModeChallengeIndex,
  getNextModeChallengeIndex,
  getChallengeCount,
} from "./challenge-utils-core";
import { loadChallengeCollection } from "./challenge-runtime-loader";
import type {
  AppSettings,
  ChallengeLanguage,
  DirectKeyEvent,
  FinishReason,
  LocalDataClearScope,
  MistakeFlash,
  ProductionDuration,
  RuntimeStats,
  Screen,
  StoredSession,
  StoredState,
} from "./types";
import {
  canApplyChallengeTheme,
  getWeeklyChallengeThemeId,
  type ChallengeThemeId,
} from "./challenge-theme-schedule";
import { useChallengeTheme } from "./use-challenge-theme";
import { getFinishSoundKind, useTypingSounds } from "./typing-sounds";
import {
  getBrowserLocalStorage,
  removeLocalStorageItems,
} from "./browser-storage";
import { clearPracticeLanguagePreference, readPracticeLanguage, rememberPracticeLanguage } from "./practice-language";
import { getResultChallengeTheme } from "./result-challenge-theme";
import { isDirectInputCompositionActive, restoreDirectInputFocus } from "./direct-input-focus";
import {
  centerScrollContextCharacterBudget,
  centerScrollContextMaximumChallenges,
  createCenterScrollContext,
  getQueuedChallengeIndexes,
  type CenterScrollChallenge,
  type CenterScrollContext,
} from "./center-scroll-context";

type KeyStabilityInput = {
  key: string;
  isCorrect: boolean;
  kind: "input" | "correction";
};

type ImeEmptyEnterLockAction = "pass" | "mistake-lock" | "locked" | "unlock";

type PreviousDirectChallengeSnapshot = CenterScrollChallenge;

export type UseTypingSessionOptions = {
  initialChallengeLanguage?: ChallengeLanguage;
  initialModeId?: ModeId;
  initialProductionDuration?: ProductionDuration;
  initialScreen?: Screen;
};

export function shouldPrepareInitialTypingSession(screen: Screen) {
  return screen === "typing";
}

export function getNextEscapeRetirePressCount({
  currentCount,
  key,
  repeat = false,
}: {
  currentCount: number;
  key: string;
  repeat?: boolean;
}) {
  if (key !== "Escape") {
    return {
      count: 0,
      shouldRetire: false,
    };
  }

  if (repeat) {
    return {
      count: currentCount,
      shouldRetire: false,
    };
  }

  const count = currentCount + 1;

  return {
    count,
    shouldRetire: count >= 3,
  };
}

function removeUltitypeLocalStorage(scope: LocalDataClearScope) {
  if (scope === "user-data") {
    return true;
  }

  return removeLocalStorageItems((key) =>
    key.startsWith("ultitype:") && (scope === "all" || key !== storageKey),
  );
}

const directCodeKeyMap: Record<string, [normal: string, shifted: string]> = {
  Backquote: ["`", "~"],
  BracketLeft: ["[", "{"],
  BracketRight: ["]", "}"],
  Backslash: ["\\", "|"],
  Comma: [",", "<"],
  Digit0: ["0", ")"],
  Digit1: ["1", "!"],
  Digit2: ["2", "@"],
  Digit3: ["3", "#"],
  Digit4: ["4", "$"],
  Digit5: ["5", "%"],
  Digit6: ["6", "^"],
  Digit7: ["7", "&"],
  Digit8: ["8", "*"],
  Digit9: ["9", "("],
  Equal: ["=", "+"],
  IntlRo: ["\\", "_"],
  Minus: ["-", "_"],
  Period: [".", ">"],
  Quote: ["'", "\""],
  Semicolon: [";", ":"],
  Slash: ["/", "?"],
};

function isDirectInputShortcut(event: DirectKeyEvent) {
  return (event.ctrlKey || event.metaKey) && !event.getModifierState?.("AltGraph");
}

export function getDirectInputKey(event: DirectKeyEvent): string | null {
  if (isDirectInputShortcut(event) || ignoredKeys.has(event.key)) {
    return null;
  }

  if (event.key === "Backspace") {
    return "Backspace";
  }

  if (event.code === "Backspace") {
    return "Backspace";
  }

  if (event.key.length === 1) {
    return event.key;
  }

  if (/^Key[A-Z]$/.test(event.code)) {
    const key = event.code.at(-1);
    return event.shiftKey ? (key ?? null) : (key?.toLowerCase() ?? null);
  }

  if (event.code === "Space") {
    return " ";
  }

  const mapped = directCodeKeyMap[event.code];
  if (mapped) {
    return mapped[event.shiftKey ? 1 : 0];
  }

  return null;
}

export function countNewProductionRomajiMetricKeystrokes(
  scoredKeystrokes: number,
  previousPredictedKeystrokes: number,
  nextPredictedKeystrokes: number,
) {
  return scoredKeystrokes > 0
    ? Math.max(0, nextPredictedKeystrokes - previousPredictedKeystrokes)
    : 0;
}

export function getDirectChallengeBoundaryText({
  challengeLanguage,
  requiresIme,
  text,
}: {
  challengeLanguage: ChallengeLanguage;
  requiresIme: boolean;
  text: string;
}) {
  return text && challengeLanguage === "en" && !requiresIme ? `${text} ` : text;
}

export function countTrailingMistypes(history: RuntimeStats["keyStabilityHistory"]) {
  let count = 0;

  for (let index = history.length - 1; index >= 0; index -= 1) {
    const sample = history[index];
    if (sample.kind !== "input" || sample.isCorrect) {
      break;
    }

    count += 1;
  }

  return count;
}

export function shouldAutoRetireSession({
  accuracy,
  accuracyRetireMinimumCompletedPrompts = 0,
  allowConsecutiveMistypeRetire = true,
  isFinished,
  isProductionBlocked,
  now,
  settings,
  startedAt,
  stats,
}: {
  accuracy: number;
  accuracyRetireMinimumCompletedPrompts?: number;
  allowConsecutiveMistypeRetire?: boolean;
  isFinished: boolean;
  isProductionBlocked: boolean;
  now: number;
  settings: Pick<
    AppSettings,
    "idleRetireSeconds" | "consecutiveMistypeRetireCount" | "accuracyRetireBorderPercent"
  >;
  startedAt: number | null;
  stats: Pick<
    RuntimeStats,
    "characterAttempts" | "completedPrompts" | "keyStabilityHistory" | "lastInputAt"
  >;
}) {
  if (startedAt === null || isFinished || isProductionBlocked) {
    return false;
  }

  const idleRetireMs = settings.idleRetireSeconds * 1000;
  const lastActivityAt = stats.lastInputAt ?? startedAt;
  if (idleRetireMs > 0 && now - lastActivityAt >= idleRetireMs) {
    return true;
  }

  if (
    allowConsecutiveMistypeRetire &&
    settings.consecutiveMistypeRetireCount > 0 &&
    countTrailingMistypes(stats.keyStabilityHistory) >= settings.consecutiveMistypeRetireCount
  ) {
    return true;
  }

  return (
    settings.accuracyRetireBorderPercent > 0 &&
    stats.characterAttempts >= 20 &&
    stats.completedPrompts >= accuracyRetireMinimumCompletedPrompts &&
    accuracy * 100 < settings.accuracyRetireBorderPercent
  );
}

export const autoRetireScoreMultiplier = 0.7;
export const autoRetireScoreCap = 4820;

export function applyAutoRetireScorePenalty(score: number) {
  return Math.min(score * autoRetireScoreMultiplier, autoRetireScoreCap);
}

export function markTextInputActivity(stats: RuntimeStats, timestamp: number): RuntimeStats {
  return {
    ...stats,
    lastInputAt: timestamp,
  };
}

function countMetricCharacters(value: string) {
  return Array.from(value).filter((character) => !/\s/.test(character)).length;
}

function takeMetricCharacterPrefix(value: string, count: number) {
  let remaining = Math.max(0, count);
  let prefix = "";

  for (const character of Array.from(value)) {
    if (/\s/.test(character)) {
      prefix += character;
      continue;
    }

    if (remaining <= 0) {
      break;
    }

    prefix += character;
    remaining -= 1;
  }

  return prefix;
}

function countCompletedReadingCharacters(reading: string, completedTokens: number) {
  return createJapaneseReadingGuideParts(reading).reduce((sum, part) => {
    if (part.kind !== "reading" || part.tokenEnd > completedTokens) {
      return sum;
    }

    return sum + countMetricCharacters(part.text);
  }, 0);
}

function countCurrentDirectKanaCharacters({
  challengeLanguage,
  currentReading,
  currentRomajiTarget,
  input,
}: {
  challengeLanguage: ChallengeLanguage;
  currentReading: string;
  currentRomajiTarget: RomajiInputTarget | null;
  input: string;
}) {
  if (challengeLanguage !== "ja") {
    return countMetricCharacters(input);
  }

  if (!currentRomajiTarget) {
    return 0;
  }

  const progress = getRomajiInputProgress(currentRomajiTarget, input);
  return progress.accepted
    ? countCompletedReadingCharacters(currentReading, progress.completedTokens)
    : 0;
}

function getCurrentKanaCharacters({
  challengeLanguage,
  currentReading,
  currentRomajiTarget,
  input,
  modeRequiresIme,
  targetLength,
  targetProgress,
}: {
  challengeLanguage: ChallengeLanguage;
  currentReading: string;
  currentRomajiTarget: RomajiInputTarget | null;
  input: string;
  modeRequiresIme: boolean;
  targetLength: number;
  targetProgress: number;
}) {
  if (!modeRequiresIme) {
    return countCurrentDirectKanaCharacters({
      challengeLanguage,
      currentReading,
      currentRomajiTarget,
      input,
    });
  }

  const readingCharacters = countMetricCharacters(currentReading);
  if (readingCharacters === 0 || targetLength <= 0) {
    return 0;
  }

  return Math.min(
    readingCharacters,
    Math.floor((readingCharacters * targetProgress) / targetLength),
  );
}

function countCurrentImeEstimatedKeystrokes({
  challengeLanguage,
  currentDisplay,
  currentReading,
  kanaCharacters,
  targetProgress,
}: {
  challengeLanguage: ChallengeLanguage;
  currentDisplay: string;
  currentReading: string;
  kanaCharacters: number;
  targetProgress: number;
}) {
  if (targetProgress <= 0) {
    return 0;
  }

  if (challengeLanguage !== "ja") {
    return countMetricCharacters(
      Array.from(currentDisplay).slice(0, targetProgress).join(""),
    );
  }

  const readingPrefix = takeMetricCharacterPrefix(currentReading, kanaCharacters);
  return readingPrefix ? countShortestRomajiKeystrokes(kanaReadingToRomaji(readingPrefix)) : 0;
}

export function calculateCurrentImeMetricDeltas({
  challengeLanguage,
  currentDisplay,
  currentReading,
  input,
  score = scoreImeProductionInput(input, currentDisplay),
}: {
  challengeLanguage: ChallengeLanguage;
  currentDisplay: string;
  currentReading: string;
  input: string;
  score?: ImeProductionScore;
}) {
  const targetLength = Array.from(currentDisplay).length;
  const kanaCharacters = getCurrentKanaCharacters({
    challengeLanguage,
    currentReading,
    currentRomajiTarget: null,
    input,
    modeRequiresIme: true,
    targetLength,
    targetProgress: score.completedTargetLength,
  });
  const keystrokes = countCurrentImeEstimatedKeystrokes({
    challengeLanguage,
    currentDisplay,
    currentReading,
    kanaCharacters,
    targetProgress: score.completedTargetLength,
  });

  return {
    keystrokes,
    kanaCharacters,
    promptCharacters: score.completedTargetLength,
    characterAttempts: score.completedTargetLength,
    correctCharacters: score.correctCharacters,
    mistakes: score.mistakes,
  };
}

export function getScoredImeProductionInput({
  committedInputBeforeComposition,
  input,
}: {
  committedInputBeforeComposition: string | null;
  input: string;
}) {
  return committedInputBeforeComposition ?? input;
}

export function finalizeTimedOutImeProductionStats({
  challengeLanguage,
  currentDisplay,
  currentReading,
  input,
  stats,
}: {
  challengeLanguage: ChallengeLanguage;
  currentDisplay: string;
  currentReading: string;
  input: string;
  stats: RuntimeStats;
}): RuntimeStats {
  if (input.length === 0) {
    return stats;
  }

  const deltas = calculateCurrentImeMetricDeltas({
    challengeLanguage,
    currentDisplay,
    currentReading,
    input,
  });

  return {
    ...stats,
    keystrokes: stats.keystrokes + deltas.keystrokes,
    scoredInputLength: 0,
    kanaCharacters: stats.kanaCharacters + deltas.kanaCharacters,
    promptCharacters: stats.promptCharacters + deltas.promptCharacters,
    characterAttempts: stats.characterAttempts + deltas.characterAttempts,
    correctCharacters: stats.correctCharacters + deltas.correctCharacters,
    mistakes: stats.mistakes + deltas.mistakes,
  };
}

export function getImeEmptyEnterLockAction({
  input,
  isLocked,
  key,
  shiftKey,
}: {
  input: string;
  isLocked: boolean;
  key: string;
  shiftKey: boolean;
}): ImeEmptyEnterLockAction {
  if (isLocked && key === "Backspace") {
    return "unlock";
  }

  if (isLocked && (key !== "Enter" || shiftKey)) {
    return "locked";
  }

  if (key !== "Enter" || shiftKey) {
    return "pass";
  }

  if (isLocked && Array.from(input).length > 0) {
    return "locked";
  }

  return Array.from(input).length === 0 ? "mistake-lock" : "pass";
}

export function shouldAcceptImeTextInputChange({
  acceptsTextInput,
  imeEmptyEnterDebt,
}: {
  acceptsTextInput: boolean;
  imeEmptyEnterDebt: number;
}) {
  return acceptsTextInput && imeEmptyEnterDebt <= 0;
}

function isBulkTextInsertion(type: string, nativeEvent?: Event) {
  return type === "paste" || type === "drop" ||
    (nativeEvent !== undefined && "inputType" in nativeEvent &&
      (nativeEvent.inputType === "insertFromPaste" ||
        nativeEvent.inputType === "insertFromPasteAsQuotation" ||
        nativeEvent.inputType === "insertFromDrop"));
}

export function shouldSubmitImeProductionInputOnEnter({
  input,
  target,
}: {
  input: string;
  target: string;
}) {
  const inputCharacters = Array.from(input.trimEnd());
  const targetCharacters = Array.from(target.trimEnd());
  const requiredTailMatchLength = 8;
  const requiredMatchRatio = 0.88;

  if (inputCharacters.length === 0 || targetCharacters.length === 0) {
    return false;
  }

  if (
    inputCharacters.length >= requiredTailMatchLength &&
    targetCharacters.length >= requiredTailMatchLength
  ) {
    const inputTail = inputCharacters.slice(-requiredTailMatchLength).join("");
    const targetTail = targetCharacters.slice(-requiredTailMatchLength).join("");
    const tailScore = scoreImeProductionInput(inputTail, targetTail, {
      forceComplete: true,
    });

    if (tailScore.mistakes === 0 && tailScore.correctCharacters === tailScore.targetLength) {
      return true;
    }
  }

  const score = scoreImeProductionInput(input, target);
  return (
    score.targetLength > 0 &&
    score.correctCharacters / score.targetLength >= requiredMatchRatio
  );
}

export function getVisibleCorrectionDebt({
  acceptsTextInput,
  directMistakeDebt,
  imeEmptyEnterDebt,
  modeLockMistakes,
}: {
  acceptsTextInput: boolean;
  directMistakeDebt: number;
  imeEmptyEnterDebt: number;
  modeLockMistakes: boolean;
}) {
  if (acceptsTextInput) {
    return imeEmptyEnterDebt;
  }

  return modeLockMistakes ? directMistakeDebt : 0;
}

export function useTypingSession({
  initialChallengeLanguage: requestedChallengeLanguage,
  initialModeId = "practice-accuracy",
  initialProductionDuration = 300,
  initialScreen = "mode-select",
}: UseTypingSessionOptions = {}) {
  const initialChallengeLanguage = requestedChallengeLanguage ?? "ja";
  const themeSelection = useChallengeTheme();
  const initialPracticeChallengeOrder = createOrderedIndexes(
    getChallengeCount(initialChallengeLanguage, "practice"),
  );
  const initialProductionChallengeOrder = createOrderedIndexes(
    getChallengeCount(initialChallengeLanguage, "production"),
  );
  const [stored, setStored] = useState<StoredState>(getInitialStoredState);
  const [modeId, setModeId] = useState<ModeId>(initialModeId);
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [challengeLanguage, setChallengeLanguage] =
    useState<ChallengeLanguage>(initialChallengeLanguage);
  const [activeChallengeThemeId, setActiveChallengeThemeId] = useState<ChallengeThemeId>(
    themeSelection.selectedThemeId,
  );
  const [productionDuration, setProductionDuration] =
    useState<ProductionDuration>(initialProductionDuration);
  const [challengeIndex, setChallengeIndex] = useState(0);
  const [challengeCollection, setChallengeCollection] = useState<{
    key: string;
    challenges: DirectChallenge[];
  } | null>(null);
  const [challengeLoadFailureKey, setChallengeLoadFailureKey] = useState<string | null>(null);
  const [challengeLoadAttempt, setChallengeLoadAttempt] = useState(0);
  const [practiceChallengeOrder, setPracticeChallengeOrder] = useState(
    () => initialPracticeChallengeOrder,
  );
  const [nextPracticeChallengeOrder, setNextPracticeChallengeOrder] = useState(() =>
    initialPracticeChallengeOrder,
  );
  const [productionChallengeOrder, setProductionChallengeOrder] = useState(
    () => initialProductionChallengeOrder,
  );
  const [nextProductionChallengeOrder, setNextProductionChallengeOrder] = useState(() =>
    initialProductionChallengeOrder,
  );
  const [input, setInput] = useState("");
  const [stats, setStats] = useState<RuntimeStats>(initialStats);
  const [previousDirectChallenges, setPreviousDirectChallenges] = useState<PreviousDirectChallengeSnapshot[]>([]);
  const previousDirectChallenge = previousDirectChallenges.at(-1) ?? null;
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const [isFinished, setIsFinished] = useState(false);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [finishReason, setFinishReason] = useState<FinishReason | null>(null);
  const [finishedMetrics, setFinishedMetrics] = useState<Metrics | null>(null);
  const [imeError, setImeError] = useState("");
  const [imeEmptyEnterDebt, setImeEmptyEnterDebt] = useState(0);
  const [committedInputBeforeComposition, setCommittedInputBeforeComposition] =
    useState<string | null>(null);
  const [mistakeFlash, setMistakeFlash] = useState<MistakeFlash | null>(null);
  const [hasLoadedStoredState, setHasLoadedStoredState] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const escapeRetirePressCountRef = useRef(0);
  const hasFinishedSessionRef = useRef(false);
  const storedUpdateRevisionRef = useRef(0);
  const pendingStoredUpdatesRef = useRef(0);
  const initialTypingSessionPreparedRef = useRef(false);
  const playTypingSound = useTypingSounds(stored.settings);

  const mode = modes.find((item) => item.id === modeId) ?? modes[0];
  const acceptsTextInput = shouldAcceptTextInput(mode);
  const durationSeconds = mode.group === "production" ? productionDuration : mode.durationSeconds;
  const elapsedSeconds = getSessionElapsedSeconds(now);
  const remainingSeconds = durationSeconds - elapsedSeconds;
  const productionUnlocked = isProductionUnlocked(stored.bestPracticeScore);
  const challengeCollectionKey = `${challengeLanguage}:${mode.group}:${activeChallengeThemeId}`;
  const isProductionBlocked =
    mode.group === "production" &&
    !canPlayProductionMode({ modeId: mode.id as ProductionModeId, unlocked: productionUnlocked });
  const shouldLoadChallengeCollection =
    screen === "typing" &&
    !isProductionBlocked &&
    themeSelection.isReady &&
    (challengeLanguage !== "ja" ||
      startedAt !== null ||
      activeChallengeThemeId === themeSelection.selectedThemeId);
  const hasResolvedChallengeTheme =
    challengeLanguage !== "ja" ||
    startedAt !== null ||
    activeChallengeThemeId === themeSelection.selectedThemeId;
  const challengeDataReady =
    screen !== "typing" ||
    isProductionBlocked ||
    (themeSelection.isReady &&
      hasResolvedChallengeTheme &&
      challengeCollection?.key === challengeCollectionKey);
  const challengeLoadFailed = challengeLoadFailureKey === challengeCollectionKey;
  const directChallenges = challengeCollection?.key === challengeCollectionKey
    ? challengeCollection.challenges
    : [];
  const activeChallengeTheme = challengeThemeCatalog.find(
    ({ id }) => id === activeChallengeThemeId,
  );
  const directChallengeOrder =
    mode.group === "practice" ? practiceChallengeOrder : productionChallengeOrder;
  const nextDirectChallengeOrder =
    mode.group === "practice" ? nextPracticeChallengeOrder : nextProductionChallengeOrder;
  const directChallengeIndex = getModeChallengeIndex(
    mode.group,
    challengeIndex,
    directChallenges.length,
    directChallengeOrder,
  );
  const currentDirectChallenge =
    directChallenges[directChallengeIndex] ??
    ({
      display: "",
      guide: "",
      input: "",
    } satisfies DirectChallenge);
  const nextDirectChallengeIndex = getNextModeChallengeIndex(
    mode.group,
    challengeIndex,
    directChallenges.length,
    directChallengeOrder,
    nextDirectChallengeOrder,
  );
  const nextDirectChallenge = directChallenges[nextDirectChallengeIndex] ?? null;
  const imeChallenges = directChallenges;
  const currentImeChallenge = imeChallenges[directChallengeIndex];
  const nextImeChallenge = imeChallenges[nextDirectChallengeIndex];
  const currentImeDisplay = typeof currentImeChallenge === "string"
    ? currentImeChallenge
    : (currentImeChallenge?.display ?? "");
  const nextImeDisplay = typeof nextImeChallenge === "string"
    ? nextImeChallenge
    : (nextImeChallenge?.display ?? "");
  const currentDirectGuideSource = currentDirectChallenge.guide ?? currentDirectChallenge.input;
  const currentDirectRomajiSource =
    currentDirectChallenge.romajiSource ?? currentDirectGuideSource;
  const nextDirectGuideSource =
    nextDirectChallenge?.guide ?? nextDirectChallenge?.input ?? "";
  const nextDirectRomajiSource =
    nextDirectChallenge?.romajiSource ?? nextDirectGuideSource;
  const currentRomajiTarget = useMemo(
    () => challengeLanguage === "ja" && !mode.requiresIme
      ? createRomajiInputTarget(currentDirectRomajiSource, {
          preset: stored.settings.romajiInputPreset,
          selections: stored.settings.romajiInputSelections,
          allowSplitYoon: stored.settings.allowSplitYoon,
          specialPreset: stored.settings.specialRomajiInputPreset,
          specialSelections: stored.settings.specialRomajiInputSelections,
          sokuon: stored.settings.sokuonInput,
        })
      : null,
    [
      challengeLanguage,
      mode.requiresIme,
      activeChallengeThemeId,
      directChallengeIndex,
      currentDirectRomajiSource,
      stored.settings.romajiInputPreset,
      stored.settings.romajiInputSelections,
      stored.settings.allowSplitYoon,
      stored.settings.specialRomajiInputPreset,
      stored.settings.specialRomajiInputSelections,
      stored.settings.sokuonInput,
    ],
  );
  const currentShortestRomajiTarget = useMemo(
    () => challengeLanguage === "ja" && !mode.requiresIme
      ? createRomajiInputTarget(currentDirectRomajiSource, {
          preset: "shortest",
          selections: {},
          allowSplitYoon: true,
          allowSplitSpecialYoon: true,
          specialPreset: "integrated",
          specialSelections: {},
        })
      : null,
    [
      challengeLanguage,
      mode.requiresIme,
      activeChallengeThemeId,
      directChallengeIndex,
      currentDirectRomajiSource,
    ],
  );
  const nextRomajiTarget = useMemo(
    () => challengeLanguage === "ja" && !mode.requiresIme && nextDirectChallenge
      ? createRomajiInputTarget(nextDirectRomajiSource, {
          preset: stored.settings.romajiInputPreset,
          selections: stored.settings.romajiInputSelections,
          allowSplitYoon: stored.settings.allowSplitYoon,
          specialPreset: stored.settings.specialRomajiInputPreset,
          specialSelections: stored.settings.specialRomajiInputSelections,
          sokuon: stored.settings.sokuonInput,
        })
      : null,
    [
      challengeLanguage,
      mode.requiresIme,
      activeChallengeThemeId,
      nextDirectChallenge,
      nextDirectChallengeIndex,
      nextDirectRomajiSource,
      stored.settings.romajiInputPreset,
      stored.settings.romajiInputSelections,
      stored.settings.allowSplitYoon,
      stored.settings.specialRomajiInputPreset,
      stored.settings.specialRomajiInputSelections,
      stored.settings.sokuonInput,
    ],
  );
  const centerScrollContext = useMemo<CenterScrollContext | undefined>(() => {
    if (
      mode.requiresIme ||
      stored.settings.nextChallengePreviewMode !== "center-scroll" ||
      directChallenges.length === 0
    ) {
      return undefined;
    }

    const queuedChallengeIndexes = getQueuedChallengeIndexes({
      challengeCount: directChallenges.length,
      maxCount: centerScrollContextMaximumChallenges,
      order: directChallengeOrder,
      position: challengeIndex,
      upcomingOrder: nextDirectChallengeOrder,
    });
    function* getNextChallenges() {
      for (const index of queuedChallengeIndexes) {
        const challenge = directChallenges[index];
        if (!challenge) {
          continue;
        }

        const guideSource = challenge.guide ?? challenge.input;
        const romajiTarget = challengeLanguage === "ja"
          ? createRomajiInputTarget(challenge.romajiSource ?? guideSource, {
              preset: stored.settings.romajiInputPreset,
              selections: stored.settings.romajiInputSelections,
              allowSplitYoon: stored.settings.allowSplitYoon,
              specialPreset: stored.settings.specialRomajiInputPreset,
              specialSelections: stored.settings.specialRomajiInputSelections,
              sokuon: stored.settings.sokuonInput,
            })
          : null;

        yield {
          display: getDirectChallengeBoundaryText({
            challengeLanguage,
            requiresIme: false,
            text: challenge.display,
          }),
          furigana: challengeLanguage === "ja" ? (challenge.furigana ?? []) : [],
          guide: romajiTarget?.guide ?? getDirectChallengeBoundaryText({
            challengeLanguage,
            requiresIme: false,
            text: guideSource,
          }),
          reading: challengeLanguage === "ja" ? (challenge.reading ?? "") : "",
        } satisfies CenterScrollChallenge;
      }
    }

    return createCenterScrollContext(previousDirectChallenges, getNextChallenges(), {
      characterBudget: centerScrollContextCharacterBudget,
    });
  }, [
    challengeIndex,
    challengeLanguage,
    directChallengeOrder,
    directChallenges,
    mode.requiresIme,
    nextDirectChallengeOrder,
    previousDirectChallenges,
    stored.settings.allowSplitYoon,
    stored.settings.nextChallengePreviewMode,
    stored.settings.romajiInputPreset,
    stored.settings.romajiInputSelections,
    stored.settings.specialRomajiInputPreset,
    stored.settings.specialRomajiInputSelections,
    stored.settings.sokuonInput,
  ]);
  const currentDisplay = mode.requiresIme
    ? currentImeDisplay
    : getDirectChallengeBoundaryText({
        challengeLanguage,
        requiresIme: mode.requiresIme,
        text: currentDirectChallenge.display,
      });
  const currentFurigana =
    challengeLanguage === "ja"
      ? mode.requiresIme
        ? (typeof currentImeChallenge === "string" ? [] : (currentImeChallenge?.furigana ?? []))
        : (currentDirectChallenge.furigana ?? [])
      : [];
  const currentRawReading =
    challengeLanguage === "ja"
      ? mode.requiresIme
        ? (typeof currentImeChallenge === "string" ? "" : (currentImeChallenge?.reading ?? ""))
        : (currentDirectChallenge.reading ?? "")
      : "";
  const currentReading = currentRawReading;
  const nextReading =
    challengeLanguage === "ja" && !mode.requiresIme
      ? (nextDirectChallenge?.reading ?? "")
      : "";
  const currentInputTarget = mode.requiresIme
    ? currentImeDisplay
    : (currentRomajiTarget ??
      getDirectChallengeBoundaryText({
        challengeLanguage,
        requiresIme: mode.requiresIme,
        text: currentDirectChallenge.input,
      }));
  const currentGuide =
    challengeLanguage === "ja" && !mode.requiresIme
      ? currentRomajiTarget?.guide
      : getDirectChallengeBoundaryText({
          challengeLanguage,
          requiresIme: mode.requiresIme,
          text: currentDirectChallenge.guide ?? currentDirectChallenge.input,
        });
  const bestPracticeRank = getRank(stored.bestPracticeScore);
  const bestProductionRank = getRank(stored.bestProductionScore);
  const productionPlayableModes = PRODUCTION_MODE_PLAYABILITY;
  const currentProductionPlayable =
    mode.group === "production" ? productionPlayableModes[mode.id as ProductionModeId] : true;

  function randomizePracticeChallengeOrder(
    language: ChallengeLanguage = challengeLanguage,
    themeId: ChallengeThemeId = activeChallengeThemeId,
  ) {
    const nextOrder = createShuffledIndexes(getChallengeCount(language, "practice"));

    setPracticeChallengeOrder(nextOrder);
    setNextPracticeChallengeOrder(
      createShuffledIndexes(nextOrder.length, Math.random, nextOrder.at(-1)),
    );
  }

  function randomizeProductionChallengeOrder(
    language: ChallengeLanguage = challengeLanguage,
    themeId: ChallengeThemeId = activeChallengeThemeId,
  ) {
    const nextOrder = createShuffledIndexes(getChallengeCount(language, "production"));

    setProductionChallengeOrder(nextOrder);
    setNextProductionChallengeOrder(
      createShuffledIndexes(nextOrder.length, Math.random, nextOrder.at(-1)),
    );
  }

  function randomizeChallengeOrders(
    language: ChallengeLanguage = challengeLanguage,
    themeId: ChallengeThemeId = activeChallengeThemeId,
  ) {
    randomizePracticeChallengeOrder(language, themeId);
    randomizeProductionChallengeOrder(language, themeId);
  }

  function advanceChallenge() {
    const nextChallengeIndex = challengeIndex + 1;

    const completedDirectChallenge =
      !mode.requiresIme
        ? {
            display: currentDisplay,
            furigana: currentFurigana,
            guide: currentGuide ?? currentDirectGuideSource,
            reading: currentReading,
          }
        : null;
    if (completedDirectChallenge) {
      setPreviousDirectChallenges((previous) =>
        [...previous, completedDirectChallenge].slice(-centerScrollContextMaximumChallenges),
      );
    }

    if (directChallenges.length > 0 && nextChallengeIndex % directChallenges.length === 0) {
      const nextOrder =
        nextDirectChallengeOrder.length === directChallenges.length
          ? nextDirectChallengeOrder
          : createShuffledIndexes(directChallenges.length, Math.random, directChallengeIndex);
      const upcomingOrder = createShuffledIndexes(
        directChallenges.length,
        Math.random,
        nextOrder.at(-1),
      );

      if (mode.group === "practice") {
        setPracticeChallengeOrder(nextOrder);
        setNextPracticeChallengeOrder(upcomingOrder);
      } else {
        setProductionChallengeOrder(nextOrder);
        setNextProductionChallengeOrder(upcomingOrder);
      }
    }

    setChallengeIndex(nextChallengeIndex);
  }

  const scoringInput = getScoredImeProductionInput({
    committedInputBeforeComposition,
    input,
  });
  const currentImeScore = useMemo(
    () => mode.requiresIme ? scoreImeProductionInput(scoringInput, currentDisplay) : null,
    [currentDisplay, mode.requiresIme, scoringInput],
  );
  const currentImeMetricDeltas = useMemo(
    () => mode.requiresIme && !isFinished
      ? calculateCurrentImeMetricDeltas({
        challengeLanguage,
        currentDisplay,
        currentReading,
        input: scoringInput,
        score: currentImeScore ?? undefined,
      })
      : null,
    [
      challengeLanguage,
      currentDisplay,
      currentImeScore,
      currentReading,
      isFinished,
      mode.requiresIme,
      scoringInput,
    ],
  );
  const currentKanaCharacters = mode.requiresIme
    ? (currentImeMetricDeltas?.kanaCharacters ?? 0)
    : getCurrentKanaCharacters({
        challengeLanguage,
        currentReading,
        currentRomajiTarget,
        input,
        modeRequiresIme: false,
        targetLength: currentDisplay.length,
        targetProgress: 0,
      });
  const currentPromptCharacters = currentImeMetricDeltas?.promptCharacters ?? 0;

  function getSessionElapsedSeconds(timestamp: number) {
    return startedAt === null ? 0 : Math.max(0, Math.min((timestamp - startedAt) / 1000, durationSeconds));
  }

  function calculateSessionMetrics(elapsedSeconds: number) {
    return calculateMetrics({
      elapsedSeconds,
      keystrokes: stats.keystrokes + (currentImeMetricDeltas?.keystrokes ?? 0),
      kanaCharacters: stats.kanaCharacters + currentKanaCharacters,
      promptCharacters: stats.promptCharacters + currentPromptCharacters,
      characterAttempts:
        stats.characterAttempts + (currentImeMetricDeltas?.characterAttempts ?? 0),
      correctCharacters:
        stats.correctCharacters + (currentImeMetricDeltas?.correctCharacters ?? 0),
      mistakes: stats.mistakes + (currentImeMetricDeltas?.mistakes ?? 0),
      intervals: stats.intervals,
      accuracyExponent: mode.accuracyExponent,
      accuracyCalculation: mode.requiresIme ? "pure-characters" : "correct-characters",
      scoreMultiplier: mode.scoreMultiplier,
      scoreDurationSeconds:
        stored.settings.rankCalculationMode === "actual" ? durationSeconds : undefined,
      useFlowMultiplier: mode.id === "practice-flow",
    });
  }

  const metrics = useMemo(
    () => calculateSessionMetrics(elapsedSeconds),
    [
      durationSeconds,
      elapsedSeconds,
      currentKanaCharacters,
      currentImeMetricDeltas,
      currentPromptCharacters,
      mode.accuracyExponent,
      mode.requiresIme,
      mode.scoreMultiplier,
      mode.id,
      stats,
      stored.settings.rankCalculationMode,
    ],
  );

  const visibleMetrics = finishedMetrics ?? metrics;
  const currentRank = getRank(visibleMetrics.score);
  const currentAccuracy =
    currentImeScore
      ? calculatePureCharacterAccuracy(
          currentImeScore.completedTargetLength,
          currentImeScore.mistakes,
        )
      : metrics.accuracy;
  const productionBlockReason = currentProductionPlayable
    ? "本番モードは仮レーティング A0 以上で解放されます。"
    : ALPHA_PRODUCTION_LOCK_MESSAGE;
  const progress = Math.min(100, (elapsedSeconds / durationSeconds) * 100);
  const correctionDebt = getVisibleCorrectionDebt({
    acceptsTextInput,
    directMistakeDebt: stats.mistakeDebt,
    imeEmptyEnterDebt,
    modeLockMistakes: mode.lockMistakes,
  });
  const nextChallengePreview =
    mode.group === "practice" &&
    stored.settings.nextChallengePreviewMode !== "none"
      ? (nextDirectChallenge?.display ?? "")
      : "";

  useEffect(() => {
    const nextStored = readStoredState(getBrowserLocalStorage());
    cacheStoredState(nextStored);
    setStored(nextStored);
    setHasLoadedStoredState(true);

    const syncStored = (state: StoredState) => {
      if (pendingStoredUpdatesRef.current === 0) setStored(state);
    };
    const unsubscribe = subscribeStoredStateUpdates(syncStored);
    const handleStorage = (event: StorageEvent) => {
      const storage = getBrowserLocalStorage();
      if (!storage || (event.storageArea && event.storageArea !== storage) ||
          (event.key !== storageKey && event.key !== null)) {
        return;
      }

      try {
        const raw = storage.getItem(storageKey);
        if (raw === null) clearPendingStoredStateUpdates();
        syncStored(cacheExternalStoredState(normalizeExternalStoredState(raw)));
      } catch {
        // Storage may become unavailable while another tab is writing.
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      unsubscribe();
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!shouldLoadChallengeCollection || !themeSelection.isReady) {
      return;
    }

    let isCurrentRequest = true;
    setChallengeLoadFailureKey(null);
    void loadChallengeCollection(challengeLanguage, mode.group, activeChallengeThemeId)
      .then((challenges) => {
        if (isCurrentRequest) {
          setChallengeCollection({ key: challengeCollectionKey, challenges });
        }
      })
      .catch(() => {
        if (isCurrentRequest) {
          setChallengeLoadFailureKey(challengeCollectionKey);
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [
    activeChallengeThemeId,
    challengeCollectionKey,
    challengeLanguage,
    challengeLoadAttempt,
    mode.group,
    shouldLoadChallengeCollection,
    themeSelection.isReady,
  ]);

  useEffect(() => {
    if (requestedChallengeLanguage) {
      rememberPracticeLanguage(requestedChallengeLanguage);
    } else {
      setChallengeLanguage(readPracticeLanguage());
    }
  }, [requestedChallengeLanguage]);

  useEffect(() => {
    if (
      !canApplyChallengeTheme(challengeLanguage, startedAt !== null) ||
      activeChallengeThemeId === themeSelection.selectedThemeId
    ) {
      return;
    }

    const nextThemeId = themeSelection.selectedThemeId;
    const nextPracticeOrder = createShuffledIndexes(getChallengeCount("ja", "practice"));
    const nextProductionOrder = createShuffledIndexes(getChallengeCount("ja", "production"));
    setActiveChallengeThemeId(nextThemeId);
    setChallengeIndex(0);
    setPreviousDirectChallenges([]);
    setPracticeChallengeOrder(nextPracticeOrder);
    setNextPracticeChallengeOrder(
      createShuffledIndexes(nextPracticeOrder.length, Math.random, nextPracticeOrder.at(-1)),
    );
    setProductionChallengeOrder(nextProductionOrder);
    setNextProductionChallengeOrder(
      createShuffledIndexes(nextProductionOrder.length, Math.random, nextProductionOrder.at(-1)),
    );
  }, [
    activeChallengeThemeId,
    challengeLanguage,
    startedAt,
    themeSelection.selectedThemeId,
  ]);

  useEffect(() => {
    if (!hasLoadedStoredState) return;
    document.documentElement.dataset.theme = stored.settings.theme;
    document.documentElement.dataset.visualStyle = stored.settings.visualStyle;
  }, [hasLoadedStoredState, stored.settings.theme, stored.settings.visualStyle]);

  useEffect(() => {
    if (
      initialTypingSessionPreparedRef.current ||
      !shouldPrepareInitialTypingSession(initialScreen)
    ) {
      return;
    }

    initialTypingSessionPreparedRef.current = true;
    resetSession(initialChallengeLanguage);
  }, [initialChallengeLanguage, initialScreen]);

  useEffect(() => {
    if (!startedAt || isFinished) {
      return;
    }

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 200);

    return () => window.clearInterval(timer);
  }, [isFinished, startedAt]);

  useEffect(() => {
    if (startedAt && !isFinished && remainingSeconds <= 0) {
      finishTimedOutSession();
    }
  });

  useEffect(() => {
    if (
      shouldAutoRetireSession({
        accuracy: metrics.accuracy,
        accuracyRetireMinimumCompletedPrompts: acceptsTextInput ? 2 : 0,
        allowConsecutiveMistypeRetire: !acceptsTextInput,
        isFinished,
        isProductionBlocked,
        now,
        settings: stored.settings,
        startedAt,
        stats,
      })
    ) {
      finishSession("retired");
    }
  });

  useEffect(() => {
    if (screen !== "typing" || !challengeDataReady || acceptsTextInput || isProductionBlocked) {
      return;
    }

    const handleWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      handleDirectKeyDown(event);
    };

    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  });

  useEffect(() => {
    if (!mistakeFlash) {
      return;
    }

    const timer = window.setTimeout(() => {
      setMistakeFlash(null);
    }, 220);

    return () => window.clearTimeout(timer);
  }, [mistakeFlash]);

  function triggerMistakeFlash() {
    setMistakeFlash((previous) => ({
      id: (previous?.id ?? 0) + 1,
      input,
    }));
  }

  function prepareSession() {
    if (!challengeDataReady || challengeLoadFailed) {
      return;
    }

    const nextThemeId = challengeLanguage === "ja"
      ? themeSelection.selectedThemeId
      : activeChallengeThemeId;
    setActiveChallengeThemeId(nextThemeId);
    hasFinishedSessionRef.current = false;
    setFinishedMetrics(null);
    setStats(initialStats);
    setInput("");
    setChallengeIndex(0);
    setPreviousDirectChallenges([]);
    randomizeChallengeOrders(challengeLanguage, nextThemeId);
    setStartedAt(null);
    setNow(Date.now());
    setIsFinished(false);
    setFinishedAt(null);
    setFinishReason(null);
    setImeError("");
    setImeEmptyEnterDebt(0);
    setCommittedInputBeforeComposition(null);
    setMistakeFlash(null);
    escapeRetirePressCountRef.current = 0;
    window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
  }

  function beginSession() {
    const timestamp = Date.now();
    hasFinishedSessionRef.current = false;
    setFinishedMetrics(null);
    setStartedAt(timestamp);
    setNow(timestamp);
    setIsFinished(false);
    setFinishedAt(null);
  }

  function resetSession(
    language: ChallengeLanguage = challengeLanguage,
    themeId: ChallengeThemeId = themeSelection.selectedThemeId,
  ) {
    setActiveChallengeThemeId(themeId);
    hasFinishedSessionRef.current = false;
    setFinishedMetrics(null);
    setStats(initialStats);
    setInput("");
    setChallengeIndex(0);
    setPreviousDirectChallenges([]);
    randomizeChallengeOrders(language, themeId);
    setStartedAt(null);
    setNow(Date.now());
    setIsFinished(false);
    setFinishedAt(null);
    setFinishReason(null);
    setImeError("");
    setImeEmptyEnterDebt(0);
    setCommittedInputBeforeComposition(null);
    setMistakeFlash(null);
    escapeRetirePressCountRef.current = 0;
  }

  function finishSession(requestedReason: FinishReason = "completed") {
    if (hasFinishedSessionRef.current || isFinished) {
      return;
    }

    hasFinishedSessionRef.current = true;
    const finishedTimestamp = Date.now();
    const finalElapsedSeconds = getSessionElapsedSeconds(finishedTimestamp);
    const reason = finalElapsedSeconds >= durationSeconds ? "completed" : requestedReason;
    const finalMetrics = calculateSessionMetrics(finalElapsedSeconds);
    setNow(finishedTimestamp);
    if (acceptsTextInput) {
      setStats((previous) =>
        finalizeTimedOutImeProductionStats({
          challengeLanguage,
          currentDisplay,
          currentReading,
          input: scoringInput,
          stats: previous,
        }),
      );
      setImeEmptyEnterDebt(0);
    }
    setIsFinished(true);
    setFinishedAt(finishedTimestamp);
    setFinishReason(reason);

    const sessionMetrics: Metrics = {
      ...finalMetrics,
      score: reason === "retired" ? applyAutoRetireScorePenalty(finalMetrics.score) : finalMetrics.score,
    };
    setFinishedMetrics(sessionMetrics);
    const sessionRank = getRank(sessionMetrics.score);

    if (reason !== "retired") {
      playTypingSound(
        getFinishSoundKind({
          modeGroup: mode.group,
          score: sessionMetrics.score,
          bestPracticeScore: stored.bestPracticeScore,
          bestProductionScore: stored.bestProductionScore,
        }),
      );
    }

    const session: StoredSession = {
      modeId,
      challengeLanguage,
      score: sessionMetrics.score,
      rank: sessionRank.label,
      accuracy: sessionMetrics.accuracy,
      keysPerSecond: sessionMetrics.keysPerSecond,
      createdAt: new Date(finishedTimestamp).toISOString(),
    };

    updateStored((previous) => ({
      settings: previous.settings,
      bestPracticeScore:
        reason === "completed" && mode.group === "practice"
          ? Math.max(previous.bestPracticeScore, sessionMetrics.score)
          : previous.bestPracticeScore,
      bestProductionScore:
        reason === "completed" && mode.group === "production"
          ? Math.max(previous.bestProductionScore, sessionMetrics.score)
          : previous.bestProductionScore,
      sessions: [session, ...previous.sessions].slice(0, 8),
    }));
  }

  function finishTimedOutSession() {
    finishSession();
  }

  function isSessionClosedForInput() {
    if (isFinished || hasFinishedSessionRef.current) {
      return true;
    }
    if (startedAt !== null && getSessionElapsedSeconds(Date.now()) >= durationSeconds) {
      finishTimedOutSession();
      return true;
    }
    return false;
  }

  function selectMode(nextModeId: ModeId) {
    const nextMode = modes.find((item) => item.id === nextModeId);
    if (
      !nextMode ||
      (nextMode.group === "production" &&
        !canPlayProductionMode({
          modeId: nextMode.id as ProductionModeId,
          unlocked: productionUnlocked,
        }))
    ) {
      return;
    }

    setModeId(nextModeId);
    resetSession();
    setScreen("typing");
  }

  function returnToModeSelect() {
    resetSession();
    setScreen("mode-select");
  }

  function changeChallengeLanguage(nextLanguage: ChallengeLanguage) {
    rememberPracticeLanguage(nextLanguage);
    if (challengeLanguage === nextLanguage) {
      return;
    }

    setChallengeLanguage(nextLanguage);
    resetSession(nextLanguage);
  }

  function selectChallengeTheme(themeId: ChallengeThemeId | null) {
    if (
      challengeLanguage !== "ja" ||
      screen !== "mode-select" ||
      !themeSelection.isThemeSelectorEnabled
    ) {
      return;
    }

    const nextThemeId = themeId ?? getWeeklyChallengeThemeId(new Date(Date.now()));
    themeSelection.selectTheme(themeId);
    resetSession("ja", nextThemeId);
  }

  function updateSettings(nextSettings: Partial<AppSettings>) {
    updateStored((previous) => ({
      ...previous,
      settings: normalizeAppSettings({
        ...previous.settings,
        ...nextSettings,
      }),
    }));
  }

  function clearLocalData(scope: LocalDataClearScope = "all") {
    const resetThemeId = scope === "user-data"
      ? themeSelection.selectedThemeId
      : getWeeklyChallengeThemeId(new Date(Date.now()));

    if (scope !== "user-data") {
      themeSelection.selectTheme(null);
      clearPracticeLanguagePreference();
    }

    if (scope === "all") {
      storedUpdateRevisionRef.current += 1;
      const nextStored = createClearedStoredState(stored, "all");
      publishStoredState(nextStored, false);
      setStored(nextStored);
      void clearAllStoredData();
    } else {
      removeUltitypeLocalStorage(scope);
      updateStored((previous) => createClearedStoredState(previous, scope));
    }

    setModeId("practice-accuracy");
    const nextLanguage = scope === "user-data" ? challengeLanguage : "ja";
    setChallengeLanguage(nextLanguage);
    setProductionDuration(300);
    resetSession(nextLanguage, resetThemeId);
    setScreen("mode-select");
  }

  function updateStored(update: (current: StoredState) => StoredState) {
    const revision = ++storedUpdateRevisionRef.current;
    pendingStoredUpdatesRef.current += 1;
    setStored(update);

    void persistStoredStateUpdate(update).then(({ state, persisted }) => {
      pendingStoredUpdatesRef.current -= 1;
      if (revision !== storedUpdateRevisionRef.current) {
        return;
      }

      setStored(persisted ? readStoredState(getBrowserLocalStorage()) : state);
    });
  }

  function recordKey(
    metricKeystrokes = 1,
    physicalKeystrokes = 1,
    stabilityInput?: KeyStabilityInput,
  ) {
    const timestamp = Date.now();

    setStats((previous) => {
      const intervalMs = previous.lastKeyAt === null ? null : timestamp - previous.lastKeyAt;
      const nextHistory = stabilityInput
        ? [
            ...previous.keyStabilityHistory,
            {
              id: previous.keyStabilityHistory.length,
              key: stabilityInput.key,
              intervalMs,
              isCorrect: stabilityInput.isCorrect,
              kind: stabilityInput.kind,
              promptIndex: previous.completedPrompts,
              at: timestamp,
            },
          ]
        : previous.keyStabilityHistory;

      return {
        ...previous,
        keystrokes: previous.keystrokes + metricKeystrokes,
        physicalKeystrokes: previous.physicalKeystrokes + physicalKeystrokes,
        intervals:
          intervalMs === null
            ? previous.intervals
            : [...previous.intervals, intervalMs],
        keyStabilityHistory: nextHistory,
        lastKeyAt: timestamp,
        lastInputAt: timestamp,
      };
    });
  }

  function handleEscapeRetireShortcut(
    event: Pick<DirectKeyEvent, "key" | "preventDefault" | "repeat">,
  ) {
    if (!startedAt || isFinished || isProductionBlocked || screen !== "typing") {
      escapeRetirePressCountRef.current = 0;
      return false;
    }

    const result = getNextEscapeRetirePressCount({
      currentCount: escapeRetirePressCountRef.current,
      key: event.key,
      repeat: event.repeat,
    });

    escapeRetirePressCountRef.current = result.shouldRetire ? 0 : result.count;

    if (event.key === "Escape") {
      event.preventDefault();
    }

    if (result.shouldRetire) {
      finishSession("retired");
      return true;
    }

    return event.key === "Escape";
  }

  function handleDirectKeyDown(event: DirectKeyEvent) {
    if (acceptsTextInput || isDirectInputShortcut(event) || isSessionClosedForInput()) {
      return;
    }

    if (handleEscapeRetireShortcut(event)) {
      return;
    }

    const isComposing = isDirectInputCompositionActive(event);
    const key = getDirectInputKey(event);
    if (isComposing) {
      event.preventDefault();
      restoreDirectInputFocus(inputRef.current, document.activeElement, true);
    } else if (key !== null) {
      event.preventDefault();
      restoreDirectInputFocus(inputRef.current, document.activeElement);
    }

    if (!key) {
      return;
    }

    const directState = {
      input,
      scoredInputLength: stats.scoredInputLength,
      mistakeDebt: stats.mistakeDebt,
      mistakeInput: stats.mistakeInput,
      characterAttempts: stats.characterAttempts,
      correctCharacters: stats.correctCharacters,
      mistakes: stats.mistakes,
      completedPrompts: stats.completedPrompts,
    };

    if (
      !startedAt &&
      !isDirectKeyCorrect({
        state: directState,
        key,
        target: currentInputTarget,
      })
    ) {
      playTypingSound("mistake");
      triggerMistakeFlash();
      return;
    }

    if (!startedAt) {
      beginSession();
    }

    const result = applyDirectKey({
      state: directState,
      key,
      target: currentInputTarget,
      lockMistakes: mode.lockMistakes,
    });
    const didMistype = result.state.mistakes > directState.mistakes;
    const didCompletePrompt = result.state.completedPrompts > directState.completedPrompts;
    let metricKeystrokes = result.scoredKeystrokes;

    if (
      mode.group === "production" &&
      !mode.requiresIme &&
      challengeLanguage === "ja" &&
      currentRomajiTarget &&
      currentShortestRomajiTarget &&
      key.length === 1 &&
      !didMistype
    ) {
      const previousPredictedKeystrokes = countPreferredRomajiProgressKeystrokes(
        currentRomajiTarget,
        currentShortestRomajiTarget,
        input,
      );
      const nextPredictedKeystrokes = didCompletePrompt
        ? countShortestRomajiKeystrokes(currentDirectRomajiSource)
        : countPreferredRomajiProgressKeystrokes(
            currentRomajiTarget,
            currentShortestRomajiTarget,
            input + key,
          );
      metricKeystrokes = countNewProductionRomajiMetricKeystrokes(
        result.scoredKeystrokes,
        previousPredictedKeystrokes,
        nextPredictedKeystrokes,
      );
    }

    playTypingSound(didMistype ? "mistake" : "normal");
    if (didMistype) {
      triggerMistakeFlash();
    }
    recordKey(metricKeystrokes, 1, {
      key,
      isCorrect: key === "Backspace" ? true : !didMistype,
      kind: key === "Backspace" ? "correction" : "input",
    });
    setStats((previous) => ({
      ...previous,
      scoredInputLength: result.state.scoredInputLength,
      characterAttempts: result.state.characterAttempts,
      correctCharacters: result.state.correctCharacters,
      mistakes: result.state.mistakes,
      mistakeDebt: result.state.mistakeDebt,
      mistakeInput: result.state.mistakeInput ?? "",
      kanaCharacters:
        previous.kanaCharacters +
        (didCompletePrompt
          ? countMetricCharacters(challengeLanguage === "ja" ? currentReading : currentDisplay)
          : 0),
      completedPrompts: result.state.completedPrompts,
      lastKeyAt:
        result.state.completedPrompts > previous.completedPrompts ? null : previous.lastKeyAt,
    }));

    setInput(result.state.input);

    if (didCompletePrompt) {
      advanceChallenge();
    }
  }

  function handleImeKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (!acceptsTextInput || isSessionClosedForInput()) {
      return;
    }

    if (handleEscapeRetireShortcut(event)) {
      return;
    }

    const emptyEnterLockAction = getImeEmptyEnterLockAction({
      input,
      isLocked: imeEmptyEnterDebt > 0,
      key: event.key,
      shiftKey: event.shiftKey,
    });

    if (emptyEnterLockAction === "unlock") {
      event.preventDefault();
      setImeEmptyEnterDebt((previous) => Math.max(0, previous - 1));
      setImeError("");
      if (startedAt) {
        playTypingSound("normal");
        recordKey(0, 1, {
          key: "Backspace",
          isCorrect: true,
          kind: "correction",
        });
      }
      return;
    }

    if (emptyEnterLockAction === "locked") {
      event.preventDefault();
      return;
    }

    if (emptyEnterLockAction === "mistake-lock") {
      event.preventDefault();
      setImeEmptyEnterDebt((previous) => previous + 1);
      playTypingSound("mistake");
      if (startedAt) {
        recordKey(0, 1, {
          key: "Enter",
          isCorrect: false,
          kind: "input",
        });
        setStats((previous) => ({
          ...previous,
          characterAttempts: previous.characterAttempts + 1,
          mistakes: previous.mistakes + 1,
        }));
      }
      return;
    }

    if (!ignoredKeys.has(event.key) && event.key !== "Enter" && startedAt) {
      playTypingSound("normal");
      recordKey(0, 1, {
        key: event.key,
        isCorrect: true,
        kind: "input",
      });
    }

    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }

    event.preventDefault();

    if (!startedAt) {
      return;
    }

    if (
      !shouldSubmitImeProductionInputOnEnter({
        input,
        target: currentDisplay,
      })
    ) {
      setImeEmptyEnterDebt((previous) => previous + 1);
      playTypingSound("mistake");
      recordKey(0, 1, {
        key: "Enter",
        isCorrect: false,
        kind: "input",
      });
      setStats((previous) => ({
        ...previous,
        characterAttempts: previous.characterAttempts + 1,
        mistakes: previous.mistakes + 1,
      }));
      return;
    }

    const score = scoreImeProductionInput(input, currentDisplay, {
      forceComplete: true,
    });
    const estimatedKeystrokes =
      challengeLanguage === "ja"
        ? countShortestRomajiKeystrokes(kanaReadingToRomaji(currentReading))
        : countMetricCharacters(currentDisplay);
    playTypingSound(score.mistakes > 0 ? "mistake" : "normal");
    setStats((previous) => ({
      ...previous,
      keystrokes: previous.keystrokes + estimatedKeystrokes,
      scoredInputLength: 0,
      kanaCharacters:
        previous.kanaCharacters +
        countMetricCharacters(challengeLanguage === "ja" ? currentReading : currentDisplay),
      promptCharacters: previous.promptCharacters + score.targetLength,
      characterAttempts: previous.characterAttempts + score.targetLength,
      correctCharacters: previous.correctCharacters + score.correctCharacters,
      mistakes: previous.mistakes + score.mistakes,
      completedPrompts: previous.completedPrompts + 1,
    }));
    setInput("");
    setImeError("");
    setImeEmptyEnterDebt(0);
    setCommittedInputBeforeComposition(null);
    advanceChallenge();
  }

  function handleImeInput(nextInput: string, nativeEvent?: Event) {
    if (
      isBulkTextInsertion("input", nativeEvent) ||
      !shouldAcceptImeTextInputChange({
        acceptsTextInput,
        imeEmptyEnterDebt,
      }) ||
      isSessionClosedForInput() ||
      nextInput.length > currentDisplay.length * 2
    ) {
      return;
    }

    if (!startedAt && nextInput.length > 0) {
      beginSession();
      playTypingSound("normal");
      recordKey(0, 1, {
        key: nextInput.at(-1) ?? "",
        isCorrect: true,
        kind: "input",
      });
    }

    setInput(nextInput);
    if (startedAt) {
      setStats((previous) => markTextInputActivity(previous, Date.now()));
    }
    if (imeError && imeEmptyEnterDebt <= 0) {
      setImeError("");
    }
  }

  function handleImeCompositionStart(currentInput: string) {
    if (!acceptsTextInput || imeEmptyEnterDebt > 0 || isSessionClosedForInput()) {
      return;
    }

    setCommittedInputBeforeComposition(currentInput);
  }

  function handleImeCompositionEnd(nextInput: string) {
    if (!acceptsTextInput || isSessionClosedForInput()) {
      return;
    }
    setCommittedInputBeforeComposition(null);
    handleImeInput(nextInput);
  }

  function preventDirectTextInput(
    event:
      | FormEvent<HTMLTextAreaElement>
      | ClipboardEvent<HTMLTextAreaElement>
      | CompositionEvent<HTMLTextAreaElement>
      | DragEvent<HTMLTextAreaElement>,
  ) {
    if (!acceptsTextInput || isBulkTextInsertion(event.type, event.nativeEvent)) {
      event.preventDefault();
    }
  }

  return {
    settingsReady: hasLoadedStoredState,
    challengeDataReady,
    challengeLoadFailed,
    bestPracticeRank,
    bestProductionRank,
    challengeLanguage,
    selectedChallengeThemeId: themeSelection.selectedThemeId,
    weeklyChallengeThemeId: themeSelection.weeklyThemeId,
    challengeThemeOverride: themeSelection.isThemeOverride,
    challengeThemeSelectorEnabled: themeSelection.isThemeSelectorEnabled,
    currentAccuracy,
    productionDuration,
    productionPlayableModes,
    productionUnlocked,
    screen,
    settings: stored.settings,
    sessions: stored.sessions,
    typingPanelProps: {
      challengeTheme: getResultChallengeTheme(activeChallengeTheme, challengeLanguage),
      acceptsTextInput,
      challengeLanguage,
      correctionDebt,
      currentAccuracy,
      currentDisplay,
      currentFurigana,
      currentReading,
      elapsedSeconds: startedAt ? elapsedSeconds : null,
      finishedAt,
      currentGuide:
        currentGuide ?? (typeof currentInputTarget === "string" ? currentInputTarget : currentInputTarget.guide),
      currentRomajiTarget,
      currentRank,
      finishReason,
      imeError,
      input,
      inputRef,
      scoringInput,
      isFinished,
      isProductionBlocked,
      productionBlockReason,
      mistakeFlash: mistakeFlash?.input === input ? mistakeFlash : null,
      metrics: visibleMetrics,
      mode,
      nextChallengeDisplay: mode.requiresIme
        ? nextImeDisplay
        : getDirectChallengeBoundaryText({
            challengeLanguage,
            requiresIme: mode.requiresIme,
            text: nextDirectChallenge?.display ?? "",
          }),
      nextChallengeFurigana:
        mode.requiresIme && challengeLanguage === "ja"
          ? (typeof nextImeChallenge === "string" ? [] : (nextImeChallenge?.furigana ?? []))
          : (nextDirectChallenge?.furigana ?? []),
      nextChallengeGuide:
        nextRomajiTarget?.guide ??
        getDirectChallengeBoundaryText({
          challengeLanguage,
          requiresIme: mode.requiresIme,
          text: nextDirectGuideSource,
        }),
      nextChallengePreview,
      nextChallengePreviewMode: stored.settings.nextChallengePreviewMode,
      centerScrollContext,
      targetDisplayOrder: stored.settings.targetDisplayOrder,
      nextChallengeReading: nextReading,
      nextChallengeRomajiTarget: nextRomajiTarget,
      previousChallengeDisplay: previousDirectChallenge?.display ?? "",
      previousChallengeFurigana: previousDirectChallenge?.furigana ?? [],
      previousChallengeGuide: previousDirectChallenge?.guide ?? "",
      previousChallengeReading: previousDirectChallenge?.reading ?? "",
      progress,
      remainingSeconds,
      showFuriganaDisplay: stored.settings.showFuriganaDisplay,
      showFuriganaMarker: stored.settings.showFuriganaMarker,
      showHiraganaDisplay: stored.settings.showHiraganaDisplay,
      showHiraganaMarker: stored.settings.showHiraganaMarker,
      showKanjiDisplay: stored.settings.showKanjiDisplay,
      showKanjiMarker: stored.settings.showKanjiMarker,
      showKanjiInputProgress: stored.settings.showKanjiInputProgress,
      showHiraganaInputProgress: stored.settings.showHiraganaInputProgress,
      showRomajiMarker: stored.settings.showRomajiMarker,
      romajiMarkerMode: stored.settings.romajiMarkerMode,
      japaneseFontFamily: stored.settings.japaneseFontFamily,
      englishFontFamily: stored.settings.englishFontFamily,
      kanjiFontSize: stored.settings.kanjiFontSize,
      kanjiInputProgressFontSize: stored.settings.kanjiInputProgressFontSize,
      furiganaFontScale: stored.settings.furiganaFontScale,
      hiraganaFontSize: stored.settings.hiraganaFontSize,
      hiraganaInputProgressFontSize: stored.settings.hiraganaInputProgressFontSize,
      romajiFontSize: stored.settings.romajiFontSize,
      kanjiLineHeight: stored.settings.kanjiLineHeight,
      kanjiMarginBottom: stored.settings.kanjiMarginBottom,
      kanjiInputProgressLineHeight: stored.settings.kanjiInputProgressLineHeight,
      kanjiInputProgressMarginBottom: stored.settings.kanjiInputProgressMarginBottom,
      furiganaLineHeight: stored.settings.furiganaLineHeight,
      furiganaMarginBottom: stored.settings.furiganaMarginBottom,
      hiraganaLineHeight: stored.settings.hiraganaLineHeight,
      hiraganaMarginBottom: stored.settings.hiraganaMarginBottom,
      hiraganaInputProgressLineHeight: stored.settings.hiraganaInputProgressLineHeight,
      hiraganaInputProgressMarginBottom: stored.settings.hiraganaInputProgressMarginBottom,
      romajiLineHeight: stored.settings.romajiLineHeight,
      romajiMarginBottom: stored.settings.romajiMarginBottom,
      productionLongTextLineCount: stored.settings.productionLongTextLineCount,
      productionLongTextLineHeight: stored.settings.productionLongTextLineHeight,
      soundSettings: stored.settings,
      startedAt,
      stats,
      rankCalculationMode: stored.settings.rankCalculationMode,
      strictMistakeDisplayMode: stored.settings.strictMistakeDisplayMode,
      strictMistakeInput: stats.mistakeInput,
      topDisplayMetricIds: stored.settings.topDisplayMetricIds,
      enSpaceDisplay: stored.settings.enSpaceDisplay,
      theme: stored.settings.theme,
      visualStyle: stored.settings.visualStyle,
      typingLayoutMode: stored.settings.typingLayoutMode,
      onChangeTypingLayoutMode: (typingLayoutMode: AppSettings["typingLayoutMode"]) =>
        updateSettings({ typingLayoutMode }),
      onBackToModeSelect: returnToModeSelect,
      onImeInput: handleImeInput,
      onImeCompositionEnd: handleImeCompositionEnd,
      onImeCompositionStart: handleImeCompositionStart,
      onImeKeyDown: handleImeKeyDown,
      onPrepareSession: prepareSession,
      onPreventDirectTextInput: preventDirectTextInput,
      onResetSession: () => resetSession(),
    },
    bestPracticeScore: stored.bestPracticeScore,
    bestProductionScore: stored.bestProductionScore,
    metrics: visibleMetrics,
    stats,
    changeChallengeLanguage,
    retryChallengeLoad: () => {
      setChallengeLoadFailureKey(null);
      setChallengeLoadAttempt((attempt) => attempt + 1);
    },
    selectChallengeTheme,
    clearLocalData,
    selectMode,
    setProductionDuration,
    showModeSelect: () => setScreen("mode-select"),
    updateSettings,
  };
}
