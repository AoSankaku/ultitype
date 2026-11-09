import { expect, test } from "bun:test";
import { inspectCountryLocality, type CountryLocalityAnchor } from "./country-locality-utils";

const anchors: CountryLocalityAnchor[] = ["港町A", "史跡B", "山地C", "人物D"].map((name, i) => ({
  name, kind: i === 3 ? "person" : "place", source: "https://example.gov/source",
}));
const shorts = Array.from({ length: 40 }, (_, i) => i < 20 ? `港町A ${i}` : `無名 ${i}`);
const longs = Array.from({ length: 10 }, (_, i) => `${anchors[i % 4].name} ${i}`);

test("accepts the exact short coverage boundary and four distinct long anchors", () => {
  const result = inspectCountryLocality("travel-xx", "国名X", shorts, longs, anchors);
  expect(result).toEqual({ id: "travel-xx", shortNamed: 20, longNamed: 10, longDistinct: 4, issues: [] });
});

test("reports a missing locality in a single long passage and insufficient short coverage", () => {
  const result = inspectCountryLocality("travel-xx", "国名X", ["無名", ...shorts.slice(1)],
    ["無名", ...longs.slice(1)], anchors);
  expect(result.shortNamed).toBe(19);
  expect(result.longNamed).toBe(9);
  expect(result.issues).toContain("long 1: no place/person anchor");
  expect(result.issues.some(issue => issue.includes("19/40"))).toBe(true);
});

test("aliases of one place cannot inflate the distinct locality count", () => {
  const input = [{ ...anchors[0], aliases: ["港町甲", "港町乙", "港町丙"] }];
  const result = inspectCountryLocality("travel-xx", "国名X", shorts,
    Array.from({ length: 10 }, () => "港町A 港町甲 港町乙 港町丙"), input);
  expect(result.longNamed).toBe(10);
  expect(result.longDistinct).toBe(1);
  expect(result.issues.some(issue => issue.includes("1 distinct"))).toBe(true);
});

test("rejects country-name matches, duplicate entities, and invalid source metadata", () => {
  const result = inspectCountryLocality("travel-xx", "国名X", shorts, longs, [
    { ...anchors[0], name: "国名X" }, anchors[0], anchors[0],
    { ...anchors[1], source: "javascript:invalid" }, { ...anchors[2], kind: "generic" },
  ]);
  expect(result.issues.some(issue => issue.includes("beyond the country name"))).toBe(true);
  expect(result.issues.some(issue => issue.includes("duplicate"))).toBe(true);
  expect(result.issues.some(issue => issue.includes("HTTPS"))).toBe(true);
  expect(result.issues).toContain("invalid anchor metadata");
});
