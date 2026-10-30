import { describe, expect, test } from "bun:test";
import { getResultShareHeading, getResultThemeFontSize } from "./result-share-heading";

describe("result share heading", () => {
  test("shows the selected category and theme name in Japanese", () => {
    expect(
      getResultShareHeading(
        { id: "travel-tl", label: "国外旅行・東ティモール", group: "asia" },
        "ja",
        "ja",
      ),
    ).toEqual({ category: "国外旅行・アジア", theme: "東ティモール" });
  });

  test("translates the category and country name for the English UI", () => {
    expect(
      getResultShareHeading(
        { id: "travel-tl", label: "国外旅行・東ティモール", group: "asia" },
        "ja",
        "en",
      ),
    ).toEqual({ category: "Travel abroad · Asia", theme: "Timor-Leste" });
  });

  test("uses the general theme category for a non-travel theme", () => {
    expect(
      getResultShareHeading(
        { id: "fish-types", label: "魚の種類", group: "食べ物・買い物" },
        "ja",
        "ja",
      ),
    ).toEqual({ category: "食べ物・買い物", theme: "魚の種類" });
  });

  test("normalizes an English challenge to the typing tips theme", () => {
    expect(
      getResultShareHeading(
        { id: "travel-tl", label: "国外旅行・東ティモール", group: "asia" },
        "en",
        "ja",
      ),
    ).toEqual({
      category: "タイピング",
      theme: "タイピングのコツ",
    });
  });

  test("shrinks long theme names down to the readable minimum", () => {
    expect(getResultThemeFontSize(500)).toBe(42);
    expect(getResultThemeFontSize(1000)).toBe(24);
    expect(getResultThemeFontSize(2000)).toBe(24);
  });
});
