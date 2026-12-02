import ja from "@/locales/ja.yaml";
import en from "@/locales/en.yaml";
import { appLanguageCodes, getAppDirection, type AppLanguage } from "./locale-codes";

export type LocaleCatalog = {
  meta: { code: string; name: string; direction: "ltr" | "rtl" };
  messages: Record<string, string>;
};

const catalogs: Partial<Record<AppLanguage, LocaleCatalog>> = { ja, en };
const pendingCatalogs = new Map<AppLanguage, Promise<LocaleCatalog>>();

export function getLocaleCatalog(language: AppLanguage) {
  return catalogs[language];
}

export function loadLocaleCatalog(language: AppLanguage): Promise<LocaleCatalog> {
  const catalog = getLocaleCatalog(language);
  if (catalog) return Promise.resolve(catalog);

  const pending = pendingCatalogs.get(language);
  if (pending) return pending;

  const request = (import(`../../locales/${language}.yaml`) as Promise<{ default: LocaleCatalog }>)
    .then(({ default: loaded }) => {
      catalogs[language] = loaded;
      return loaded;
    })
    .finally(() => pendingCatalogs.delete(language));
  pendingCatalogs.set(language, request);
  return request;
}

const nativeLanguageNames: Record<AppLanguage, string> = {
  ja: "日本語", en: "English", "zh-CN": "简体中文（中国）", "zh-TW": "繁體中文（台灣）",
  "zh-HK": "繁體中文（香港）", hi: "हिन्दी", es: "Español", fr: "Français", de: "Deutsch",
  "pt-BR": "Português (Brasil)", "pt-PT": "Português (Portugal)", ru: "Русский", ar: "العربية",
  id: "Bahasa Indonesia", ko: "한국어", vi: "Tiếng Việt", tr: "Türkçe", it: "Italiano",
  pl: "Polski", cs: "Čeština", ms: "Bahasa Melayu", ro: "Română",
};

export const appLanguages = appLanguageCodes.map(code => ({
  code,
  name: nativeLanguageNames[code],
  direction: getAppDirection(code),
}));
