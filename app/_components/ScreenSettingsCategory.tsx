"use client";

import { Activity, Focus, MonitorCog, Moon, Sun } from "lucide-react";
import { appLanguages } from "../_lib/locale-catalogs";
import { isAppLanguage } from "../_lib/locale-codes";
import { css } from "../_lib/css-module";
import { useI18n } from "../_lib/i18n";
import type { AppSettings } from "../_lib/types";
import { visualStyleOptions } from "../_lib/visual-themes";
import { SelectSoundLink } from "./SelectSoundLink";
import styles from "./SettingsScreen.module.css";

const stylePreviewSwatches = {
  chronograph: ["#0c1016", "#f2b749", "#3dd9a5"],
  editorial: ["#f5f2eb", "#b84228", "#1f7a56"],
  monolith: ["#17191e", "#4cc2ff", "#48d597"],
} as const;

export function ScreenSettingsCategory({
  settings,
  onChange,
}: {
  settings: AppSettings;
  onChange: (settings: Partial<AppSettings>) => void;
}) {
  const { t } = useI18n();

  return (
    <section className={css(styles, "settings-category")} aria-labelledby="screen-settings">
      <h3 className={css(styles, "settings-category-title")} id="screen-settings">
        {t("画面")}
      </h3>
      <div className={css(styles, "settings-category-list")}>
        <section className={css(styles, "settings-row")} aria-labelledby="theme-setting">
          <div>
            <h4 id="theme-setting">{t("テーマ")}</h4>
            <p>{t("表示テーマを切り替える")}</p>
          </div>
          <div className={css(styles, "theme-segmented")} role="group" aria-label={t("theme")}>
            <button
              aria-pressed={settings.theme === "dark"}
              className={settings.theme === "dark" ? css(styles, "selected") : ""}
              onClick={() => onChange({ theme: "dark" })}
              type="button"
            >
              <Moon size={16} />
              {t("Dark")}
            </button>
            <button
              aria-pressed={settings.theme === "light"}
              className={settings.theme === "light" ? css(styles, "selected") : ""}
              onClick={() => onChange({ theme: "light" })}
              type="button"
            >
              <Sun size={16} />
              {t("Light")}
            </button>
          </div>
        </section>

        <section className={css(styles, "settings-row visual-style-row")} aria-labelledby="visual-style-setting">
          <div>
            <h4 id="visual-style-setting">{t("外観スタイル")}</h4>
            <p>{t("配色と質感のスタイルを切り替える")}</p>
          </div>
          <div
            className={css(styles, "visual-style-grid")}
            role="group"
            aria-label={t("外観スタイル")}
          >
            {visualStyleOptions.map((option) => {
              const selected = settings.visualStyle === option.id;
              const swatches = stylePreviewSwatches[option.id];

              return (
                <button
                  aria-pressed={selected}
                  className={css(styles, "visual-style-card", selected ? "selected" : "")}
                  key={option.id}
                  onClick={() => onChange({ visualStyle: option.id })}
                  type="button"
                >
                  <span className={css(styles, "visual-style-swatches")} aria-hidden="true">
                    {swatches.map((color) => (
                      <span key={color} style={{ backgroundColor: color }} />
                    ))}
                  </span>
                  <strong>{t(option.label)}</strong>
                </button>
              );
            })}
          </div>
        </section>

        <section className={css(styles, "settings-row")} aria-labelledby="typing-layout-setting">
          <div>
            <h4 id="typing-layout-setting">{t("タイピング表示モード")}</h4>
            <p>{t("入力中は集中表示を基本とし、配信・分析用にライブ計測の常時表示へ切り替えられます。")}</p>
          </div>
          <div
            className={css(styles, "theme-segmented")}
            role="group"
            aria-label={t("タイピング表示モード")}
          >
            <button
              aria-pressed={settings.typingLayoutMode === "focus"}
              className={settings.typingLayoutMode === "focus" ? css(styles, "selected") : ""}
              onClick={() => onChange({ typingLayoutMode: "focus" })}
              type="button"
            >
              <Focus size={15} />
              {t("フォーカス")}
            </button>
            <button
              aria-pressed={settings.typingLayoutMode === "telemetry"}
              className={settings.typingLayoutMode === "telemetry" ? css(styles, "selected") : ""}
              onClick={() => onChange({ typingLayoutMode: "telemetry" })}
              type="button"
            >
              <Activity size={15} />
              {t("配信・計測")}
            </button>
          </div>
        </section>

        <section className={css(styles, "settings-row")} aria-labelledby="app-language-setting">
          <div>
            <h4 id="app-language-setting">{t("アプリの表示言語")}</h4>
            <p>{t("画面に表示する言語を選択します。練習する言語はモード選択画面で変更できます。")}</p>
          </div>
          <label className={css(styles, "appLanguageSelect")}>
            <select
              aria-label={t("アプリの表示言語")}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (isAppLanguage(value)) onChange({ appLanguage: value });
              }}
              value={settings.appLanguage}
            >
              {appLanguages.map(({ code, name }) => (
                <option key={code} value={code} lang={code} dir="auto">
                  {name}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className={css(styles, "settings-row settings-link-row")} aria-labelledby="screen-preview-setting">
          <div>
            <h4 id="screen-preview-setting">{t("入力画面と入力方式")}</h4>
            <p>{t("練習画面のモックを見ながら入力方式と表示を調整する")}</p>
          </div>
          <SelectSoundLink
            aria-label={t("入力画面と入力方式")}
            className={css(styles, "settings-row-link")}
            href="/settings/screen"
            soundSettings={settings}
          >
            <MonitorCog size={17} />
            {t("開く")}
          </SelectSoundLink>
        </section>
      </div>
    </section>
  );
}
