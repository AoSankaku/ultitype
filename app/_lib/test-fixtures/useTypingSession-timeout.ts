import { mock } from "bun:test";
import type { UseTypingSessionOptions } from "../useTypingSession";

type HookSlot = {
  value?: unknown;
  deps?: readonly unknown[];
  cleanup?: (() => void) | void;
};

const scenario = process.argv[2] ?? "plain";
const hookSlots: HookSlot[] = [];
let hookIndex = 0;
let pendingEffects: Array<{
  index: number;
  effect: () => void | (() => void);
  previousCleanup?: (() => void) | void;
}> = [];
let stateChanged = false;

function dependenciesChanged(previous: readonly unknown[] | undefined, next: readonly unknown[]) {
  return !previous || previous.length !== next.length || next.some((value, index) => value !== previous[index]);
}

function useState<T>(initialValue: T | (() => T)) {
  const index = hookIndex++;
  const slot = (hookSlots[index] ??= {
    value: typeof initialValue === "function" ? (initialValue as () => T)() : initialValue,
  });

  return [
    slot.value as T,
    (nextValue: T | ((previous: T) => T)) => {
      const previousValue = slot.value as T;
      slot.value = typeof nextValue === "function"
        ? (nextValue as (previous: T) => T)(previousValue)
        : nextValue;
      stateChanged = true;
    },
  ] as const;
}

function useRef<T>(initialValue: T) {
  const index = hookIndex++;
  const slot = (hookSlots[index] ??= { value: { current: initialValue } });
  return slot.value as { current: T };
}

function useMemo<T>(factory: () => T, deps: readonly unknown[] = []) {
  const index = hookIndex++;
  const slot = hookSlots[index] ??= {};
  if (!slot.deps || dependenciesChanged(slot.deps, deps)) {
    slot.value = factory();
    slot.deps = deps;
  }
  return slot.value as T;
}

function useEffect(effect: () => void | (() => void), deps?: readonly unknown[]) {
  const index = hookIndex++;
  const slot = hookSlots[index] ??= {};
  if (!deps || !slot.deps || dependenciesChanged(slot.deps, deps)) {
    pendingEffects.push({ index, effect, previousCleanup: slot.cleanup });
    slot.deps = deps;
  }
}

mock.module("react", () => ({
  useCallback: <T extends (...args: never[]) => unknown>(callback: T, deps: readonly unknown[]) =>
    useMemo(() => callback, deps),
  useEffect,
  useMemo,
  useRef,
  useState,
}));

let clock = scenario.startsWith("theme-")
  ? Date.parse("2026-10-26T05:50:00+09:00")
  : 1_000_000;
Date.now = () => clock;

const localStorageValues = new Map<string, string>();
const localStorage = {
  get length() {
    return localStorageValues.size;
  },
  clear: () => localStorageValues.clear(),
  getItem: (key: string) => localStorageValues.get(key) ?? null,
  key: (index: number) => [...localStorageValues.keys()][index] ?? null,
  removeItem: (key: string) => localStorageValues.delete(key),
  setItem: (key: string, value: string) => localStorageValues.set(key, value),
};

const intervalCallbacks = new Map<number, () => void>();
const eventListeners = new Map<string, Set<(event: any) => void>>();
const documentListeners = new Map<string, Set<(event: any) => void>>();
let nextTimerId = 1;
const windowMock = {
  localStorage,
  setInterval: (callback: () => void) => {
    const id = nextTimerId++;
    intervalCallbacks.set(id, callback);
    return id;
  },
  clearInterval: (id: number) => intervalCallbacks.delete(id),
  setTimeout: (callback: () => void) => {
    const id = nextTimerId++;
    return id;
  },
  clearTimeout: (_id: number) => undefined,
  addEventListener: (type: string, listener: (event: any) => void) => {
    const listeners = eventListeners.get(type) ?? new Set();
    listeners.add(listener);
    eventListeners.set(type, listeners);
  },
  removeEventListener: (type: string, listener: (event: any) => void) => {
    eventListeners.get(type)?.delete(listener);
  },
  requestAnimationFrame: (callback: () => void) => callback(),
};

