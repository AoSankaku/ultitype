import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ChallengeThemeSelector } from "./ChallengeThemeSelector";
import { registeredChallengeThemeCatalog } from "@/src/lib/challenge-theme-registration";

describe("ChallengeThemeSelector", () => {
  test("offers every theme in a dropdown with automatic selection in development", () => {
    const markup = renderToStaticMarkup(
      <ChallengeThemeSelector
        isDevelopment
        isThemeOverride={false}
        selectedThemeId="english-learning"
        weeklyThemeId="english-learning"
        onSelectTheme={() => undefined}
      />,
    );

    for (const label of [
      "自動（日本時間・毎週月曜6時）",
      "英語学習",
      "魚の種類",
      "回転すし",
      "高級寿司",
      "ラーメンの歴史",
      "ラーメンの種類",
      "音楽のジャンル",
      "通勤電車",
      "コミュニケーションの基本",
      "パソコン購入",
      "スマホ購入",
      "SNS",
      "イヤホンのこだわり",
      "食料品の買い出し",
      "算数・数学",
      "カードゲーム",
      "薬",
      "恋愛",
      "推し活",
      "クラウドサービス",
      "散歩",
      "写真シール",
      "漫画", "ギター", "時計", "オンライン会議", "授業", "塾", "卒業", "スポーツ一般",
      "水泳", "昔話", "アニメ", "バレンタイン", "ハロウィン", "クリスマス", "マッサージ",
      "北海道", "岡山県",
      "タイピングのコツ",
    ]) {
      expect(markup).toContain(label);
    }
    expect(markup).toContain("<select");
    expect(markup).toContain('aria-label="課題テーマ"');
    expect(markup.match(/<option /g)).toHaveLength(362);
    expect(markup.match(/<optgroup /g)).toHaveLength(25);
    expect(markup).toContain('<optgroup label="国内旅行">');
    for (const { id } of registeredChallengeThemeCatalog) expect(markup).toContain(`<option value="${id}"`);
    expect(markup).toContain('<option value="auto" selected="">');
    expect(markup).not.toContain("<button");
  });

  test("places new and existing themes in meaningful categories", () => {
    const markup = renderToStaticMarkup(
      <ChallengeThemeSelector isDevelopment isThemeOverride selectedThemeId="earthquake-evacuation"
        weeklyThemeId="english-learning" onSelectTheme={() => undefined} />,
    );
    const groups = new Map([...markup.matchAll(/<optgroup label="([^"]+)">([\s\S]*?)<\/optgroup>/g)]
      .map(([, label, options]) => [label, options]));
    for (const [group, ids] of [
      ["暮らし・記録", ["diary", "hot-springs"]], ["IT・ウェブ", ["backup", "app-development", "cloud-services"]],
      ["学び・学校", ["english-learning", "university-life"]], ["学問・データ", ["statistics", "mathematics", "logic"]],
      ["人文・社会科学", ["psychology", "economics", "education-studies"]],
      ["自然科学", ["astronomy", "science", "fisheries-science"]],
      ["工学・ものづくり", ["3d-printing", "electronic-engineering"]],
      ["医療・保健", ["medical-science", "nursing"]], ["ゲーム・遊び", ["card-games", "sandbox-games", "fps-games"]],
      ["趣味・エンタメ", ["manga", "live-music"]], ["季節・行事", ["obon", "christmas"]],
      ["健康・安全", ["earthquake-evacuation", "medicine"]],
    ] as const) {
      for (const id of ids) expect(groups.get(group)).toContain(`value="${id}"`);
    }
    expect(markup).toContain('<option value="earthquake-evacuation" selected="">地震と避難</option>');
    expect(markup).toContain("選択中：地震と避難");
  });

  test("keeps the manually selected theme selected in the dropdown", () => {
    const markup = renderToStaticMarkup(
      <ChallengeThemeSelector
        isDevelopment
        isThemeOverride
        selectedThemeId="medicine"
        weeklyThemeId="fish-types"
        onSelectTheme={() => undefined}
      />,
    );

    expect(markup).toContain('<option value="medicine" selected="">');
    expect(markup).not.toContain('<option value="auto" selected="">');
    expect(markup).toContain("魚の種類（今週）");
    expect(markup).toContain("選択中：薬");
  });

  test("groups country themes under all six regions and preserves a selected country", () => {
    const markup = renderToStaticMarkup(
      <ChallengeThemeSelector
        isDevelopment
        isThemeOverride
        selectedThemeId="travel-fr"
        weeklyThemeId="english-learning"
        onSelectTheme={() => undefined}
      />,
    );

    for (const region of ["ヨーロッパ", "アフリカ", "アジア", "北アメリカ", "南アメリカ", "オセアニア"]) {
      expect(markup).toContain(`<optgroup label="国外旅行・${region}">`);
    }
    for (const id of ["travel-fr", "travel-eg", "travel-th", "travel-us", "travel-br", "travel-au"]) {
      expect(markup).toContain(`<option value="${id}"`);
    }
    expect(markup).toContain('<option value="travel-fr" selected="">');
    expect(markup).toContain('<option value="travel-fr" selected="">フランス</option>');
    expect(markup).toContain("選択中：国外旅行・フランス");
  });

  test("shows a weekly country theme without development controls in production", () => {
    const markup = renderToStaticMarkup(
      <ChallengeThemeSelector
        isDevelopment={false}
        isThemeOverride={false}
        selectedThemeId="travel-fr"
        weeklyThemeId="travel-eg"
        onSelectTheme={() => undefined}
      />,
    );

    expect(markup).toContain("国外旅行・エジプト");
    expect(markup).not.toContain("<select");
  });

  test("shows the weekly theme and Monday update time outside development", () => {
    const markup = renderToStaticMarkup(
      <ChallengeThemeSelector
        isDevelopment={false}
        isThemeOverride={false}
        selectedThemeId="typing-tips"
        weeklyThemeId="photo-stickers"
        onSelectTheme={() => undefined}
      />,
    );

    expect(markup).toContain("今週のテーマ：");
    expect(markup).toContain("写真シール");
    expect(markup).toContain("日本時間・毎週月曜6時に更新");
    expect(markup).not.toContain("課題テーマ");
    expect(markup).not.toContain("button");
    expect(markup).not.toContain("<select");
  });
});
