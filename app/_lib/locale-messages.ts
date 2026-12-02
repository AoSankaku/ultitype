import { getLocaleCatalog } from "./locale-catalogs";
import type { AppLanguage } from "./locale-codes";

export type TranslationParams = Record<string, string | number>;

export function translate(language: AppLanguage, text: string, params: TranslationParams = {}) {
  const translated = getLocaleCatalog(language)?.messages[text]
    ?? getLocaleCatalog("en")?.messages[text] ?? getLocaleCatalog("ja")?.messages[text] ?? text;
  return translated.replace(/\{([\w]+)\}/gu, (placeholder, key: string) =>
    Object.hasOwn(params, key) ? String(params[key]) : placeholder,
  );
}
