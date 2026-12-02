import { describe, expect, test } from "bun:test";
import { verifyUiLocales } from "../../scripts/verify-ui-locales";
import { appLanguageCodes } from "./locale-codes";
import { appLanguages, getLocaleCatalog, loadLocaleCatalog } from "./locale-catalogs";
import { translate } from "./locale-messages";

describe("YAML UI catalogs", () => {
  test("keeps every locale complete, nonempty, and consistent in interpolation parameters", () => {
    expect(verifyUiLocales()).toEqual({ locales: 22, messages: Object.keys(getLocaleCatalog("en")!.messages).length });
  });
  test("loads each catalog on demand and keeps native names and regional choices", async () => {
    expect(appLanguages.map(({ code }) => code)).toEqual([...appLanguageCodes]);
    expect(appLanguages.find(({ code }) => code === "ar")?.direction).toBe("rtl");
    for (const language of appLanguageCodes) {
      const catalog = await loadLocaleCatalog(language);
      expect(catalog.meta).toEqual(appLanguages.find(({ code }) => code === language)!);
      expect(translate(language, "設定")).toBe(catalog.messages["設定"]);
      expect(translate(language, "share.intro", { mode: "Flow" })).toContain("Flow");
      expect(translate(language, "share.intro", { mode: "Flow" })).not.toContain("{mode}");
    }
  });
});
