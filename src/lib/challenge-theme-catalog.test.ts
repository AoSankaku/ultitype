import { expect, test } from "bun:test";
import { additionalThemeCatalog, challengeThemeCatalog, challengeThemeGroupOrder, countryThemeCatalog,
  dailyAndAcademicThemeCatalog, generalThemeCatalog, generalThemeGroups, prefectureThemeCatalog } from "./challenge-theme-catalog";

test("covers every prefecture, all 194 foreign countries, and fifteen requested general themes", () => {
  expect(prefectureThemeCatalog).toHaveLength(47);
  expect(generalThemeCatalog).toHaveLength(15);
  expect(Object.fromEntries(Object.entries(countryThemeCatalog).map(([region, countries]) => [region, countries.length])))
    .toEqual({ europe: 44, africa: 54, asia: 47, "north-america": 23, "south-america": 12, oceania: 14 });
  const countries = Object.values(countryThemeCatalog).flat();
  expect(countries).toHaveLength(194);
  expect(new Set(countries.map(([code]) => code)).size).toBe(194);
  expect(countries.some(([code]) => code === ("jp" as string))).toBe(false);
  expect(countries.some(([code]) => code === "va")).toBe(true);
  expect(countries.some(([code]) => code === "ps")).toBe(true);
  expect(additionalThemeCatalog).toHaveLength(38);
  expect(dailyAndAcademicThemeCatalog).toHaveLength(44);
  expect(challengeThemeCatalog).toHaveLength(361);
  expect(new Set(challengeThemeCatalog.map(({ id }) => id)).size).toBe(361);
  for (const id of ["clocks", "earphone-preferences"]) {
    expect(challengeThemeCatalog.filter(theme => theme.id === id)).toHaveLength(1);
  }
  expect(challengeThemeCatalog.find(theme => theme.id === "mathematics")?.label).toBe("数学");
  expect(challengeThemeCatalog.find(theme => theme.id === "arithmetic-math")?.label).toBe("算数・数学");
  expect(challengeThemeCatalog.find(theme => theme.id === "science")?.label).toBe("科学");
  expect(challengeThemeCatalog.at(-1)?.id).toBe("typing-tips");
});

test("categorizes every non-travel theme exactly once without changing the established weekly order", () => {
  const grouped = Object.values(generalThemeGroups).flat();
  const general = challengeThemeCatalog.filter(({ id }) => !id.startsWith("travel-") && id !== "typing-tips");
  expect(grouped).toHaveLength(119);
  expect(new Set(grouped).size).toBe(119);
  expect(general.map(({ id }) => id).sort()).toEqual([...grouped].sort());
  for (const theme of challengeThemeCatalog) expect(challengeThemeGroupOrder).toContain(theme.group);
  expect(new Set(challengeThemeGroupOrder).size).toBe(25);
  expect(challengeThemeCatalog[0].id).toBe("english-learning");
  expect(challengeThemeCatalog[37].id).toBe("travel-jp-hokkaido");
  expect(challengeThemeCatalog[278].id).toBe("diary");
  expect(challengeThemeCatalog[315].id).toBe("hot-springs");
  expect(challengeThemeCatalog[316].id).toBe("rice-side-dishes");
  expect(challengeThemeCatalog[359].id).toBe("health-sciences");
});
