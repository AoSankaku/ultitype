import { describe, expect, test } from "bun:test";
import {
  getRankBadgeBorderWidth,
  getRankBadgeGlossAngleDegrees,
  getRankBadgeGlossBlur,
  getRankBadgeSpec,
  getRankBadgeTextFont,
  getRankBadgeTextStrokeWidth,
} from "./rank-badge";

describe("getRankBadgeSpec", () => {
  test("renders NR as a matte unranked pill", () => {
    expect(getRankBadgeSpec("NR")).toMatchObject({
      glossy: false,
      shape: "pill",
      text: "NR",
      tier: "unranked",
    });
  });

  test("renders G through D ranks as entry pills with tier color accents", () => {
    expect(getRankBadgeSpec("G0")).toMatchObject({
      borderColor: "#8f98a6",
      glossy: false,
      shape: "pill",
      text: "G0",
      tier: "entry",
    });
    expect(getRankBadgeSpec("D4")).toMatchObject({
      borderColor: "#2ec468",
      shape: "pill",
      text: "D4",
      tier: "entry",
    });
  });

  test("evolves C through A ranks into advanced plates", () => {
    expect(getRankBadgeSpec("C2")).toMatchObject({
      borderColor: "#388bff",
      shape: "plate",
      text: "C2",
      tier: "advanced",
    });
    expect(getRankBadgeSpec("A0")).toMatchObject({
      borderColor: "#ff5358",
      shape: "plate",
      text: "A0",
      tier: "advanced",
    });
  });

  test("elevates S ranks into glossy double-bezel gold medallions", () => {
    expect(getRankBadgeSpec("S3")).toMatchObject({
      borderColor: "#e2b23c",
      borderGloss: true,
      doubleBorder: true,
      glossy: true,
      shape: "medallion",
      text: "S3",
      tier: "elite",
    });
  });

  test("renders M0 through M59 as chamfered master crests across purple, dark-purple, and black bands", () => {
    expect(getRankBadgeSpec("M6")).toMatchObject({
      fillColor: "#7b3ff2",
      foregroundColor: "#ffffff",
      glossy: true,
      shape: "crest",
      text: "M6",
      tier: "master",
    });

    expect(getRankBadgeSpec("M20")).toMatchObject({
      fillColor: "#422266",
      foregroundColor: "#ffffff",
      glossy: true,
      shape: "crest",
      text: "M20",
      tier: "master",
    });

    expect(getRankBadgeSpec("M40")).toMatchObject({
      fillColor: "#14171d",
      foregroundColor: "#ffffff",
      glossy: true,
      shape: "crest",
      text: "M40",
      tier: "master",
    });
  });

  test("renders UM ranks as prismatic rainbow crests with outlined dark text", () => {
    expect(getRankBadgeSpec("UM0")).toMatchObject({
      foregroundColor: "#111318",
      glossy: true,
      rainbow: true,
      shape: "crest",
      textStrokeColor: "#ffffff",
      text: "UM0",
      tier: "ultimate",
    });

    expect(getRankBadgeSpec("UM42")).toMatchObject({
      foregroundColor: "#111318",
      glossy: true,
      rainbow: true,
      shape: "crest",
      textStrokeColor: "#ffffff",
      text: "UM42",
      tier: "ultimate",
    });
  });

  test("scales badge border width cleanly by height", () => {
    expect(getRankBadgeBorderWidth(36)).toBeGreaterThanOrEqual(3);
  });

  test("uses Quantico as the primary canvas font", () => {
    expect(getRankBadgeTextFont(20)).toBe('700 20px "Quantico", "Trispace", Arial, sans-serif');
  });

  test("uses a visible text stroke for UM ranks", () => {
    expect(getRankBadgeTextStrokeWidth(20)).toBeGreaterThanOrEqual(3);
  });

  test("applies glossy light as a diagonal band", () => {
    expect(getRankBadgeGlossAngleDegrees()).toBe(-22);
  });

  test("softens the diagonal glossy band with blur", () => {
    expect(getRankBadgeGlossBlur(36)).toBeGreaterThanOrEqual(3);
  });
});
