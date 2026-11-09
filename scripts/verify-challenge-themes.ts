import { existsSync } from "node:fs";
import { challengeThemeCatalog } from "../src/lib/challenge-theme-catalog";
import { createJapaneseDirectChallenges, parseJapaneseChallengeText } from "../src/lib/challenges";
import { createRomajiInputTarget, getRomajiInputProgress } from "../src/lib/typing";

const args = process.argv.slice(2);
const all = args.includes("--all");
const replay = args.includes("--replay");
const requested = args.filter(value => !value.startsWith("--"));
if (!all && !requested.length) throw new Error("Specify theme IDs or --all; add --replay for input validation.");
const themes = all ? challengeThemeCatalog : challengeThemeCatalog.filter(({ id }) => requested.includes(id));
const unknown = requested.filter(id => !themes.some(theme => theme.id === id));
if (unknown.length) throw new Error(`Unknown themes: ${unknown.join(", ")}`);

const issues: string[] = [];
const narrationWarnings: string[] = [];
const politeEnding = /(?:です|ます|ました|ません|でした|でしょう|ましょう|ください)。$/u;
// These verbs have a plain past form ending in ました; they are not the polite auxiliary.
const plainMasuVerbPast = /(?:覚|冷|澄|済)ました。$/u;
const plainEnding = /(?:だった|である|なのだ|はずだ|つもりだ|らしい|と思う|と感じた|と考えた|はなかった|になった|ていた|している|ている|てくる|がある|ことだ|ころだ|ところだ|にした|を選んだ)。$/u;
const summary: object[] = [];
const seenDisplays = new Map<string, string>();
let replayed = 0;
for (const theme of themes) {
  const counts: Record<string, unknown> = { id: theme.id };
  for (const [kind, requiredCount, min, max] of [
    ["practice", 40, 15, 30], ["production", 10, 300, 600],
  ] as const) {
    const name = theme.id === "typing-tips" ? `ja-${kind}.txt` : `themes/${theme.id}-${kind}.txt`;
    const path = new URL(`../src/lib/challenge-data/${name}`, import.meta.url);
    if (!existsSync(path)) { issues.push(`${theme.id}/${kind}: missing file`); continue; }
    try {
      const source = await Bun.file(path).text();
      const parsed = parseJapaneseChallengeText(source);
      const targets = createJapaneseDirectChallenges(parsed);
      if (parsed.length !== requiredCount) issues.push(`${theme.id}/${kind}: ${parsed.length} entries; expected ${requiredCount}`);
      const lengths = parsed.map(({ display }) => Array.from(display).length);
      const narrationStyles: string[] = [];
      counts[kind] = { count: parsed.length, min: Math.min(...lengths), max: Math.max(...lengths) };
      for (const [index, challenge] of parsed.entries()) {
        const location = `${theme.id}/${kind}/${index + 1}`;
        const length = lengths[index];
        if (length < min || length > max) issues.push(`${location}: ${length} displayed characters`);
        if (seenDisplays.has(challenge.display)) issues.push(`${location}: duplicates ${seenDisplays.get(challenge.display)}`);
        seenDisplays.set(challenge.display, location);
        if (/\p{Script=Han}/u.test(challenge.reading)) issues.push(`${location}: unannotated kanji in reading`);
        if (/\d(?:ひとり|ふたり|ふつか|ついたち)/u.test(challenge.reading)) issues.push(`${location}: duplicated numeric reading`);
        const target = targets[index];
        if (/[^ -~]/u.test(target.input)) issues.push(`${location}: unsupported input character`);
        const digits = challenge.display.match(/\d/g)?.join("") ?? "";
        if ((challenge.reading.match(/\d/g)?.join("") ?? "") !== digits ||
            (target.input.match(/\d/g)?.join("") ?? "") !== digits) issues.push(`${location}: literal digit mismatch`);
        for (const [left, right] of [["「", "」"], ["（", "）"]]) {
          if (challenge.display.split(left).length !== challenge.display.split(right).length) issues.push(`${location}: unbalanced ${left}${right}`);
        }
        if (kind === "production") {
          const narration = challenge.display.replace(/「[^」]*」|『[^』]*』|（[^）]*）/gu, "");
          const sentences = narration.match(/[^。！？]+[。！？]/gu) ?? [];
          const polite = sentences.some(sentence => politeEnding.test(sentence) && !plainMasuVerbPast.test(sentence));
          narrationStyles.push(polite ? "polite" : "plain");
          if (polite) for (const sentence of sentences.filter(value => plainEnding.test(value))) {
            narrationWarnings.push(`${location}: review mixed narration: ${sentence}`);
          }
        }
        if (replay) for (const preset of ["hepburn", "shortest"] as const) {
          const inputTarget = createRomajiInputTarget(target.romajiSource ?? "", { preset, selections: {} });
          const progress = getRomajiInputProgress(inputTarget, inputTarget.guide.replace(/\s/g, ""));
          if (!progress.accepted || !progress.completed) issues.push(`${location}: ${preset} guide did not complete`);
          replayed++;
        }
      }
      if (kind === "production" && new Set(narrationStyles).size < 2) {
        narrationWarnings.push(`${theme.id}: review whether both plain and polite passages are present`);
      }
    } catch (error) {
      issues.push(`${theme.id}/${kind}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  summary.push(counts);
}
console.log(JSON.stringify({ themes: themes.length, prompts: seenDisplays.size, replayed, issues, narrationWarnings, summary }, null, 2));
process.exitCode = issues.length ? 1 : 0;
