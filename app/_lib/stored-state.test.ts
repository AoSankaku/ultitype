import { describe, expect, test } from "bun:test";
import { initialStoredState } from "./constants";
import { createRomajiInputTarget } from "@/src/lib/typing";
import { appLanguageCodes } from "./locale-codes";
import {
  cacheStoredState,
  createClearedStoredState,
  getInitialStoredState,
  normalizeStoredState,
  persistStoredStateUpdate,
  readStoredState,
  resetStoredStateCache,
} from "./stored-state";

describe("stored state persistence", () => {
  const validSession = {
    modeId: "practice-accuracy" as const,
    score: 1200,
    rank: "F1",
    accuracy: 0.98,
    keysPerSecond: 4.2,
    createdAt: "2026-07-05T00:00:00.000Z",
  };

  test("recovers malformed session collections without losing valid settings", () => {
    for (const sessions of [null, {}, "invalid", 42]) {
      const stored = normalizeStoredState({ sessions, settings: { theme: "light" } });
      expect(stored.sessions).toEqual([]);
      expect(stored.settings.theme).toBe("light");
    }
  });

  test("persists a valid app language and defaults invalid values to Japanese", () => {
    for (const code of appLanguageCodes) {
      expect(normalizeStoredState({ settings: { appLanguage: code } }).settings.appLanguage).toBe(code);
    }
    expect(
      normalizeStoredState({ settings: { ...initialStoredState.settings, appLanguage: "xx" as never } })
        .settings.appLanguage,
    ).toBe("ja");
  });

  test("recovers malformed saved romaji selections before creating a target", () => {
    const stored = normalizeStoredState({
      settings: {
        romajiInputPreset: "custom",
        romajiInputSelections: { shi: { preferred: "shi" } },
        specialRomajiInputPreset: "custom",
        specialRomajiInputSelections: { ye: { accepted: null, preferred: "invalid" } },
        sokuonInput: { accepted: null, preferred: "invalid", allowSplit: "yes" },
      },
    });

    expect(() => createRomajiInputTarget("shi", {
      preset: stored.settings.romajiInputPreset,
      selections: stored.settings.romajiInputSelections,
      allowSplitYoon: stored.settings.allowSplitYoon,
      specialPreset: stored.settings.specialRomajiInputPreset,
      specialSelections: stored.settings.specialRomajiInputSelections,
      sokuon: stored.settings.sokuonInput,
    })).not.toThrow();
    expect(stored.settings.romajiInputSelections.shi).toEqual({
      accepted: ["shi"],
      preferred: "shi",
    });
    expect(stored.settings.specialRomajiInputSelections).toEqual({});
    expect(stored.settings.sokuonInput).toEqual(initialStoredState.settings.sokuonInput);
  });

  test("drops invalid history records while preserving valid and legacy sessions", () => {
    const invalidRecords = [
      null, [], "invalid", {},
      ...Object.entries({
        modeId: "unknown-mode", rank: null, score: "1200", accuracy: 2,
        keysPerSecond: -1, createdAt: "not-a-date", challengeLanguage: "fr",
      }).map(([key, value]) => ({ ...validSession, [key]: value })),
      { ...validSession, score: Number.NaN },
      { ...validSession, keysPerSecond: Number.POSITIVE_INFINITY },
    ];
    const englishSession = { ...validSession, challengeLanguage: "en" };
    expect(normalizeStoredState({
      sessions: [validSession, ...invalidRecords, englishSession],
    }).sessions).toEqual([validSession, englishSession]);
  });

  test("bounds loaded history to the eight recent sessions", () => {
    const sessions = Array.from({ length: 12 }, (_, index) => ({
      ...validSession, score: 1200 + index,
    }));
    expect(normalizeStoredState({ sessions }).sessions).toEqual(sessions.slice(0, 8));
  });

  test("recovers invalid best scores instead of propagating invalid metrics", () => {
    for (const value of [null, "1200", -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const stored = normalizeStoredState({ bestPracticeScore: value, bestProductionScore: value });
      expect(stored.bestPracticeScore).toBe(0);
      expect(stored.bestProductionScore).toBe(0);
    }
    expect(normalizeStoredState({ bestPracticeScore: 6000 }).bestPracticeScore).toBe(6000);
  });

  test("keeps cached results if reading storage fails without deleting stored data", () => {
    const cached = { ...initialStoredState, bestPracticeScore: 6000 };
    cacheStoredState(cached);
    let removed = false;
    try {
      expect(readStoredState({
        getItem() { throw new Error("unavailable"); },
        removeItem() { removed = true; },
      })).toEqual(cached);
      expect(removed).toBe(false);
    } finally {
      resetStoredStateCache();
    }
  });

  test("uses defaults for corrupt JSON without removing the storage key", () => {
    let removed = false;
    expect(readStoredState({
      getItem: () => "{invalid-json",
      removeItem() { removed = true; },
    })).toEqual(initialStoredState);
    expect(removed).toBe(false);
  });

  test("prefers unsaved in-memory changes over stale readable storage after navigation", () => {
    const latest = { ...initialStoredState, bestPracticeScore: 7000 };
    const older = { ...initialStoredState, bestPracticeScore: 6000 };
    try {
      cacheStoredState(latest, false);
      expect(readStoredState({
        getItem: () => JSON.stringify(older), removeItem: () => undefined,
      })).toEqual(latest);
      // A hydration cache update must not mark still-unsaved data as persisted.
      cacheStoredState(getInitialStoredState());
      expect(readStoredState({
        getItem: () => JSON.stringify(older), removeItem: () => undefined,
      })).toEqual(latest);
      cacheStoredState(latest, true);
      expect(readStoredState({
        getItem: () => JSON.stringify(older), removeItem: () => undefined,
      })).toEqual(older);
    } finally { resetStoredStateCache(); }
  });

  test("falls back to the initial state for non-object storage data", () => {
    expect(normalizeStoredState(null)).toEqual(initialStoredState);
    expect(normalizeStoredState("invalid")).toEqual(initialStoredState);
    expect(normalizeStoredState([])).toEqual(initialStoredState);
  });

  test("reuses the last loaded state while the next route hydrates storage", () => {
    resetStoredStateCache();

    const loadedState = {
      ...initialStoredState,
      bestPracticeScore: 1200,
      bestProductionScore: 2400,
    };

    cacheStoredState(loadedState);

    expect(getInitialStoredState()).toEqual(loadedState);
  });

  test("applies a stored-state update to the latest value instead of a stale snapshot", async () => {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    const values = new Map<string, string>([[
      "ultitype:v0",
      JSON.stringify({
        ...initialStoredState,
        bestPracticeScore: 8800,
        sessions: [validSession],
      }),
    ]]);
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => values.get(key) ?? null,
          setItem: (key: string, value: string) => values.set(key, value),
          removeItem: (key: string) => values.delete(key),
        },
      },
    });

    try {
      const result = await persistStoredStateUpdate((current) => ({
        ...current,
        settings: { ...current.settings, soundVolume: 0.2 },
      }));
      expect(result.persisted).toBe(true);
      expect(result.state.bestPracticeScore).toBe(8800);
      expect(result.state.sessions).toEqual([validSession]);
      expect(result.state.settings.soundVolume).toBe(0.2);
      expect(JSON.parse(values.get("ultitype:v0")!).bestPracticeScore).toBe(8800);
    } finally {
      resetStoredStateCache();
      if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
      else Reflect.deleteProperty(globalThis, "window");
    }
  });

  test("retains each result once while storage is unreadable and recovers malformed JSON", async () => {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    let raw = "{malformed";
    let state: "blocked" | "unreadable" | "available" = "blocked";
    const storage = {
      getItem: () => {
        if (state === "unreadable") throw new Error("Read blocked");
        return raw;
      },
      setItem: (_key: string, value: string) => { raw = value; },
    };
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        get localStorage() {
          if (state === "blocked") throw new Error("Storage blocked");
          return storage;
        },
      },
    });

    try {
      const append = (current: typeof initialStoredState) => ({ ...current, sessions: [validSession, ...current.sessions] });
      expect((await persistStoredStateUpdate(append)).state.sessions).toHaveLength(1);
      state = "unreadable";
      expect((await persistStoredStateUpdate(append)).state.sessions).toHaveLength(2);
      state = "available";
      const { persisted } = await persistStoredStateUpdate(append);
      expect(persisted).toBe(true);
      expect(JSON.parse(raw).sessions).toHaveLength(3);
    } finally {
      resetStoredStateCache();
      if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
      else Reflect.deleteProperty(globalThis, "window");
    }
  });

  test("reapplies a failed in-memory update to the latest storage snapshot on retry", async () => {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const latestState = {
      ...initialStoredState,
      bestPracticeScore: 8800,
      sessions: [validSession],
    };
    const values = new Map<string, string>([["ultitype:v0", JSON.stringify(latestState)]]);
    let failNextWrite = true;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => values.get(key) ?? null,
          setItem: (key: string, value: string) => {
            if (failNextWrite) {
              failNextWrite = false;
              throw new DOMException("Full", "QuotaExceededError");
            }
            values.set(key, value);
          },
          removeItem: (key: string) => values.delete(key),
        },
      },
    });
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { locks: { request: () => Promise.reject(new Error("lock unavailable")) } },
    });

    try {
      const updateSound = (current: typeof initialStoredState) => ({
        ...current,
        settings: { ...current.settings, soundVolume: 0.2 },
      });
      const failed = await persistStoredStateUpdate(updateSound);
      expect(failed.persisted).toBe(false);
      expect(failed.state.settings.soundVolume).toBe(0.2);

      const retried = await persistStoredStateUpdate((current) => ({
        ...current,
        bestProductionScore: 4200,
      }));
      expect(retried.persisted).toBe(true);
      expect(retried.state.settings.soundVolume).toBe(0.2);
      expect(retried.state.bestPracticeScore).toBe(8800);
      expect(retried.state.bestProductionScore).toBe(4200);
      expect(retried.state.sessions).toEqual([validSession]);
    } finally {
      resetStoredStateCache();
      if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
      else Reflect.deleteProperty(globalThis, "window");
      if (previousNavigator) Object.defineProperty(globalThis, "navigator", previousNavigator);
      else Reflect.deleteProperty(globalThis, "navigator");
    }
  });

  test("clears only user data while preserving settings", () => {
    const stored = {
      ...initialStoredState,
      bestPracticeScore: 1200,
      bestProductionScore: 2400,
      sessions: [
        {
          modeId: "practice-accuracy" as const,
          challengeLanguage: "ja" as const,
          score: 1200,
          rank: "A0",
          accuracy: 0.98,
          keysPerSecond: 4.2,
          createdAt: "2026-07-05T00:00:00.000Z",
        },
      ],
      settings: {
        ...initialStoredState.settings,
        theme: "light" as const,
        soundVolume: 0.25,
      },
    };

    expect(createClearedStoredState(stored, "user-data")).toEqual({
      ...stored,
      bestPracticeScore: 0,
      bestProductionScore: 0,
      sessions: [],
    });
  });

  test("resets only settings while preserving user data", () => {
    const stored = {
      ...initialStoredState,
      bestPracticeScore: 1200,
      bestProductionScore: 2400,
      sessions: [
        {
          modeId: "practice-accuracy" as const,
          challengeLanguage: "ja" as const,
          score: 1200,
          rank: "A0",
          accuracy: 0.98,
          keysPerSecond: 4.2,
          createdAt: "2026-07-05T00:00:00.000Z",
        },
      ],
      settings: {
        ...initialStoredState.settings,
        theme: "light" as const,
        soundVolume: 0.25,
      },
    };

    expect(createClearedStoredState(stored, "settings")).toEqual({
      ...stored,
      settings: initialStoredState.settings,
    });
  });

  test("clears user data and resets settings together", () => {
    const stored = {
      ...initialStoredState,
      bestPracticeScore: 1200,
      bestProductionScore: 2400,
      sessions: [
        {
          modeId: "practice-accuracy" as const,
          challengeLanguage: "ja" as const,
          score: 1200,
          rank: "A0",
          accuracy: 0.98,
          keysPerSecond: 4.2,
          createdAt: "2026-07-05T00:00:00.000Z",
        },
      ],
      settings: {
        ...initialStoredState.settings,
        theme: "light" as const,
        soundVolume: 0.25,
      },
    };

    expect(createClearedStoredState(stored, "all")).toEqual(initialStoredState);
  });

  test("fills the strict mistake display setting when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        strictMistakeDisplayMode: undefined,
      },
    });

    expect(stored.settings.strictMistakeDisplayMode).toBe("overwrite");
  });

  test("fills the rank calculation mode when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        rankCalculationMode: undefined,
      },
    });

    expect(stored.settings.rankCalculationMode).toBe("projected");
  });

  test("keeps the actual rank calculation mode from stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        rankCalculationMode: "actual",
      },
    });

    expect(stored.settings.rankCalculationMode).toBe("actual");
  });

  test("fills top display metrics when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        topDisplayMetricIds: undefined,
      },
    });

    expect(stored.settings.topDisplayMetricIds).toEqual([
      "remainingTime",
      "keysPerSecond",
      "kanaCharactersPerSecond",
      "promptCharactersPerSecond",
      "accuracy",
      "mistakes",
      "physicalKeystrokes",
      "completedPrompts",
    ]);
  });

  test("fills and validates the English space display setting", () => {
    const migrated = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        enSpaceDisplay: undefined,
      },
    });
    const normalized = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        enSpaceDisplay: "invalid" as typeof initialStoredState.settings.enSpaceDisplay,
      },
    });
    const underscore = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        enSpaceDisplay: "underscore",
      },
    });
    const box = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        enSpaceDisplay: "box",
      },
    });

    expect(migrated.settings.enSpaceDisplay).toBe("glyph");
    expect(normalized.settings.enSpaceDisplay).toBe("glyph");
    expect(underscore.settings.enSpaceDisplay).toBe("underscore");
    expect(box.settings.enSpaceDisplay).toBe("box");
  });

  test("keeps an explicitly empty top display metric selection", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        topDisplayMetricIds: [],
      },
    });

    expect(stored.settings.topDisplayMetricIds).toEqual([]);
  });

  test("fills and validates the target display order when loading stored state", () => {
    const migrated = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        targetDisplayOrder: undefined,
      },
    });
    const normalized = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        targetDisplayOrder: [
          "romaji",
          "kanji",
          "romaji",
          "unknown",
          "hiraganaInputProgress",
        ] as typeof initialStoredState.settings.targetDisplayOrder,
      },
    });

    expect(migrated.settings.targetDisplayOrder).toEqual([
      "kanji",
      "kanjiInputProgress",
      "hiragana",
      "hiraganaInputProgress",
      "romaji",
    ]);
    expect(normalized.settings.targetDisplayOrder).toEqual([
      "romaji",
      "kanji",
      "hiraganaInputProgress",
      "kanjiInputProgress",
      "hiragana",
    ]);
  });

  test("fills input screen visibility settings when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        showKanjiDisplay: undefined,
        showFuriganaDisplay: undefined,
        showHiraganaDisplay: undefined,
      },
    });

    expect(stored.settings.showKanjiDisplay).toBe(true);
    expect(stored.settings.showFuriganaDisplay).toBe(true);
    expect(stored.settings.showHiraganaDisplay).toBe(true);
  });

  test("fills marker visibility settings when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        showKanjiMarker: undefined,
        showFuriganaMarker: undefined,
        showHiraganaMarker: undefined,
        showRomajiMarker: undefined,
        showKanjiInputProgress: undefined,
        showHiraganaInputProgress: undefined,
      },
    });

    expect(stored.settings.showKanjiMarker).toBe(false);
    expect(stored.settings.showFuriganaMarker).toBe(false);
    expect(stored.settings.showHiraganaMarker).toBe(true);
    expect(stored.settings.showRomajiMarker).toBe(true);
    expect(stored.settings.showKanjiInputProgress).toBe(false);
    expect(stored.settings.showHiraganaInputProgress).toBe(false);
  });

  test("fills the romaji marker mode when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        romajiMarkerMode: undefined,
      },
    });

    expect(stored.settings.romajiMarkerMode).toBe("character");
  });

  test("keeps the token romaji marker mode from stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        romajiMarkerMode: "token",
      },
    });

    expect(stored.settings.romajiMarkerMode).toBe("token");
  });

  test("fills special split yoon setting when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        allowSplitSpecialYoon: undefined,
        specialRomajiInputPreset: undefined,
        specialRomajiInputSelections: undefined,
      },
    });

    expect(stored.settings.allowSplitYoon).toBe(true);
    expect(stored.settings.allowSplitSpecialYoon).toBe(false);
    expect(stored.settings.specialRomajiInputPreset).toBe("integrated");
    expect(stored.settings.specialRomajiInputSelections).toEqual({});
  });

  test("migrates legacy special split yoon setting to the split special romaji preset", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        allowSplitSpecialYoon: true,
        specialRomajiInputPreset: undefined,
      },
    });

    expect(stored.settings.specialRomajiInputPreset).toBe("split");
  });

  test("fills input screen font sizes when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        kanjiFontSize: undefined,
        kanjiInputProgressFontSize: undefined,
        furiganaFontScale: undefined,
        hiraganaFontSize: undefined,
        hiraganaInputProgressFontSize: undefined,
        romajiFontSize: undefined,
      },
    });

    expect(stored.settings.kanjiFontSize).toBe(32);
    expect(stored.settings.kanjiInputProgressFontSize).toBe(24);
    expect(stored.settings.furiganaFontScale).toBe(0.42);
    expect(stored.settings.hiraganaFontSize).toBe(24);
    expect(stored.settings.hiraganaInputProgressFontSize).toBe(20);
    expect(stored.settings.romajiFontSize).toBe(20);
  });

  test("fills and validates input screen font families when loading stored state", () => {
    const migrated = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        englishFontFamily: undefined,
        japaneseFontFamily: undefined,
      },
    });
    const valid = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        englishFontFamily: "source-code-pro",
        japaneseFontFamily: "noto-serif-jp",
      },
    });
    const invalid = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        englishFontFamily: "comic-sans",
        japaneseFontFamily: "invalid-font",
      },
    });
    const legacyKosugi = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        japaneseFontFamily: "kosugi-maru",
      },
    });

    expect(migrated.settings.japaneseFontFamily).toBe("noto-sans-jp");
    expect(migrated.settings.englishFontFamily).toBe("inter");
    expect(valid.settings.japaneseFontFamily).toBe("noto-serif-jp");
    expect(valid.settings.englishFontFamily).toBe("source-code-pro");
    expect(invalid.settings.japaneseFontFamily).toBe("noto-sans-jp");
    expect(invalid.settings.englishFontFamily).toBe("inter");
    expect(legacyKosugi.settings.japaneseFontFamily).toBe("noto-serif-jp");
  });

  test("migrates legacy furigana pixel font size into a kanji-relative scale", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        kanjiFontSize: 40,
        furiganaFontScale: undefined,
        furiganaFontSize: 16,
      },
    });

    expect(stored.settings.furiganaFontScale).toBe(0.4);
  });

  test("fills input screen line heights and bottom spacing when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        kanjiLineHeight: undefined,
        kanjiMarginBottom: undefined,
        kanjiInputProgressLineHeight: undefined,
        kanjiInputProgressMarginBottom: undefined,
        furiganaLineHeight: undefined,
        furiganaMarginBottom: undefined,
        hiraganaLineHeight: undefined,
        hiraganaMarginBottom: undefined,
        hiraganaInputProgressLineHeight: undefined,
        hiraganaInputProgressMarginBottom: undefined,
        romajiLineHeight: undefined,
        romajiMarginBottom: undefined,
      },
    });

    expect(stored.settings.kanjiLineHeight).toBe(1.45);
    expect(stored.settings.kanjiMarginBottom).toBe(6);
    expect(stored.settings.kanjiInputProgressLineHeight).toBe(1.3);
    expect(stored.settings.kanjiInputProgressMarginBottom).toBe(0);
    expect(stored.settings.furiganaLineHeight).toBe(1.1);
    expect(stored.settings.furiganaMarginBottom).toBe(0);
    expect(stored.settings.hiraganaLineHeight).toBe(1.4);
    expect(stored.settings.hiraganaMarginBottom).toBe(10);
    expect(stored.settings.hiraganaInputProgressLineHeight).toBe(1.3);
    expect(stored.settings.hiraganaInputProgressMarginBottom).toBe(0);
    expect(stored.settings.romajiLineHeight).toBe(1.45);
    expect(stored.settings.romajiMarginBottom).toBe(0);
  });

  test("fills and clamps the production long text line count when loading stored state", () => {
    const migrated = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        productionLongTextLineCount: undefined,
      },
    });
    const clampedLow = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        productionLongTextLineCount: 1,
      },
    });
    const clampedHigh = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        productionLongTextLineCount: 99,
      },
    });

    expect(migrated.settings.productionLongTextLineCount).toBe(5);
    expect(clampedLow.settings.productionLongTextLineCount).toBe(3);
    expect(clampedHigh.settings.productionLongTextLineCount).toBe(12);
  });

  test("fills and clamps the production long text line height when loading stored state", () => {
    const migrated = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        productionLongTextLineHeight: undefined,
      },
    });
    const preserved = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        productionLongTextLineHeight: 2.3,
      },
    });
    const clampedLow = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        productionLongTextLineHeight: 0.1,
      },
    });
    const clampedHigh = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        productionLongTextLineHeight: 9,
      },
    });

    expect(migrated.settings.productionLongTextLineHeight).toBe(2.1);
    expect(preserved.settings.productionLongTextLineHeight).toBe(2.3);
    expect(clampedLow.settings.productionLongTextLineHeight).toBe(0.8);
    expect(clampedHigh.settings.productionLongTextLineHeight).toBe(2.5);
  });

  test("turns furigana display off when kanji display is off in stored settings", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        showKanjiDisplay: false,
        showFuriganaDisplay: true,
      },
    });

    expect(stored.settings.showKanjiDisplay).toBe(false);
    expect(stored.settings.showFuriganaDisplay).toBe(false);
  });

  test("turns markers off when their display targets are hidden in stored settings", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        showFuriganaDisplay: false,
        showFuriganaMarker: true,
        showHiraganaDisplay: false,
        showHiraganaMarker: true,
        showHiraganaInputProgress: true,
        showKanjiDisplay: false,
        showKanjiMarker: true,
        showKanjiInputProgress: true,
        showRomajiMarker: true,
      },
    });

    expect(stored.settings.showKanjiMarker).toBe(false);
    expect(stored.settings.showFuriganaMarker).toBe(false);
    expect(stored.settings.showHiraganaMarker).toBe(false);
    expect(stored.settings.showKanjiInputProgress).toBe(false);
    expect(stored.settings.showHiraganaInputProgress).toBe(false);
    expect(stored.settings.showRomajiMarker).toBe(true);
  });

  test("fills auto retire performance settings when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        consecutiveMistypeRetireCount: undefined,
        accuracyRetireBorderPercent: undefined,
      },
    });

    expect(stored.settings.consecutiveMistypeRetireCount).toBe(0);
    expect(stored.settings.accuracyRetireBorderPercent).toBe(0);
  });

  test("fills the next challenge preview length when loading older stored state", () => {
    const stored = normalizeStoredState({
      settings: {
        ...initialStoredState.settings,
        nextChallengePreviewLength: undefined,
        nextChallengePreviewMode: undefined,
      },
    });

    expect(stored.settings.nextChallengePreviewLength).toBe(8);
    expect(stored.settings.nextChallengePreviewMode).toBe("split-slide");
  });
});
