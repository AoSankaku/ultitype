import {
  defaultTargetDisplayOrder,
  defaultTopDisplayMetricIds,
  initialSettings,
  initialStoredState,
  isEnglishFontFamily,
  isJapaneseFontFamily,
  storageKey,
  topDisplayMetricOptions,
} from "./constants";
import {
  modes,
  specialRomajiVariantOptions,
  standardRomajiVariantOptions,
  type RomajiInputPreset,
  type RomajiVariantSelection,
} from "@/src/lib/typing";
import { normalizeAppLanguage } from "./locale-codes";
import type { AppSettings, LocalDataClearScope, StoredSession, StoredState } from "./types";
import {
  getBrowserLocalStorage,
  removeLocalStorageItems,
  runWithLocalStorageLock,
  writeLocalStorageItem,
} from "./browser-storage";

let cachedStoredState: StoredState | null = null;
let hasUnpersistedStoredState = false;
const pendingStoredStateUpdates: Array<(current: StoredState) => StoredState> = [];
const storedStateListeners = new Set<(state: StoredState) => void>();

type LegacyAppSettings = Partial<AppSettings> & {
  furiganaFontSize?: number;
};

type StoredStateInput = Omit<Partial<StoredState>, "settings"> & {
  settings?: LegacyAppSettings;
};

export function getInitialStoredState() {
  return cachedStoredState ?? initialStoredState;
}

export function cacheStoredState(storedState: StoredState, persisted?: boolean) {
  cachedStoredState = storedState;
  if (persisted !== undefined) hasUnpersistedStoredState = !persisted;
}

export function subscribeStoredStateUpdates(listener: (state: StoredState) => void) {
  storedStateListeners.add(listener);
  return () => { storedStateListeners.delete(listener); };
}

export function publishStoredState(storedState: StoredState, persisted: boolean) {
  cacheStoredState(storedState, persisted);
  for (const listener of storedStateListeners) listener(storedState);
}

export function resetStoredStateCache() {
  cachedStoredState = null;
  hasUnpersistedStoredState = false;
  pendingStoredStateUpdates.length = 0;
}

export async function persistStoredStateUpdate(
  update: (current: StoredState) => StoredState,
): Promise<{ state: StoredState; persisted: boolean }> {
  function retainInMemory() {
    const state = update(getInitialStoredState());
    pendingStoredStateUpdates.push(update);
    publishStoredState(state, false);
    return { state, persisted: false };
  }

  const storage = getBrowserLocalStorage();
  if (!storage) return retainInMemory();

  const persist = () => {
    let raw: string | null;
    try {
      raw = storage.getItem(storageKey);
    } catch {
      return retainInMemory();
    }

    const state = update(applyPendingStoredStateUpdates(normalizeExternalStoredState(raw)));
    const persisted = writeLocalStorageItem(storageKey, JSON.stringify(state));
    if (persisted) {
      clearPendingStoredStateUpdates();
    } else {
      pendingStoredStateUpdates.push(update);
    }
    publishStoredState(state, persisted);
    return { state, persisted };
  };

  try {
    return await runWithLocalStorageLock(storageKey, persist);
  } catch {
    return retainInMemory();
  }
}

export function cacheExternalStoredState(storedState: StoredState) {
  const state = applyPendingStoredStateUpdates(storedState);
  cacheStoredState(state, pendingStoredStateUpdates.length === 0);
  return state;
}

export function clearPendingStoredStateUpdates() {
  pendingStoredStateUpdates.length = 0;
}

export function clearAllStoredData() {
  return runWithLocalStorageLock(storageKey, () => {
    clearPendingStoredStateUpdates();
    const removed = removeLocalStorageItems((key) => key.startsWith("ultitype:"));
    if (!removed) pendingStoredStateUpdates.push(() => initialStoredState);
    publishStoredState(initialStoredState, removed);
  });
}

export function applyPendingStoredStateUpdates(storedState: StoredState) {
  return pendingStoredStateUpdates.reduce(
    (state, update) => update(state),
    storedState,
  );
}

export function normalizeExternalStoredState(rawValue: string | null) {
  if (rawValue === null) {
    return initialStoredState;
  }

  try {
    return normalizeStoredState(JSON.parse(rawValue));
  } catch {
    return initialStoredState;
  }
}