Object.defineProperty(globalThis, "window", { configurable: true, value: windowMock });
const documentMock = {
  documentElement: { dataset: {} },
  visibilityState: "visible",
  activeElement: null as unknown,
  addEventListener: (type: string, listener: (event: any) => void) => {
    const listeners = documentListeners.get(type) ?? new Set();
    listeners.add(listener);
    documentListeners.set(type, listeners);
  },
  removeEventListener: (type: string, listener: (event: any) => void) => {
    documentListeners.get(type)?.delete(listener);
  },
};
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: documentMock,
});

const [
  { storageKey, initialStoredState },
  { calculateCurrentImeMetricDeltas, useTypingSession },
  { getChallengeTheme },
  { getDirectChallenges },
] = await Promise.all([
  import("../constants"),
  import("../useTypingSession"),
  import("@/src/lib/challenge-themes"),
  import("../challenge-utils"),
]);
const isCompositionScenario = scenario === "composition-japanese" || scenario === "composition-empty";
const isImeRetireScenario = scenario === "retire-ime";
const isDirectScenario = scenario.startsWith("retire-direct") || scenario === "timeout-race" || scenario === "direct-ime-recovery";
const isCenterScrollScenario = scenario === "center-scroll-context";
const challengeLanguage = scenario === "plain" || isDirectScenario || scenario === "language-settings" || isCenterScrollScenario ? "en" : "ja";
const initialModeId = isCenterScrollScenario ? "practice-accuracy" : isDirectScenario ? "production-ime-off" : "production-ime-on";
localStorage.setItem(storageKey, JSON.stringify({
  ...initialStoredState,
  bestPracticeScore: 6000,
  settings: {
    ...initialStoredState.settings,
    idleRetireSeconds: scenario === "timeout-race" ? 300 : 0,
    nextChallengePreviewMode: isCenterScrollScenario
      ? "center-scroll"
      : initialStoredState.settings.nextChallengePreviewMode,
  },
}));

const sessionOptions: UseTypingSessionOptions = {
  initialChallengeLanguage: challengeLanguage as "ja" | "en",
  initialModeId,
  initialProductionDuration: 300 as const,
  initialScreen: (scenario.startsWith("theme-") && scenario !== "theme-rollover") || scenario === "language-settings"
    ? "mode-select" as const
    : "typing" as const,
};
const themeStorageKey = "ultitype:challenge-theme";
if (scenario === "theme-override" || scenario === "theme-override-blocked" || scenario === "theme-auto-override") {
  localStorage.setItem(themeStorageKey, "fish-types");
} else if (scenario === "theme-production-override") {
  localStorage.setItem(themeStorageKey, "fish-types");
}
if (process.env.ULTITYPE_TEST_STORAGE_FAILURE === "quota") {
  localStorage.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
} else if (process.env.ULTITYPE_TEST_STORAGE_FAILURE === "delete") {
  localStorage.removeItem = () => { throw new DOMException("Denied", "SecurityError"); };
} else if (process.env.ULTITYPE_TEST_STORAGE_FAILURE === "blocked") {
  Object.defineProperty(windowMock, "localStorage", {
    configurable: true,
    get() { throw new DOMException("Denied", "SecurityError"); },
  });
}

function renderUntilStable(hook: () => unknown) {
  let result: unknown;
  for (let pass = 0; pass < 30; pass += 1) {
    stateChanged = false;
    hookIndex = 0;
    pendingEffects = [];
    result = hook();
    const effects = pendingEffects;
    for (const entry of effects) {
      entry.previousCleanup?.();
      const slot = hookSlots[entry.index]!;
      slot.cleanup = entry.effect();
    }
    if (!stateChanged) {
      return result;
    }
  }
  throw new Error("Mock React hook did not stabilize after 30 renders");
}

