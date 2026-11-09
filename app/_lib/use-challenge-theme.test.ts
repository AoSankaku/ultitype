import { describe, expect, test } from "bun:test";
import { getChallengeThemeOverride } from "./use-challenge-theme";
import { challengeThemeCatalog } from "@/src/lib/challenge-theme-catalog";
import { challengeThemeIds } from "./challenge-theme-schedule";

describe("development theme override", () => {
  test("accepts valid saved overrides only in development", () => {
    for (const id of challengeThemeIds) {
      expect(getChallengeThemeOverride(id, "development")).toBe(id);
      expect(getChallengeThemeOverride(id, "production")).toBeNull();
    }
  });

  test("treats invalid and missing preferences as automatic selection", () => {
    expect(getChallengeThemeOverride("unknown-theme", "development")).toBeNull();
    expect(getChallengeThemeOverride(null, "development")).toBeNull();
  });

  test("does not restore themes whose challenge files are not registered yet", () => {
    const registered = new Set<string>(challengeThemeIds);
    for (const { id } of challengeThemeCatalog) {
      if (!registered.has(id)) expect(getChallengeThemeOverride(id, "development")).toBeNull();
    }
  });
});
