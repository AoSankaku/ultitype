import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";

function mountWidth(raw: string | null, direct = false) {
  const child = spawnSync(process.execPath, [
    "run", `${import.meta.dir}/test-fixtures/ime-width.ts`, JSON.stringify(raw), direct ? "direct" : "ime",
  ], { encoding: "utf8", timeout: 15000 });
  expect(child.status, child.stderr || child.error?.message).toBe(0);
  return JSON.parse(child.stdout) as { mounted: number | null; remounted: number | null };
}

function mountDirectFocus(scenario: string) {
  const child = spawnSync(process.execPath, [
    "run", `${import.meta.dir}/test-fixtures/ime-width.ts`, "null", scenario === "ime" ? "ime" : "direct", scenario,
  ], {
    encoding: "utf8",
    env: { ...process.env, NODE_ENV: "development" },
    timeout: 15000,
  });
  expect(child.status, child.stderr || child.error?.message).toBe(0);
  return JSON.parse(child.stdout) as {
    focusAfterMount: number;
    focusAfterRecovery: number;
    hiddenVisibilityDidNotFocus: boolean;
    focusCountAfterPostCleanupEvents: number;
    focusCountBeforePostCleanupEvents: number;
    focusListenerCountBeforeCleanup: number;
    focusListenerCountAfterCleanup: number;
    visibilityListenerCountBeforeCleanup: number;
    visibilityListenerCountAfterCleanup: number;
    pendingFramesBeforeCleanup: number;
    pendingTimersBeforeCleanup: number;
    pendingFramesAfterCleanup: number;
    pendingTimersAfterCleanup: number;
  };
}

describe("production IME input width persistence", () => {
  test("restores saved width on mounting and returning to the typing page", () => {
    expect(mountWidth("640")).toEqual({ mounted: 640, remounted: 640 });
  });

  test("clamps saved width to the minimum and rounds fractional values", () => {
    expect(mountWidth("100")).toEqual({ mounted: 240, remounted: 240 });
    expect(mountWidth("255.8")).toEqual({ mounted: 256, remounted: 256 });
  });

  test("leaves direct typing unaffected by IME width", () => {
    expect(mountWidth("640", true)).toEqual({ mounted: null, remounted: null });
  });

  test("ignores missing, empty, and malformed saved width", () => {
    for (const raw of [null, "", "  ", "invalid", "Infinity", "-50", "0"]) {
      expect(mountWidth(raw)).toEqual({ mounted: null, remounted: null });
    }
  });

  test("focuses direct capture on mount and restores focus after returning to the page", () => {
    const result = mountDirectFocus("direct");
    expect(result.focusAfterMount).toBe(1);
    expect(result.focusAfterRecovery).toBeGreaterThanOrEqual(9);
    expect(result.hiddenVisibilityDidNotFocus).toBe(true);
    expect(result.focusCountAfterPostCleanupEvents).toBe(result.focusCountBeforePostCleanupEvents);
    expect(result.focusListenerCountBeforeCleanup).toBe(1);
    expect(result.visibilityListenerCountBeforeCleanup).toBe(1);
    expect(result.pendingFramesBeforeCleanup).toBeGreaterThan(0);
    expect(result.pendingTimersBeforeCleanup).toBe(4);
    expect(result.focusListenerCountAfterCleanup).toBe(0);
    expect(result.visibilityListenerCountAfterCleanup).toBe(0);
    expect(result.pendingFramesAfterCleanup).toBe(0);
    expect(result.pendingTimersAfterCleanup).toBe(0);
  });

  test("does not focus direct capture for IME input, preview, disabled, blocked, finished, or missing refs", () => {
    for (const scenario of ["ime", "preview", "disabled", "blocked", "finished", "null-ref"]) {
      const result = mountDirectFocus(scenario);
      expect(result.focusAfterMount, scenario).toBe(0);
      expect(result.focusListenerCountBeforeCleanup, scenario).toBe(0);
      expect(result.visibilityListenerCountBeforeCleanup, scenario).toBe(0);
    }
  });
});