const renderSession = () =>
  renderUntilStable(() => useTypingSession(sessionOptions)) as ReturnType<typeof useTypingSession>;
let session = renderSession();
if (isCenterScrollScenario) {
  const challengeCount = getDirectChallenges("en", "practice").length;
  const actualDisplays: string[] = [];
  const previewMatchesActual: boolean[] = [];

  for (let index = 0; index < challengeCount + 2; index += 1) {
    const panel = session.typingPanelProps;
    const predictedNext = panel.centerScrollContext?.next[0]?.display;
    const directTarget = panel.currentGuide;
    if (!predictedNext || typeof directTarget !== "string" || directTarget.length === 0) {
      throw new Error("Expected center-scroll practice targets and a queued next challenge");
    }

    actualDisplays.push(panel.currentDisplay);
    for (const key of Array.from(directTarget)) {
      dispatchKey(key);
      session = renderSession();
    }
    previewMatchesActual.push(session.typingPanelProps.currentDisplay === predictedNext);
  }

  const previousDisplays = session.typingPanelProps.centerScrollContext?.previous.map(
    ({ display }) => display,
  ) ?? [];
  session.typingPanelProps.onResetSession();
  session = renderSession();
  const historyAfterReset = session.typingPanelProps.centerScrollContext?.previous.length ?? 0;
  session.updateSettings({ nextChallengePreviewMode: "split-slide" });
  session = renderSession();

  process.stdout.write(JSON.stringify({ centerScrollLifecycle: {
    actualDisplays,
    previewMatchesActual,
    previousDisplays,
    historyAfterReset,
    contextWhenDisabledIsUndefined: session.typingPanelProps.centerScrollContext === undefined,
  } }));
  process.exit(0);
}
if (scenario === "language-settings") {
  const originalPrompt = session.typingPanelProps.currentDisplay;
  session.updateSettings({ appLanguage: "en" });
  session = renderSession();
  const englishUi = { app: session.settings.appLanguage, practice: session.challengeLanguage };
  session.updateSettings({ appLanguage: "ja" });
  session = renderSession();
  const japaneseUi = { app: session.settings.appLanguage, practice: session.challengeLanguage };
  const promptUnchanged = originalPrompt === session.typingPanelProps.currentDisplay;
  sessionOptions.initialChallengeLanguage = undefined;
  hookSlots.length = 0;
  session = renderSession();
  const restored = { app: session.settings.appLanguage, practice: session.challengeLanguage };
  session.changeChallengeLanguage("ja");
  session.updateSettings({ appLanguage: "en" });
  session = renderSession();
  const japanesePractice = { app: session.settings.appLanguage, practice: session.challengeLanguage };
  session.clearLocalData("user-data");
  session = renderSession();
  const afterUserClear = { app: session.settings.appLanguage, practice: session.challengeLanguage };
  session.changeChallengeLanguage("en");
  session = renderSession();
  session.clearLocalData("settings");
  session = renderSession();
  hookSlots.length = 0;
  session = renderSession();
  const afterReset = { app: session.settings.appLanguage, practice: session.challengeLanguage };
  process.stdout.write(JSON.stringify({ languageLifecycle: {
    englishUi, japaneseUi, promptUnchanged, restored, japanesePractice, afterUserClear, afterReset,
  } }));
  process.exit(0);
}
if (process.env.ULTITYPE_TEST_STORAGE_FAILURE === "quota") {
  session.updateSettings({ theme: "light" });
  session = renderSession();
}
const target = session.typingPanelProps.currentDisplay;
const targetCharacters = Array.from(target);
let committedInput = "";
let input = "";
let preFinishScore: number | null = null;
let postReset: Record<string, unknown> | null = null;
let retiredState: Record<string, unknown> | null = null;
let themeLifecycle: Record<string, unknown> | null = null;

