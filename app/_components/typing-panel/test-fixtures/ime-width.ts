import { mock } from "bun:test";

// Run in a separate process so hook mocks never affect component rendering tests.
const react = await import("react");
const slots: any[] = [];
let cursor = 0;
let changed = false;
let effects: (() => void)[] = [];
mock.module("react", () => ({
  ...react,
  useState(initial: any) {
    const index = cursor++;
    if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
    return [slots[index], (next: any) => {
      const value = typeof next === "function" ? next(slots[index]) : next;
      if (!Object.is(value, slots[index])) { slots[index] = value; changed = true; }
    }];
  },
  useRef(initial: any) {
    const index = cursor++;
    return slots[index] ??= { current: initial };
  },
  useCallback: (callback: any) => callback,
  useEffect: queueEffect,
  useLayoutEffect: queueEffect,
}));

// This harness invokes TypingPanel directly; context is tested by render tests.
const i18n = await import("../../../_lib/i18n");
mock.module("../../../_lib/i18n", () => ({
  ...i18n,
  useI18n: () => ({ language: "ja", t: (text: string, params?: Parameters<typeof i18n.translate>[2]) => i18n.translate("ja", text, params) }),
}));
function queueEffect(effect: () => void, dependencies: unknown[] = []) {
  const index = cursor++;
  const previous = slots[index];
  if (!previous || dependencies.some((value, i) => !Object.is(value, previous[i]))) {
    slots[index] = dependencies;
    effects.push(effect);
  }
}

const rawWidth = JSON.parse(process.argv[2] ?? "null") as string | null;
const direct = process.argv[3] === "direct";
const focusScenario = process.argv[4] ?? "";
const focusFrames = new Map<number, FrameRequestCallback>();
const focusTimers = new Map<number, () => void>();
const focusWindowListeners = new Map<string, Set<() => void>>();
const focusDocumentListeners = new Map<string, Set<() => void>>();
const cleanupEffects: (() => void)[] = [];
let focusCount = 0;
let nextFocusTaskId = 1;
const focusTarget = {
  selectionEnd: 0,
  selectionStart: 0,
  scrollHeight: 0,
  scrollTop: 0,
  value: "",
  blur: () => undefined,
  focus: () => { focusCount += 1; },
};
const focusWindow = {
  localStorage: {
    getItem: () => rawWidth,
    setItem: () => undefined,
  },
  requestAnimationFrame: (callback: FrameRequestCallback) => {
    const id = nextFocusTaskId++;
    focusFrames.set(id, callback);
    return id;
  },
  cancelAnimationFrame: (id: number) => focusFrames.delete(id),
  setTimeout: (callback: () => void) => {
    const id = nextFocusTaskId++;
    focusTimers.set(id, callback);
    return id;
  },
  clearTimeout: (id: number) => focusTimers.delete(id),
  addEventListener: (type: string, callback: () => void) => {
    const listeners = focusWindowListeners.get(type) ?? new Set();
    listeners.add(callback);
    focusWindowListeners.set(type, listeners);
  },
  removeEventListener: (type: string, callback: () => void) => {
    focusWindowListeners.get(type)?.delete(callback);
  },
};
const focusDocument = {
  visibilityState: "visible",
  addEventListener: (type: string, callback: () => void) => {
    const listeners = focusDocumentListeners.get(type) ?? new Set();
    listeners.add(callback);
    focusDocumentListeners.set(type, listeners);
  },
  removeEventListener: (type: string, callback: () => void) => {
    focusDocumentListeners.get(type)?.delete(callback);
  },
};
Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: focusScenario ? focusWindow : { localStorage: focusWindow.localStorage },
});
if (focusScenario) {
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: focusDocument,
  });
}
const [{ TypingPanel }, { initialSettings, initialStats }, { modes, getRank }] = await Promise.all([
  import("../typing-panel"), import("../../../_lib/constants"), import("@/src/lib/typing"),
]);
const props = {
  ...initialSettings,
  acceptsTextInput: !direct,
  challengeLanguage: "en",
  correctionDebt: 0, currentAccuracy: 1,
  currentDisplay: "ABCD", currentFurigana: [], currentGuide: "ABCD", currentReading: "",
  currentRomajiTarget: null, currentRank: getRank(0),
  elapsedSeconds: null, finishReason: null, imeError: "", input: "", scoringInput: "",
  inputRef: { current: focusScenario && focusScenario !== "null-ref" ? focusTarget as HTMLTextAreaElement : null },
  isFinished: focusScenario === "finished", isProductionBlocked: focusScenario === "blocked",
  isPreview: focusScenario === "preview", autoFocusDirectInput: focusScenario !== "disabled",
  mistakeFlash: null, metrics: {
    score: 0, accuracy: 1, keysPerSecond: 0, kanaCharactersPerSecond: 0,
    promptCharactersPerSecond: 0, paceMs: 0, consistency: 1,
  },
  mode: modes.find((mode) => mode.id === (direct ? "practice-accuracy" : "production-ime-on"))!,
  nextChallengeDisplay: "", nextChallengeFurigana: [], nextChallengeGuide: "",
  nextChallengePreview: "", nextChallengeReading: "", nextChallengeRomajiTarget: null,
  previousChallengeDisplay: "", previousChallengeFurigana: [], previousChallengeGuide: "",
  previousChallengeReading: "", progress: 0, remainingSeconds: 300,
  productionBlockReason: "", soundSettings: initialSettings, startedAt: null,
  stats: initialStats, strictMistakeInput: "",
  onBackToModeSelect: () => undefined, onImeCompositionEnd: () => undefined,
  onImeCompositionStart: () => undefined, onImeInput: () => undefined,
  onImeKeyDown: () => undefined, onPrepareSession: () => undefined,
  onPreventDirectTextInput: () => undefined, onResetSession: () => undefined,
} as Parameters<typeof TypingPanel>[0];

