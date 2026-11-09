import { describe, expect, test } from "bun:test";
import { challengeThemeIds } from "@/app/_lib/challenge-theme-schedule";
import { challengeThemes } from "./challenge-themes";
import { registeredChallengeThemeCatalog } from "./challenge-theme-registration";
import { challengeThemeCatalog, dailyAndAcademicThemeCatalog } from "./challenge-theme-catalog";

function displayLength(text: string) {
  return Array.from(text.replace(/[\r\n]/g, "")).length;
}

const knownBrandNames = [
  "ホッチキス", "ナイキ", "マインクラフト", "プリクラ", "プリント倶楽部",
  "ポストイット", "ジップロック", "サランラップ", "バンドエイド", "マジックテープ",
  "セロテープ", "宅急便", "QRコード", "ＱＲコード", "Bluetooth", "Wi-Fi",
  "ブルートゥース", "ワイファイ", "Windows", "ウィンドウズ", "Microsoft",
  "マイクロソフト", "iPhone", "iPad", "MacBook", "Android", "iOS", "Google",
  "YouTube", "TikTok", "Instagram", "Twitter", "Facebook", "LINE",
  "来々軒", "元禄寿司", "くら寿司", "鮮度くん", "チキンラーメン", "カップヌードル",
  "日清食品", "ミツカン", "東京メトロ", "南部鉄器", "備前焼",
];

describe("Japanese challenge themes", () => {
  test("registers all 361 themes in weekly rotation order", () => {
    expect(challengeThemes).toHaveLength(361);
    expect(registeredChallengeThemeCatalog).toHaveLength(361);
    expect(challengeThemeCatalog).toEqual(registeredChallengeThemeCatalog);
    expect(challengeThemes.map(({ id }) => id)).toEqual([...challengeThemeIds]);
    expect(challengeThemes.map(({ id, label }) => ({ id, label }))).toEqual(
      challengeThemeCatalog.map(({ id, label }) => ({ id, label })),
    );
  });

  test("includes every additional theme with its Japanese display name", () => {
    for (const [id, label] of [
      ["communication-basics", "コミュニケーションの基本"],
      ["buying-computer", "パソコン購入"],
      ["buying-smartphone", "スマホ購入"],
      ["social-media", "SNS"],
      ["earphone-preferences", "イヤホンのこだわり"],
      ["grocery-shopping", "食料品の買い出し"],
      ["arithmetic-math", "算数・数学"],
      ["card-games", "カードゲーム"],
      ["medicine", "薬"],
      ["relationships", "恋愛"],
      ["fan-activities", "推し活"],
      ["cloud-services", "クラウドサービス"],
      ["walking", "散歩"],
      ["photo-stickers", "写真シール"],
      ["manga", "漫画"], ["guitar", "ギター"], ["clocks", "時計"],
      ["online-meetings", "オンライン会議"], ["lessons", "授業"], ["cram-school", "塾"],
      ["graduation", "卒業"], ["sports", "スポーツ一般"], ["swimming", "水泳"],
      ["folktales", "昔話"], ["anime", "アニメ"], ["valentines", "バレンタイン"],
      ["halloween", "ハロウィン"], ["christmas", "クリスマス"], ["massage", "マッサージ"],
    ]) {
      expect(challengeThemes.find(theme => theme.id === id)?.label).toBe(label);
    }
  });

  test("keeps displayed Arabic digits as the same literal input digits", () => {
    for (const theme of challengeThemes) {
      for (const challenge of [...theme.shortChallenges, ...theme.longChallenges]) {
        const displayedDigits = challenge.display.match(/[0-9]/g) ?? [];
        expect(challenge.reading?.match(/[0-9]/g) ?? []).toEqual(displayedDigits);
        expect(challenge.input.match(/[0-9]/g) ?? []).toEqual(displayedDigits);
      }
    }
  });

  test("does not repeat a numeric reading after literal digits in irregular counters", () => {
    for (const theme of challengeThemes) {
      const repeatedReadings = [...theme.shortChallenges, ...theme.longChallenges].flatMap(
        ({ reading }) => reading?.match(/\d(?:ひとり|ふたり|ふつか|ついたち)/gu) ?? [],
      );
      expect({ theme: theme.id, repeatedReadings }).toEqual({ theme: theme.id, repeatedReadings: [] });
    }
  });

  test("keeps known brand and product names out of Japanese prompts and theme labels", () => {
    for (const theme of challengeThemes) {
      const text = [theme.label, ...theme.shortChallenges.map(({ display }) => display),
        ...theme.longChallenges.map(({ display }) => display)].join("\n").toLowerCase();
      const found = knownBrandNames.filter(name => text.includes(name.toLowerCase()));

      expect({ theme: theme.id, found }).toEqual({ theme: theme.id, found: [] });
    }
  });

  test("provides forty unique 15-to-30-character short prompts per theme", () => {
    for (const theme of challengeThemes) {
      expect(theme.shortChallenges).toHaveLength(40);
      const displays = theme.shortChallenges.map(({ display }) => display);
      expect(new Set(displays).size).toBe(40);
      expect(displays.every((display) => displayLength(display) >= 15 && displayLength(display) <= 30))
        .toBe(true);
      expect(theme.shortChallenges.every(({ input, reading }) => Boolean(input && reading))).toBe(true);
    }
  });

  test("provides ten unique 300-to-600-character long prompts per theme", () => {
    for (const theme of challengeThemes) {
      expect(theme.longChallenges).toHaveLength(10);
      const displays = theme.longChallenges.map(({ display }) => display);
      expect(new Set(displays).size).toBe(10);
      expect(displays.every((display) => displayLength(display) >= 300 && displayLength(display) <= 600))
        .toBe(true);
      expect(theme.longChallenges.every(({ input, reading }) => Boolean(input && reading))).toBe(true);
    }
  });

  test("uses the contextual reading おそわる in the new and refreshed themes", async () => {
    const ids = [...dailyAndAcademicThemeCatalog.map(([id]) => id), "clocks", "earphone-preferences"];
    const failures: string[] = [];
    for (const id of ids) for (const kind of ["practice", "production"]) {
      const source = await Bun.file(new URL(`./challenge-data/themes/${id}-${kind}.txt`, import.meta.url)).text();
      if (/\[教\]\((?:おし|おしえ)\)わ|\[教わ[^\]]*\]\(おし[^)]*\)/u.test(source)) failures.push(`${id}/${kind}`);
    }
    expect(failures).toEqual([]);
  });
});