function getThemePromptMatches(themeId: "typing-tips" | "english-learning" | "ramen-types") {
  const theme = getChallengeTheme(themeId);
  const panel = session.typingPanelProps;

  return {
    currentBelongs: theme.longChallenges.some(({ display }) => display === panel.currentDisplay),
    nextBelongs: theme.longChallenges.some(({ display }) => display === panel.nextChallengeDisplay),
    currentReadingMatches: theme.longChallenges.some(
      ({ display, furigana, reading }) =>
        display === panel.currentDisplay &&
        reading === panel.currentReading &&
        JSON.stringify(furigana) === JSON.stringify(panel.currentFurigana),
    ),
  };
}

function dispatchKey(key: string, overrides: Record<string, unknown> = {}) {
  const event = {
    key,
    code: "",
    repeat: false,
    shiftKey: key.length === 1 && key.toUpperCase() === key,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    ...overrides,
  };
  for (const listener of eventListeners.get("keydown") ?? []) {
    listener(event);
  }
  return event;
}

function tickIntervals() {
  for (const callback of [...intervalCallbacks.values()]) {
    callback();
  }
}

function retireWithEscape() {
  for (let count = 0; count < 3; count += 1) {
    if (isDirectScenario) {
      dispatchKey("Escape");
    } else {
      session.typingPanelProps.onImeKeyDown({
        key: "Escape",
        shiftKey: false,
        repeat: false,
        preventDefault: () => undefined,
      } as never);
    }
    session = renderSession();
  }
}