export function createClearedStoredState(
  storedState: StoredState,
  scope: LocalDataClearScope,
): StoredState {
  if (scope === "settings") {
    return {
      ...storedState,
      settings: { ...initialSettings },
    };
  }

  const withoutUserData = {
    ...storedState,
    bestPracticeScore: 0,
    bestProductionScore: 0,
    sessions: [],
  };

  return scope === "all"
    ? {
        ...withoutUserData,
        settings: { ...initialSettings },
      }
    : withoutUserData;
}

export function normalizeAppSettings(settings: AppSettings): AppSettings {
  const showFuriganaDisplay = settings.showKanjiDisplay && settings.showFuriganaDisplay;

  return {
    ...settings,
    appLanguage: normalizeAppLanguage(settings.appLanguage),
    showFuriganaDisplay,
    showKanjiMarker: settings.showKanjiDisplay && settings.showKanjiMarker,
    showFuriganaMarker: showFuriganaDisplay && settings.showFuriganaMarker,
    showHiraganaMarker: settings.showHiraganaDisplay && settings.showHiraganaMarker,
    showKanjiInputProgress: settings.showKanjiDisplay && settings.showKanjiInputProgress,
    showHiraganaInputProgress:
      settings.showHiraganaDisplay && settings.showHiraganaInputProgress,
    romajiMarkerMode: normalizeRomajiMarkerMode(settings.romajiMarkerMode),
    romajiInputPreset: normalizeRomajiInputPreset(settings.romajiInputPreset),
    romajiInputSelections: normalizeRomajiSelections(
      settings.romajiInputSelections,
      standardRomajiVariantOptions,
    ) as AppSettings["romajiInputSelections"],
    specialRomajiInputSelections: normalizeRomajiSelections(
      settings.specialRomajiInputSelections,
      specialRomajiVariantOptions,
    ) as AppSettings["specialRomajiInputSelections"],
    sokuonInput: normalizeSokuonInput(settings.sokuonInput),
    japaneseFontFamily: normalizeJapaneseFontFamily(settings.japaneseFontFamily),
    englishFontFamily: normalizeEnglishFontFamily(settings.englishFontFamily),
    kanjiFontSize: normalizeFontSize(settings.kanjiFontSize, initialSettings.kanjiFontSize),
    kanjiInputProgressFontSize: normalizeFontSize(
      settings.kanjiInputProgressFontSize,
      initialSettings.kanjiInputProgressFontSize,
    ),
    furiganaFontScale: normalizeFontScale(
      settings.furiganaFontScale,
      initialSettings.furiganaFontScale,
    ),
    hiraganaFontSize: normalizeFontSize(
      settings.hiraganaFontSize,
      initialSettings.hiraganaFontSize,
    ),
    hiraganaInputProgressFontSize: normalizeFontSize(
      settings.hiraganaInputProgressFontSize,
      initialSettings.hiraganaInputProgressFontSize,
    ),
    romajiFontSize: normalizeFontSize(settings.romajiFontSize, initialSettings.romajiFontSize),
    kanjiLineHeight: normalizeLineHeight(settings.kanjiLineHeight, initialSettings.kanjiLineHeight),
    kanjiMarginBottom: normalizeSpacing(
      settings.kanjiMarginBottom,
      initialSettings.kanjiMarginBottom,
    ),
    kanjiInputProgressLineHeight: normalizeLineHeight(
      settings.kanjiInputProgressLineHeight,
      initialSettings.kanjiInputProgressLineHeight,
    ),
    kanjiInputProgressMarginBottom: normalizeSpacing(
      settings.kanjiInputProgressMarginBottom,
      initialSettings.kanjiInputProgressMarginBottom,
    ),
    furiganaLineHeight: normalizeLineHeight(
      settings.furiganaLineHeight,
      initialSettings.furiganaLineHeight,
    ),
    furiganaMarginBottom: normalizeSpacing(
      settings.furiganaMarginBottom,
      initialSettings.furiganaMarginBottom,
    ),
    hiraganaLineHeight: normalizeLineHeight(
      settings.hiraganaLineHeight,
      initialSettings.hiraganaLineHeight,
    ),
    hiraganaMarginBottom: normalizeSpacing(
      settings.hiraganaMarginBottom,
      initialSettings.hiraganaMarginBottom,
    ),
    hiraganaInputProgressLineHeight: normalizeLineHeight(
      settings.hiraganaInputProgressLineHeight,
      initialSettings.hiraganaInputProgressLineHeight,
    ),
    hiraganaInputProgressMarginBottom: normalizeSpacing(
      settings.hiraganaInputProgressMarginBottom,
      initialSettings.hiraganaInputProgressMarginBottom,
    ),
    romajiLineHeight: normalizeLineHeight(
      settings.romajiLineHeight,
      initialSettings.romajiLineHeight,
    ),
    romajiMarginBottom: normalizeSpacing(
      settings.romajiMarginBottom,
      initialSettings.romajiMarginBottom,
    ),
    productionLongTextLineCount: normalizeProductionLongTextLineCount(
      settings.productionLongTextLineCount,
      initialSettings.productionLongTextLineCount,
    ),
    productionLongTextLineHeight: normalizeLineHeight(
      settings.productionLongTextLineHeight,
      initialSettings.productionLongTextLineHeight,
    ),
    nextChallengePreviewLength: normalizePreviewLength(
      settings.nextChallengePreviewLength,
      initialSettings.nextChallengePreviewLength,
    ),
    nextChallengePreviewMode: normalizeNextChallengePreviewMode(
      settings.nextChallengePreviewMode,
    ),
    rankCalculationMode: normalizeRankCalculationMode(settings.rankCalculationMode),
    specialRomajiInputPreset: normalizeSpecialRomajiInputPreset(
      settings.specialRomajiInputPreset,
    ),
    topDisplayMetricIds: normalizeTopDisplayMetricIds(settings.topDisplayMetricIds),
    targetDisplayOrder: normalizeTargetDisplayOrder(settings.targetDisplayOrder),
    enSpaceDisplay: normalizeEnSpaceDisplay(settings.enSpaceDisplay),
    visualStyle: normalizeVisualStyle(settings.visualStyle),
    typingLayoutMode: normalizeTypingLayoutMode(settings.typingLayoutMode),
  };
}