function render() {
  let tree: any;
  for (let pass = 0; pass < 15; pass++) {
    cursor = 0; changed = false; effects = [];
    tree = TypingPanel(props);
    for (const effect of effects) {
      const cleanup = effect();
      if (typeof cleanup === "function") cleanupEffects.push(cleanup);
    }
    if (!changed) return tree;
  }
  throw new Error("Width restoration did not stabilize");
}

function inputWidth(element: any): number | null | undefined {
  if (!element) return undefined;
  if (element.type?.name === "TypingInputField") return element.props.productionImeInputWidth;
  for (const child of [element.props?.children].flat(Infinity)) {
    const width = inputWidth(child);
    if (width !== undefined) return width;
  }
  return undefined;
}

const mounted = inputWidth(render());
if (focusScenario) {
  const focusAfterMount = focusCount;
  const runFrames = () => {
    for (const [id, callback] of [...focusFrames]) {
      focusFrames.delete(id);
      callback(0);
    }
  };
  runFrames();
  for (const listener of focusWindowListeners.get("focus") ?? []) listener();
  runFrames();
  focusDocument.visibilityState = "hidden";
  const focusCountBeforeHiddenVisibility = focusCount;
  const framesBeforeHiddenVisibility = focusFrames.size;
  for (const listener of focusDocumentListeners.get("visibilitychange") ?? []) listener();
  const hiddenVisibilityDidNotFocus =
    focusCount === focusCountBeforeHiddenVisibility && focusFrames.size === framesBeforeHiddenVisibility;
  focusDocument.visibilityState = "visible";
  for (const listener of focusDocumentListeners.get("visibilitychange") ?? []) listener();
  runFrames();
  for (const callback of [...focusTimers.values()]) callback();
  runFrames();
  const focusAfterRecovery = focusCount;
  const focusListenerCountBeforeCleanup = focusWindowListeners.get("focus")?.size ?? 0;
  const visibilityListenerCountBeforeCleanup = focusDocumentListeners.get("visibilitychange")?.size ?? 0;
  for (const listener of focusWindowListeners.get("focus") ?? []) listener();
  const pendingFramesBeforeCleanup = focusFrames.size;
  const pendingTimersBeforeCleanup = focusTimers.size;
  for (const cleanup of cleanupEffects) cleanup();
  const focusCountBeforePostCleanupEvents = focusCount;
  for (const listener of focusWindowListeners.get("focus") ?? []) listener();
  for (const listener of focusDocumentListeners.get("visibilitychange") ?? []) listener();
  process.stdout.write(JSON.stringify({
    focusAfterMount,
    focusAfterRecovery,
    hiddenVisibilityDidNotFocus,
    focusCountAfterPostCleanupEvents: focusCount,
    focusCountBeforePostCleanupEvents,
    focusListenerCountBeforeCleanup,
    focusListenerCountAfterCleanup: focusWindowListeners.get("focus")?.size ?? 0,
    visibilityListenerCountBeforeCleanup,
    visibilityListenerCountAfterCleanup: focusDocumentListeners.get("visibilitychange")?.size ?? 0,
    pendingFramesBeforeCleanup,
    pendingTimersBeforeCleanup,
    pendingFramesAfterCleanup: focusFrames.size,
    pendingTimersAfterCleanup: focusTimers.size,
  }));
  process.exit(0);
}
slots.length = 0;
const remounted = inputWidth(render());
process.stdout.write(JSON.stringify({ mounted, remounted }));