if (scenario === "theme-rollover") {
  const originalDisplay = session.typingPanelProps.currentDisplay;
  const firstCharacter = Array.from(originalDisplay)[0] ?? "";
  session.typingPanelProps.onImeInput(firstCharacter);
  session = renderSession();
  clock = Date.parse("2026-10-26T06:00:00+09:00");
  for (const listener of eventListeners.get("focus") ?? []) {
    listener({ type: "focus" });
  }
  session = renderSession();
  const selectedDuringSession = session.selectedChallengeThemeId;
  const displayDuringSession = session.typingPanelProps.currentDisplay;
  const activeThemeMatchesDuringSession = getThemePromptMatches("typing-tips");
  session.typingPanelProps.onResetSession();
  session = renderSession();
  themeLifecycle = {
    selectedDuringSession,
    displayDuringSession,
    originalDisplay,
    activeThemeMatchesDuringSession,
    selectedAfterReset: session.selectedChallengeThemeId,
    displayAfterReset: session.typingPanelProps.currentDisplay,
    activeThemeMatchesAfterReset: getThemePromptMatches("english-learning"),
  };
} else if (scenario === "theme-override") {
  session.selectChallengeTheme("ramen-types");
  session = renderSession();
  const selectedBeforeRemount = session.selectedChallengeThemeId;
  const activeThemeMatchesBeforeRemount = getThemePromptMatches("ramen-types");
  for (const slot of hookSlots) slot.cleanup?.();
  hookSlots.length = 0;
  hookIndex = 0;
  pendingEffects = [];
  session = renderSession();
  themeLifecycle = {
    selectedBeforeRemount,
    selectedAfterRemount: session.selectedChallengeThemeId,
    activeThemeMatchesBeforeRemount,
    activeThemeMatchesAfterRemount: getThemePromptMatches("ramen-types"),
  };
} else if (scenario === "theme-override-blocked") {
  session.selectChallengeTheme("ramen-types");
  session = renderSession();
  const selectedBeforeRemount = session.selectedChallengeThemeId;
  Object.defineProperty(windowMock, "localStorage", {
    configurable: true,
    get() { throw new DOMException("Denied", "SecurityError"); },
  });
  for (const slot of hookSlots) slot.cleanup?.();
  hookSlots.length = 0;
  hookIndex = 0;
  pendingEffects = [];
  session = renderSession();
  themeLifecycle = {
    selectedBeforeRemount,
    selectedAfterRemount: session.selectedChallengeThemeId,
    activeThemeMatchesAfterRemount: getThemePromptMatches("ramen-types"),
  };
} else if (scenario === "theme-auto-override") {
  session.selectChallengeTheme(null);
  session = renderSession();
  for (const slot of hookSlots) slot.cleanup?.();
  hookSlots.length = 0;
  hookIndex = 0;
  pendingEffects = [];
  session = renderSession();
  themeLifecycle = {
    selectedAfterDeleteFailure: session.selectedChallengeThemeId,
    activeThemeMatchesAfterDeleteFailure: getThemePromptMatches("typing-tips"),
  };
} else if (scenario === "theme-production-override") {
  const selectedBeforeAttempt = session.selectedChallengeThemeId;
  session.selectChallengeTheme("ramen-types");
  session = renderSession();
  const activeThemeMatches = getThemePromptMatches("typing-tips");
  themeLifecycle = {
    selectedBeforeAttempt,
    selectedAfterAttempt: session.selectedChallengeThemeId,
    activeThemeMatches,
  };
} else if (scenario === "plain") {
  const wrongCharacter = targetCharacters[10] === "X" ? "Q" : "X";
  committedInput = [...targetCharacters.slice(0, 10), wrongCharacter].join("");
  input = committedInput;
  session.typingPanelProps.onImeInput(input);
  session = renderSession();
} else if (scenario === "composition-empty") {
  committedInput = "";
  input = targetCharacters.slice(0, 3).join("");
  session.typingPanelProps.onImeCompositionStart(committedInput);
  session = renderSession();
  session.typingPanelProps.onImeInput(input);
  session = renderSession();
} else if (scenario === "composition-japanese") {
  if (targetCharacters.length < 21) {
    throw new Error("Japanese production challenge must have at least 21 display characters");
  }
  committedInput = targetCharacters.slice(0, 10).join("");
  const wrongCharacter = targetCharacters[20] === "X" ? "Q" : "X";
  input = [...targetCharacters.slice(0, 20), wrongCharacter].join("");
  session.typingPanelProps.onImeInput(committedInput);
  session = renderSession();
  session.typingPanelProps.onImeCompositionStart(committedInput);
  session = renderSession();
  session.typingPanelProps.onImeInput(input);
  session = renderSession();
} else if (isDirectScenario) {
  const directTarget = session.typingPanelProps.currentGuide;
  if (typeof directTarget !== "string" || directTarget.length === 0) {
    throw new Error("Expected an English direct target for the retirement scenario");
  }
  committedInput = directTarget;
  input = Array.from(directTarget)[0] ?? "";
  let directKeyRecovery: Record<string, unknown> | null = null;
  if (scenario === "direct-ime-recovery") {
    const keyCharacter = input;
    if (!/^[a-z]$/i.test(keyCharacter)) {
      throw new Error(`Expected a Latin character at the start of the direct target: ${keyCharacter}`);
    }
    let focusCount = 0;
    let blurCount = 0;
    const guard = {
      selectionEnd: 0,
      selectionStart: 0,
      scrollHeight: 0,
      scrollTop: 0,
      value: "",
      blur() {
        blurCount += 1;
        documentMock.activeElement = null;
      },
      focus() {
        focusCount += 1;
        documentMock.activeElement = guard;
      },
    } as unknown as HTMLTextAreaElement;
    (session.typingPanelProps.inputRef as { current: HTMLTextAreaElement | null }).current = guard;
    const otherElement = {};
    documentMock.activeElement = otherElement;
    const tabEvent = dispatchKey("Tab");
    const tabDidNotStealFocus = documentMock.activeElement === otherElement && focusCount === 0;
    const event = dispatchKey("Process", {
      code: `Key${keyCharacter.toUpperCase()}`,
      isComposing: true,
      keyCode: 229,
      shiftKey: keyCharacter.toUpperCase() === keyCharacter,
    });
    session = renderSession();
    directKeyRecovery = {
      activeElementRestored: documentMock.activeElement === guard,
      blurCount,
      defaultPrevented: event.defaultPrevented,
      focusCount,
      input: session.typingPanelProps.input,
      physicalKeystrokes: session.stats.physicalKeystrokes,
      tabDefaultPrevented: tabEvent.defaultPrevented,
      tabDidNotStealFocus,
    };
  } else {
    dispatchKey(input);
  }
  session = renderSession();

  if (scenario === "retire-direct") {
    clock += 10_000;
    tickIntervals();
    session = renderSession();
  } else if (scenario === "timeout-race") {
    clock += 300_000;
    tickIntervals();
    session = renderSession();
  }

  preFinishScore = session.metrics.score;
  if (scenario !== "timeout-race") {
    retireWithEscape();
    retiredState = {
      finishReason: session.typingPanelProps.finishReason,
      isFinished: session.typingPanelProps.isFinished,
      metrics: session.metrics,
      session: session.sessions[0],
      visibleRank: session.typingPanelProps.currentRank.label,
    };
  }

  if (scenario === "retire-direct-cap-reset") {
    session.typingPanelProps.onResetSession();
    session = renderSession();
    const resetMetrics = session.metrics;
    postReset = {
      isFinished: session.typingPanelProps.isFinished,
      score: resetMetrics.score,
      rank: session.typingPanelProps.currentRank.label,
      sessionCount: session.sessions.length,
    };

    const nextTarget = session.typingPanelProps.currentGuide;
    if (typeof nextTarget !== "string" || nextTarget.length === 0) {
      throw new Error("Expected a direct target after reset");
    }
    dispatchKey(Array.from(nextTarget)[0] ?? "");
    session = renderSession();
    clock += 10_000;
    tickIntervals();
    session = renderSession();
  }
  if (scenario === "direct-ime-recovery") {
    process.stdout.write(JSON.stringify({ directKeyRecovery, target }));
    process.exit(0);
  }
} else if (isImeRetireScenario) {
  committedInput = targetCharacters.slice(0, 10).join("");
  input = committedInput;
  session.typingPanelProps.onImeInput(input);
  session = renderSession();
  clock += 5_000;
  tickIntervals();
  session = renderSession();
  preFinishScore = session.metrics.score;
  retireWithEscape();
  retiredState = {
    finishReason: session.typingPanelProps.finishReason,
    isFinished: session.typingPanelProps.isFinished,
    metrics: session.metrics,
    session: session.sessions[0],
    visibleRank: session.typingPanelProps.currentRank.label,
  };
} else {
  throw new Error(`Unknown lifecycle fixture scenario: ${scenario}`);
}