export function normalizeStoredState(storedState: unknown) {
  const input =
    storedState !== null && typeof storedState === "object" && !Array.isArray(storedState)
      ? (storedState as StoredStateInput)
      : undefined;
  const storedSettings = input?.settings;
  const kanjiFontSize = storedSettings?.kanjiFontSize ?? initialSettings.kanjiFontSize;

  return {
    ...initialStoredState,
    ...input,
    bestPracticeScore: normalizeStoredScore(input?.bestPracticeScore),
    bestProductionScore: normalizeStoredScore(input?.bestProductionScore),
    sessions: normalizeStoredSessions(input?.sessions),
    settings: normalizeAppSettings({
      ...initialSettings,
      ...storedSettings,
      showKanjiDisplay:
        storedSettings?.showKanjiDisplay ?? initialSettings.showKanjiDisplay,
      showFuriganaDisplay:
        storedSettings?.showFuriganaDisplay ?? initialSettings.showFuriganaDisplay,
      showHiraganaDisplay:
        storedSettings?.showHiraganaDisplay ?? initialSettings.showHiraganaDisplay,
      showKanjiMarker:
        storedSettings?.showKanjiMarker ?? initialSettings.showKanjiMarker,
      showFuriganaMarker:
        storedSettings?.showFuriganaMarker ?? initialSettings.showFuriganaMarker,
      showHiraganaMarker:
        storedSettings?.showHiraganaMarker ?? initialSettings.showHiraganaMarker,
      showKanjiInputProgress:
        storedSettings?.showKanjiInputProgress ?? initialSettings.showKanjiInputProgress,
      showHiraganaInputProgress:
        storedSettings?.showHiraganaInputProgress ?? initialSettings.showHiraganaInputProgress,
      showRomajiMarker:
        storedSettings?.showRomajiMarker ?? initialSettings.showRomajiMarker,
      romajiMarkerMode:
        storedSettings?.romajiMarkerMode ?? initialSettings.romajiMarkerMode,
      romajiInputPreset:
        storedSettings?.romajiInputPreset ?? initialSettings.romajiInputPreset,
      romajiInputSelections: storedSettings?.romajiInputSelections ?? {},
      japaneseFontFamily:
        storedSettings?.japaneseFontFamily ?? initialSettings.japaneseFontFamily,
      englishFontFamily:
        storedSettings?.englishFontFamily ?? initialSettings.englishFontFamily,
      kanjiFontSize,
      kanjiInputProgressFontSize:
        storedSettings?.kanjiInputProgressFontSize ?? initialSettings.kanjiInputProgressFontSize,
      furiganaFontScale:
        storedSettings?.furiganaFontScale ??
        getLegacyFuriganaFontScale(storedSettings, kanjiFontSize) ??
        initialSettings.furiganaFontScale,
      hiraganaFontSize:
        storedSettings?.hiraganaFontSize ?? initialSettings.hiraganaFontSize,
      hiraganaInputProgressFontSize:
        storedSettings?.hiraganaInputProgressFontSize ??
        initialSettings.hiraganaInputProgressFontSize,
      romajiFontSize:
        storedSettings?.romajiFontSize ?? initialSettings.romajiFontSize,
      kanjiLineHeight:
        storedSettings?.kanjiLineHeight ?? initialSettings.kanjiLineHeight,
      kanjiMarginBottom:
        storedSettings?.kanjiMarginBottom ?? initialSettings.kanjiMarginBottom,
      kanjiInputProgressLineHeight:
        storedSettings?.kanjiInputProgressLineHeight ??
        initialSettings.kanjiInputProgressLineHeight,
      kanjiInputProgressMarginBottom:
        storedSettings?.kanjiInputProgressMarginBottom ??
        initialSettings.kanjiInputProgressMarginBottom,
      furiganaLineHeight:
        storedSettings?.furiganaLineHeight ?? initialSettings.furiganaLineHeight,
      furiganaMarginBottom:
        storedSettings?.furiganaMarginBottom ?? initialSettings.furiganaMarginBottom,
      hiraganaLineHeight:
        storedSettings?.hiraganaLineHeight ?? initialSettings.hiraganaLineHeight,
      hiraganaMarginBottom:
        storedSettings?.hiraganaMarginBottom ?? initialSettings.hiraganaMarginBottom,
      hiraganaInputProgressLineHeight:
        storedSettings?.hiraganaInputProgressLineHeight ??
        initialSettings.hiraganaInputProgressLineHeight,
      hiraganaInputProgressMarginBottom:
        storedSettings?.hiraganaInputProgressMarginBottom ??
        initialSettings.hiraganaInputProgressMarginBottom,
      romajiLineHeight:
        storedSettings?.romajiLineHeight ?? initialSettings.romajiLineHeight,
      romajiMarginBottom:
        storedSettings?.romajiMarginBottom ?? initialSettings.romajiMarginBottom,
      productionLongTextLineCount:
        storedSettings?.productionLongTextLineCount ??
        initialSettings.productionLongTextLineCount,
      productionLongTextLineHeight:
        storedSettings?.productionLongTextLineHeight ??
        initialSettings.productionLongTextLineHeight,
      strictMistakeDisplayMode:
        storedSettings?.strictMistakeDisplayMode ??
        initialSettings.strictMistakeDisplayMode,
      nextChallengePreviewLength:
        storedSettings?.nextChallengePreviewLength ??
        initialSettings.nextChallengePreviewLength,
      nextChallengePreviewMode:
        storedSettings?.nextChallengePreviewMode ??
        initialSettings.nextChallengePreviewMode,
      rankCalculationMode:
        storedSettings?.rankCalculationMode ?? initialSettings.rankCalculationMode,
      allowSplitSpecialYoon:
        storedSettings?.allowSplitSpecialYoon ??
        initialSettings.allowSplitSpecialYoon,
      specialRomajiInputPreset:
        storedSettings?.specialRomajiInputPreset ??
        (storedSettings?.allowSplitSpecialYoon ? "split" : initialSettings.specialRomajiInputPreset),
      specialRomajiInputSelections:
        storedSettings?.specialRomajiInputSelections ?? {},
      topDisplayMetricIds:
        storedSettings?.topDisplayMetricIds ?? [...defaultTopDisplayMetricIds],
      targetDisplayOrder:
        storedSettings?.targetDisplayOrder ?? [...defaultTargetDisplayOrder],
      enSpaceDisplay:
        storedSettings?.enSpaceDisplay ?? initialSettings.enSpaceDisplay,
      visualStyle:
        storedSettings?.visualStyle ?? initialSettings.visualStyle,
      typingLayoutMode:
        storedSettings?.typingLayoutMode ?? initialSettings.typingLayoutMode,
      consecutiveMistypeRetireCount:
        storedSettings?.consecutiveMistypeRetireCount ??
        initialSettings.consecutiveMistypeRetireCount,
      accuracyRetireBorderPercent:
        storedSettings?.accuracyRetireBorderPercent ??
        initialSettings.accuracyRetireBorderPercent,
      sokuonInput: normalizeSokuonInput(storedSettings?.sokuonInput),
    }),
  };
}

function isNonnegativeFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function normalizeStoredScore(value: unknown) {
  return isNonnegativeFiniteNumber(value) ? value : 0;
}

function isStoredSession(value: unknown): value is StoredSession {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const session = value as Record<string, unknown>;
  return (
    modes.some((mode) => mode.id === session.modeId) &&
    typeof session.rank === "string" && session.rank.trim().length > 0 &&
    isNonnegativeFiniteNumber(session.score) &&
    isNonnegativeFiniteNumber(session.accuracy) && session.accuracy <= 1 &&
    isNonnegativeFiniteNumber(session.keysPerSecond) &&
    typeof session.createdAt === "string" && Number.isFinite(Date.parse(session.createdAt)) &&
    (session.challengeLanguage === undefined ||
      session.challengeLanguage === "ja" || session.challengeLanguage === "en")
  );
}

function normalizeStoredSessions(value: unknown): StoredSession[] {
  return Array.isArray(value) ? value.filter(isStoredSession).slice(0, 8) : [];
}

function normalizeFontSize(value: number, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(48, Math.max(10, Math.round(value)));
}

function normalizeFontScale(value: number, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(1, Math.max(0.2, Math.round(value * 100) / 100));
}

function normalizeLineHeight(value: number, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(2.5, Math.max(0.8, Math.round(value * 100) / 100));
}

