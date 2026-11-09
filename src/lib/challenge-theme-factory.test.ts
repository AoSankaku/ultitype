import { expect, test } from "bun:test";
import { createChallengeTheme } from "./challenge-theme-factory";

const document = (text: string) => `---\ntype: "ultitype_sentence_short"\n---\n\n${text}\n`;

test("keeps metadata usable without parsing unused challenge collections", () => {
  const theme = createChallengeTheme("clocks", "時計", document("[時](とき)。"), document("[余分な[注釈](ちゅうしゃく)"));

  expect(theme.id).toBe("clocks");
  expect(theme.label).toBe("時計");
  expect(theme.shortChallenges[0]?.display).toBe("時。");
  expect(() => theme.longChallenges).toThrow("nested annotation");
});

test("reuses each parsed collection across session reads", () => {
  const theme = createChallengeTheme("clocks", "時計", document("[時](とき)。"), document("[時計](とけい)を[見](み)る。"));

  expect(theme.shortChallenges).toBe(theme.shortChallenges);
  expect(theme.longChallenges).toBe(theme.longChallenges);
  expect(theme.longChallenges[0]?.display).toBe("時計を見る。");
});
