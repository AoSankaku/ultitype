import { describe, expect, test } from "bun:test";
import { getResultChallengeTheme, getResultThemeGroupLabel } from "./result-challenge-theme";

const catalog = [
  { id: "typing-tips", label: "タイピングのコツ", group: "タイピング" },
  { id: "travel-tl", label: "国外旅行・東ティモール", group: "asia" },
] as const;

describe("result challenge theme", () => {
  test("uses the active theme and its registered category", () => {
    const activeTheme = { id: "travel-tl", label: "国外旅行・東ティモール" };
    expect(getResultChallengeTheme(activeTheme, "ja", catalog)).toEqual(catalog[1]);
  });

  test("uses typing tips for English even when a Japanese theme is selected", () => {
    expect(getResultChallengeTheme(catalog[1], "en", catalog)).toEqual(catalog[0]);
    expect(getResultChallengeTheme(undefined, "ja", catalog)).toEqual(catalog[0]);
  });

  test("does not change an existing result when registry metadata is edited", () => {
    const metadata = [{ id: "example", label: "Example", group: "日常・趣味" }];
    const result = getResultChallengeTheme(metadata[0], "ja", metadata);
    metadata[0]!.group = "タイピング";
    expect(result.group).toBe("日常・趣味");
    expect(getResultChallengeTheme(result, "ja", metadata).group).toBe("日常・趣味");
  });

  test("localizes the same category keys used by the theme selector", () => {
    expect(getResultThemeGroupLabel("asia", "ja")).toBe("国外旅行・アジア");
    expect(getResultThemeGroupLabel("asia", "en")).toBe("Travel abroad · Asia");
    expect(getResultThemeGroupLabel("タイピング", "en")).toBe("Typing");
  });
});