function normalizeSpacing(value: number, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(48, Math.max(0, Math.round(value)));
}

function normalizeProductionLongTextLineCount(value: number, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(12, Math.max(3, Math.round(value)));
}

function normalizePreviewLength(value: number, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(40, Math.max(0, Math.round(value)));
}

function normalizeNextChallengePreviewMode(value: AppSettings["nextChallengePreviewMode"]) {
  if (
    value === "none" ||
    value === "split-slide" ||
    value === "split-alternate" ||
    value === "center-scroll"
  ) {
    return value;
  }

  return initialSettings.nextChallengePreviewMode;
}

function normalizeRankCalculationMode(value: AppSettings["rankCalculationMode"]) {
  return value === "actual" || value === "projected"
    ? value
    : initialSettings.rankCalculationMode;
}

function normalizeRomajiMarkerMode(value: AppSettings["romajiMarkerMode"]) {
  return value === "token" || value === "character"
    ? value
    : initialSettings.romajiMarkerMode;
}

function normalizeRomajiInputPreset(value: unknown): RomajiInputPreset {
  return value === "hepburn" || value === "shortest" || value === "custom"
    ? value
    : initialSettings.romajiInputPreset;
}

function normalizeRomajiSelections(
  value: unknown,
  options: readonly { id: string; alternatives: readonly string[] }[],
): Record<string, RomajiVariantSelection> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const optionsById = new Map(options.map((option) => [option.id, option]));
  const selections: Record<string, RomajiVariantSelection> = {};
  for (const [id, rawSelection] of Object.entries(value)) {
    const option = optionsById.get(id);
    if (
      !option ||
      rawSelection === null ||
      typeof rawSelection !== "object" ||
      Array.isArray(rawSelection)
    ) {
      continue;
    }

    const selection = rawSelection as Partial<RomajiVariantSelection>;
    const accepted = Array.isArray(selection.accepted)
      ? selection.accepted.filter(
          (item): item is string =>
            typeof item === "string" && option.alternatives.includes(item),
        )
      : [];
    const preferred =
      typeof selection.preferred === "string" && option.alternatives.includes(selection.preferred)
        ? selection.preferred
        : accepted[0];

    if (!preferred) {
      continue;
    }

    selections[id] = {
      accepted: accepted.includes(preferred) ? accepted : [...accepted, preferred],
      preferred,
    };
  }

  return selections;
}

