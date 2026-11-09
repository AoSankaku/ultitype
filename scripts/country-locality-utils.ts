export type CountryLocalityAnchor = {
  name: string;
  kind: "place" | "person";
  source: string;
  aliases?: string[];
};

export type CountryLocalityResult = {
  id: string;
  shortNamed: number;
  longNamed: number;
  longDistinct: number;
  issues: string[];
};

function parseAnchors(input: unknown, countryName: string, issues: string[]): CountryLocalityAnchor[] {
  if (!Array.isArray(input)) { issues.push("missing anchor list"); return []; }
  const anchors: CountryLocalityAnchor[] = [];
  const seen = new Set<string>();
  for (const entry of input) {
    if (!entry || typeof entry !== "object" || typeof entry.name !== "string" ||
        !["place", "person"].includes(entry.kind) || typeof entry.source !== "string") {
      issues.push("invalid anchor metadata"); continue;
    }
    const aliases = entry.aliases ?? [];
    if (!Array.isArray(aliases) || aliases.some(alias => typeof alias !== "string")) {
      issues.push(`${entry.name}: invalid aliases`); continue;
    }
    const names: string[] = [entry.name, ...aliases];
    if (names.some(name => name.trim() !== name || Array.from(name).length < 2 || countryName.includes(name))) {
      issues.push(`${entry.name}: anchor must identify a place or person beyond the country name`); continue;
    }
    if (names.some(name => seen.has(name))) {
      issues.push(`${entry.name}: duplicate anchor or alias`); continue;
    }
    try {
      const source = new URL(entry.source);
      if (source.protocol !== "https:" || !source.hostname || source.username || source.password) throw new Error();
    } catch { issues.push(`${entry.name}: invalid HTTPS source`); continue; }
    for (const name of names) seen.add(name);
    anchors.push({ name: entry.name, kind: entry.kind, source: entry.source, aliases });
  }
  return anchors;
}

/** Coverage checks complement editorial review; a matching name alone does not establish meaningful local detail. */
export function inspectCountryLocality(
  id: string,
  countryName: string,
  shortDisplays: readonly string[],
  longDisplays: readonly string[],
  anchorMetadata: unknown,
): CountryLocalityResult {
  const issues: string[] = [];
  const anchors = parseAnchors(anchorMetadata, countryName, issues);
  const used = new Set<string>();
  const matches = (display: string) => anchors.filter(anchor =>
    [anchor.name, ...anchor.aliases ?? []].some(name => display.includes(name)));
  const shortNamed = shortDisplays.filter(display => matches(display).length > 0).length;
  let longNamed = 0;
  longDisplays.forEach((display, index) => {
    const found = matches(display);
    if (!found.length) issues.push(`long ${index + 1}: no place/person anchor`);
    else longNamed++;
    for (const anchor of found) used.add(anchor.name);
  });
  if (shortDisplays.length !== 40 || longDisplays.length !== 10) issues.push("expected 40 short and 10 long prompts");
  if (shortNamed < 20) issues.push(`only ${shortNamed}/40 short prompts have place/person anchors; expected at least 20`);
  if (used.size < 4) issues.push(`only ${used.size} distinct long-prompt anchors; expected at least 4`);
  return { id, shortNamed, longNamed, longDistinct: used.size, issues };
}
