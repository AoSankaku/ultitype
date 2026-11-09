import { describe, expect, test } from "bun:test";
import { getThemeGroupLabel, getThemeLabel } from "./theme-labels";
import { additionalThemeCatalog, dailyAndAcademicThemeCatalog, challengeThemeGroupOrder } from "@/src/lib/challenge-theme-catalog";

describe("theme labels", () => {
  test("localizes metadata without changing Japanese practice text", () => {
    const theme = { id: "english-learning", label: "英語学習" };
    expect(getThemeLabel(theme, "en")).toBe("Learning English");
    expect(getThemeLabel(theme, "ja")).toBe("英語学習");
    expect(theme.label).toBe("英語学習");
  });
  test("uses English names for country and prefecture options", () => {
    expect(getThemeLabel({ id: "travel-fr", label: "国外旅行・フランス" }, "en"))
      .toBe("Travel abroad · France");
    expect(getThemeLabel({ id: "travel-jp-hokkaido", label: "国内旅行・北海道" }, "en"))
      .toBe("Travel in Japan · Hokkaido");
  });

  test("provides English fallback names for all new themes and categories", () => {
    for (const [id, label] of [...additionalThemeCatalog, ...dailyAndAcademicThemeCatalog]) {
      expect(getThemeLabel({ id, label }, "ja")).toBe(label);
      expect(getThemeLabel({ id, label }, "en")).not.toMatch(/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u);
    }
    for (const group of challengeThemeGroupOrder) {
      expect(getThemeGroupLabel(group, "en")).not.toMatch(/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u);
    }
    expect(getThemeGroupLabel("IT・ウェブ", "ja")).toBe("IT・ウェブ");
    expect(getThemeGroupLabel("europe", "ja")).toBe("国外旅行・ヨーロッパ");
    expect(getThemeGroupLabel("europe", "fr")).not.toBe("国外旅行・ヨーロッパ");
  });
});