if (scenario === "plain" || isCompositionScenario) {
  clock += 300_000;
  tickIntervals();
  session = renderSession();
}

const panel = session.typingPanelProps;
let afterNavigation: Record<string, unknown> | null = null;
if (process.env.ULTITYPE_TEST_STORAGE_FAILURE === "quota") {
  hookSlots.length = 0;
  const remounted = renderSession();
  afterNavigation = {
    sessionCount: remounted.sessions.length,
    score: remounted.sessions[0]?.score,
    theme: remounted.settings.theme,
  };
}
const output = {
  afterNavigation,
  centerScrollContext: panel.centerScrollContext ?? null,
  committedInput,
  currentAccuracy: panel.currentAccuracy,
  currentRank: panel.currentRank.label,
  expectedDeltas: calculateCurrentImeMetricDeltas({
    challengeLanguage,
    currentDisplay: panel.currentDisplay,
    currentReading: panel.currentReading,
    input: panel.scoringInput,
  }),
  input,
  target,
  preFinishScore,
  stats: session.stats,
  metrics: session.metrics,
  session: session.sessions[0],
  sessions: session.sessions,
  sessionCount: session.sessions.length,
  finishReason: panel.finishReason,
  retiredState,
  postReset,
  themeLifecycle,
  visibleRank: panel.currentRank.label,
  scoringInput: panel.scoringInput,
  isFinished: panel.isFinished,
};
process.stdout.write(`${JSON.stringify(output)}\n`);