function normalizeSokuonInput(value: unknown): AppSettings["sokuonInput"] {
  const validIds = new Set(["ltsu", "xtsu", "ltu", "xtu"]);
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { ...initialSettings.sokuonInput };
  }

  const selection = value as Partial<AppSettings["sokuonInput"]>;
  const accepted = Array.isArray(selection.accepted)
    ? selection.accepted.filter(
        (item): item is AppSettings["sokuonInput"]["preferred"] =>
          typeof item === "string" && validIds.has(item),
      )
    : [];
  const preferred =
    typeof selection.preferred === "string" && validIds.has(selection.preferred)
      ? selection.preferred as AppSettings["sokuonInput"]["preferred"]
      : accepted[0];

  if (!preferred) {
    return { ...initialSettings.sokuonInput };
  }

  return {
    allowSplit: typeof selection.allowSplit === "boolean"
      ? selection.allowSplit
      : initialSettings.sokuonInput.allowSplit,
    accepted: accepted.includes(preferred) ? accepted : [...accepted, preferred],
    preferred,
  };
}

function normalizeJapaneseFontFamily(value: unknown) {
  if (value === "kosugi-maru") {
    return "noto-serif-jp";
  }

  return isJapaneseFontFamily(value) ? value : initialSettings.japaneseFontFamily;
}

function normalizeEnglishFontFamily(value: unknown) {
  return isEnglishFontFamily(value) ? value : initialSettings.englishFontFamily;
}

function normalizeSpecialRomajiInputPreset(value: AppSettings["specialRomajiInputPreset"]) {
  return value === "split" || value === "integrated" || value === "custom"
    ? value
    : initialSettings.specialRomajiInputPreset;
}

function normalizeEnSpaceDisplay(value: AppSettings["enSpaceDisplay"]) {
  return value === "glyph" || value === "underscore" || value === "box"
    ? value
    : initialSettings.enSpaceDisplay;
}

function normalizeVisualStyle(value: AppSettings["visualStyle"]) {
  return value === "chronograph" || value === "editorial" || value === "monolith"
    ? value
    : initialSettings.visualStyle;
}

function normalizeTypingLayoutMode(value: AppSettings["typingLayoutMode"]) {
  return value === "focus" || value === "telemetry"
    ? value
    : initialSettings.typingLayoutMode;
}

function getLegacyFuriganaFontScale(settings: LegacyAppSettings | undefined, kanjiFontSize: number) {
  const legacyFontSize = settings?.furiganaFontSize;

  if (!Number.isFinite(legacyFontSize) || legacyFontSize === undefined || kanjiFontSize <= 0) {
    return null;
  }

  return legacyFontSize / kanjiFontSize;
}

function normalizeTopDisplayMetricIds(value: AppSettings["topDisplayMetricIds"]) {
  if (!Array.isArray(value)) {
    return [...defaultTopDisplayMetricIds];
  }

  const validIds = new Set(topDisplayMetricOptions.map((option) => option.id));
  return value.filter((id) => validIds.has(id));
}

function normalizeTargetDisplayOrder(value: AppSettings["targetDisplayOrder"]) {
  if (!Array.isArray(value)) {
    return [...defaultTargetDisplayOrder];
  }

  const validIds = new Set(defaultTargetDisplayOrder);
  const orderedIds = value.filter(
    (id, index, order) => validIds.has(id) && order.indexOf(id) === index,
  );

  return [
    ...orderedIds,
    ...defaultTargetDisplayOrder.filter((id) => !orderedIds.includes(id)),
  ];
}

export function readStoredState(
  storage: Pick<Storage, "getItem" | "removeItem"> | null,
): StoredState {
  // A readable but stale value must not overwrite edits whose last write failed.
  if (hasUnpersistedStoredState && cachedStoredState) return cachedStoredState;
  if (!storage) return getInitialStoredState();
  let raw: string | null;
  try {
    raw = storage.getItem(storageKey);
  } catch {
    return getInitialStoredState();
  }
  return normalizeExternalStoredState(raw);
}
