import { expect, test } from "bun:test";
import { verifyCountryLocality } from "../../scripts/verify-country-locality";
import { countryThemeCatalog } from "./challenge-theme-catalog";

test("keeps all 194 country themes grounded in sourced places and historical people", async () => {
  const report = await verifyCountryLocality();
  expect(report.issues).toEqual([]);
  expect(report.countries).toBe(194);
  expect(report.longNamed).toBe(1940);
  expect(report.shortNamed).toBeGreaterThanOrEqual(3880);
});

test("reads 教わる as おそわる rather than borrowing the reading of 教える", async () => {
  const failures: string[] = [];
  for (const countries of Object.values(countryThemeCatalog)) for (const [code] of countries) {
    for (const kind of ["practice", "production"]) {
      const source = await Bun.file(new URL(`./challenge-data/themes/travel-${code}-${kind}.txt`, import.meta.url)).text();
      if (/\[教\]\((?:おし|おしえ)\)わ/u.test(source)) failures.push(`travel-${code}/${kind}`);
    }
  }
  expect(failures).toEqual([]);
});
