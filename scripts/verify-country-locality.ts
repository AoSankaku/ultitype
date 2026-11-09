import { existsSync } from "node:fs";
import { countryThemeCatalog } from "../src/lib/challenge-theme-catalog";
import { parseJapaneseChallengeText } from "../src/lib/challenges";
import { inspectCountryLocality, type CountryLocalityResult } from "./country-locality-utils";

export async function verifyCountryLocality(requested?: readonly string[]) {
  const issues: string[] = [];
  const results: CountryLocalityResult[] = [];
  const known = new Set(Object.values(countryThemeCatalog).flat().map(([code]) => `travel-${code}`));
  for (const id of requested ?? []) if (!known.has(id)) issues.push(`unknown country theme: ${id}`);
  for (const [region, countries] of Object.entries(countryThemeCatalog)) {
    const selected = countries.filter(([code]) => !requested || requested.includes(`travel-${code}`));
    if (!selected.length) continue;
    const path = new URL(`../docs/challenge-locality/${region}.json`, import.meta.url);
    if (!existsSync(path)) { issues.push(`${region}: missing locality metadata`); continue; }
    let metadata: Record<string, unknown>;
    try {
      const parsed: unknown = await Bun.file(path).json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("expected an object");
      metadata = parsed as Record<string, unknown>;
    } catch (error) { issues.push(`${region}: ${String(error)}`); continue; }
    const regionalIds = new Set(countries.map(([code]) => `travel-${code}`));
    for (const id of Object.keys(metadata)) if (!regionalIds.has(id)) issues.push(`${region}: unexpected theme ${id}`);
    for (const [code, name] of selected) {
      const id = `travel-${code}`;
      try {
        const displays = await Promise.all(["practice", "production"].map(async kind =>
          parseJapaneseChallengeText(await Bun.file(new URL(
            `../src/lib/challenge-data/themes/${id}-${kind}.txt`, import.meta.url)).text()).map(({ display }) => display)));
        const result = inspectCountryLocality(id, name, displays[0], displays[1], metadata[id]);
        results.push(result);
        issues.push(...result.issues.map(issue => `${id}: ${issue}`));
      } catch (error) { issues.push(`${id}: ${String(error)}`); }
    }
  }
  return {
    countries: results.length,
    shortNamed: results.reduce((sum, result) => sum + result.shortNamed, 0),
    longNamed: results.reduce((sum, result) => sum + result.longNamed, 0),
    issues,
    results,
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (!args.length || args.some(value => value.startsWith("--") && value !== "--all")) {
    throw new Error("Specify country theme IDs or --all.");
  }
  const report = await verifyCountryLocality(args.includes("--all") ? undefined : args);
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.issues.length ? 1 : 0;
}
