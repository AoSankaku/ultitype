"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getAppDirection, type AppLanguage } from "./locale-codes";
import { getLocaleCatalog, loadLocaleCatalog } from "./locale-catalogs";
import { translate, type TranslationParams } from "./locale-messages";

export { translate, type TranslationParams } from "./locale-messages";

type LocaleContextValue = {
  language: AppLanguage;
  t: (text: string, params?: TranslationParams) => string;
};

const LocaleContext = createContext<LocaleContextValue>({
  language: "ja",
  t: (text, params) => translate("ja", text, params),
});

export function LocaleProvider({
  language: requestedLanguage, ready = true, children,
}: {
  language: AppLanguage;
  ready?: boolean;
  children: ReactNode | ((language: AppLanguage) => ReactNode);
}) {
  const [loadResult, setLoadResult] = useState<{ language: AppLanguage; failed: boolean }>();
  const lastVisibleLanguage = useRef<AppLanguage>("ja");
  const catalog = getLocaleCatalog(requestedLanguage);
  const language = catalog ? requestedLanguage : lastVisibleLanguage.current;
  const failed = !catalog && loadResult?.language === requestedLanguage && loadResult.failed;

  useEffect(() => {
    if (!ready || catalog) return;
    let cancelled = false;
    void loadLocaleCatalog(requestedLanguage).then(
      () => { if (!cancelled) setLoadResult({ language: requestedLanguage, failed: false }); },
      () => { if (!cancelled) setLoadResult({ language: requestedLanguage, failed: true }); },
    );
    return () => { cancelled = true; };
  }, [catalog, ready, requestedLanguage]);

  useLayoutEffect(() => {
    if (!ready || (!catalog && !failed)) return;
    lastVisibleLanguage.current = language;
    const root = document.documentElement;
    root.lang = language;
    root.dir = getAppDirection(language);
    root.dataset.appLanguage = language;
    // This layout effect runs after the translated DOM is committed, before paint.
    delete root.dataset.localePending;
    root.toggleAttribute("data-locale-load-failed", Boolean(failed));
  }, [catalog, failed, language, ready]);

  const value = useMemo<LocaleContextValue>(
    () => ({ language, t: (text, params) => translate(language, text, params) }),
    [language],
  );

  return (
    <LocaleContext.Provider value={value}>
      {typeof children === "function" ? children(language) : children}
    </LocaleContext.Provider>
  );
}

export function useI18n() {
  return useContext(LocaleContext);
}
