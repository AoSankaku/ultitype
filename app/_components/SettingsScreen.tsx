"use client";

import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  MonitorCog,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";
import { clampInteger } from "../_lib/challenge-utils-core";
import { appLanguages } from "../_lib/locale-catalogs";
import { isAppLanguage } from "../_lib/locale-codes";
import { css } from "../_lib/css-module";
import { useI18n } from "../_lib/i18n";
import { useChromeActiveTabMuted, useTypingSounds } from "../_lib/typing-sounds";
import type { AppSettings, LocalDataClearScope } from "../_lib/types";
import { SelectSoundLink } from "./SelectSoundLink";
import styles from "./SettingsScreen.module.css";

type SettingsScreenProps = {
  browserTabMuted?: boolean | null;
  settings: AppSettings;
  onBack: () => void;
  onChange: (settings: Partial<AppSettings>) => void;
  onClearLocalData: (scope: LocalDataClearScope) => void;
};

const clearLocalDataConfirmMessages: Record<LocalDataClearScope, string> = {
  "user-data": "スコアと履歴だけを削除します。設定は残します。よろしいですか？",
  settings: "設定をすべて初期値に戻します。スコアと履歴は残します。よろしいですか？",
  all: "スコア、履歴、設定をすべて削除します。よろしいですか？",
};

export function SettingsScreen({
  browserTabMuted,
  settings,
  onBack,
  onChange,
  onClearLocalData,
}: SettingsScreenProps) {
  const { t } = useI18n();
  const playTypingSound = useTypingSounds(settings);
  const detectedBrowserTabMuted = useChromeActiveTabMuted();
  const soundControlsDisabled = browserTabMuted ?? detectedBrowserTabMuted ?? false;

  function handleBack() {
    playTypingSound("back");
    onBack();
  }

  function updateIdleRetireSeconds(nextValue: number) {
    onChange({
      idleRetireSeconds: Math.min(120, Math.max(0, nextValue)),
    });
  }

  function updateConsecutiveMistypeRetireCount(nextValue: number) {
    onChange({
      consecutiveMistypeRetireCount: Math.min(50, Math.max(0, nextValue)),
    });
  }

  function updateAccuracyRetireBorderPercent(nextValue: number) {
    onChange({
      accuracyRetireBorderPercent: Math.min(100, Math.max(0, nextValue)),
    });
  }

  function updateNextChallengePreviewLength(nextValue: number) {
    onChange({
      nextChallengePreviewLength: Math.min(40, Math.max(0, nextValue)),
    });
  }

  function updateSoundVolume(nextValue: string) {
    onChange({
      soundVolume: clampInteger(nextValue, 0, 100) / 100,
    });
  }

  function handleClearLocalData(scope: LocalDataClearScope) {
    if (window.confirm(t(clearLocalDataConfirmMessages[scope]))) {
      onClearLocalData(scope);
    }
  }

  return (
    <section className={css(styles, "settings-screen")} aria-label={t("settings")}>
      <div className={css(styles, "settings-head")}>
        <div>
          <div className={css(styles, "panel-heading")}>
            <Settings size={18} />
            <span>{t("Settings")}</span>
          </div>
          <h2>{t("設定")}</h2>
        </div>
        <button className={css(styles, "icon-button")} onClick={handleBack} title={t("戻る")} type="button">
          <ArrowLeft size={18} />
        </button>
      </div>

      <div className={css(styles, "settings-list")}>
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
                  <Moon size={17} />
                  {t("Dark")}
                </button>
                <button
                  aria-pressed={settings.theme === "light"}
                  className={settings.theme === "light" ? css(styles, "selected") : ""}
                  onClick={() => onChange({ theme: "light" })}
                  type="button"
                >
                  <Sun size={17} />
                  {t("Light")}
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
                    <option key={code} value={code} lang={code} dir="auto">{name}</option>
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
                <MonitorCog size={18} />
                {t("開く")}
              </SelectSoundLink>
            </section>
          </div>
        </section>

        <section className={css(styles, "settings-category")} aria-labelledby="sound-settings">
          <h3 className={css(styles, "settings-category-title")} id="sound-settings">
            {t("サウンド")}
          </h3>
          <div className={css(styles, "settings-category-list")}>
            <section className={css(styles, "settings-row sound-settings-row")} aria-labelledby="sound-setting">
              <div>
                <h4 id="sound-setting">{t("サウンド")}</h4>
                <p>{t("タイプ音とUI/結果音の音量、カテゴリ別のON/OFFを調整します。")}</p>
              </div>
              <div className={css(styles, "sound-settings-controls")} aria-disabled={soundControlsDisabled}>
                <label className={css(styles, "sound-volume-control")}>
                  <span>{t("音量")}</span>
                  <input
                    aria-label={t("音量")}
                    disabled={soundControlsDisabled}
                    max={100}
                    min={0}
                    onChange={(event) => updateSoundVolume(event.currentTarget.value)}
                    step={1}
                    type="range"
                    value={Math.round(settings.soundVolume * 100)}
                  />
                  <strong>{Math.round(settings.soundVolume * 100)}%</strong>
                </label>
                <div className={css(styles, "sound-toggle-list")}>
                  <label className={css(styles, "sound-toggle-item")}>
                    <span>{t("タイプ音")}</span>
                    <span className={css(styles, "toggle-control")}>
                      <input
                        checked={settings.typingSoundEnabled}
                        disabled={soundControlsDisabled}
                        onChange={(event) =>
                          onChange({ typingSoundEnabled: event.currentTarget.checked })
                        }
                        type="checkbox"
                      />
                      <span aria-hidden="true" />
                    </span>
                  </label>
                  <label className={css(styles, "sound-toggle-item")}>
                    <span>{t("UI/結果音")}</span>
                    <span className={css(styles, "toggle-control")}>
                      <input
                        checked={settings.uiSoundEnabled}
                        disabled={soundControlsDisabled}
                        onChange={(event) =>
                          onChange({ uiSoundEnabled: event.currentTarget.checked })
                        }
                        type="checkbox"
                      />
                      <span aria-hidden="true" />
                    </span>
                  </label>
                </div>
              </div>
            </section>
          </div>
        </section>

        <section className={css(styles, "settings-category")} aria-labelledby="auto-retire-settings">
          <h3 className={css(styles, "settings-category-title")} id="auto-retire-settings">
            {t("自動リタイア")}
          </h3>
          <div className={css(styles, "settings-category-list")}>
            <section className={css(styles, "settings-row")} aria-labelledby="idle-retire-setting">
              <div>
                <h4 id="idle-retire-setting">{t("無入力リタイア")}</h4>
                <p>{t("0 秒で無効")}</p>
              </div>
              <div className={css(styles, "number-control")}>
                <input
                  aria-label={t("無入力リタイア秒数")}
                  min={0}
                  max={120}
                  onChange={(event) =>
                    onChange({
                      idleRetireSeconds: clampInteger(event.currentTarget.value, 0, 120),
                    })
                  }
                  step={1}
                  type="number"
                  value={settings.idleRetireSeconds}
                />
                <span>{t("秒")}</span>
                <div className={css(styles, "number-stepper")} aria-label={t("秒数を調整")}>
                  <button
                    aria-label={t("1秒増やす")}
                    onClick={() => updateIdleRetireSeconds(settings.idleRetireSeconds + 1)}
                    type="button"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    aria-label={t("1秒減らす")}
                    disabled={settings.idleRetireSeconds <= 0}
                    onClick={() => updateIdleRetireSeconds(settings.idleRetireSeconds - 1)}
                    type="button"
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>
              </div>
            </section>

            <section
              className={css(styles, "settings-row")}
              aria-labelledby="consecutive-mistype-retire-setting"
            >
              <div>
                <h4 id="consecutive-mistype-retire-setting">{t("連続誤打鍵リタイア")}</h4>
                <p>{t("0 打鍵で無効")}</p>
              </div>
              <div className={css(styles, "number-control")}>
                <input
                  aria-label={t("連続誤打鍵数")}
                  min={0}
                  max={50}
                  onChange={(event) =>
                    updateConsecutiveMistypeRetireCount(
                      clampInteger(event.currentTarget.value, 0, 50),
                    )
                  }
                  step={1}
                  type="number"
                  value={settings.consecutiveMistypeRetireCount}
                />
                <span>{t("打鍵")}</span>
              </div>
            </section>

            <section className={css(styles, "settings-row")} aria-labelledby="accuracy-retire-border-setting">
              <div>
                <h4 id="accuracy-retire-border-setting">{t("正誤率ボーダー")}</h4>
                <p>{t("0% で無効")}</p>
              </div>
              <div className={css(styles, "number-control")}>
                <input
                  aria-label={t("正誤率ボーダー")}
                  min={0}
                  max={100}
                  onChange={(event) =>
                    updateAccuracyRetireBorderPercent(
                      clampInteger(event.currentTarget.value, 0, 100),
                    )
                  }
                  step={1}
                  type="number"
                  value={settings.accuracyRetireBorderPercent}
                />
                <span>%</span>
              </div>
            </section>
          </div>
        </section>

        <section className={css(styles, "settings-category")} aria-labelledby="other-settings">
          <h3 className={css(styles, "settings-category-title")} id="other-settings">
            {t("その他の設定")}
          </h3>
          <div className={css(styles, "settings-category-list")}>
            <section className={css(styles, "settings-row")} aria-labelledby="next-challenge-preview-setting">
              <div>
                <h4 id="next-challenge-preview-setting">{t("次の課題の表示文字数")}</h4>
                <p>{t("短文練習モードで次に出る課題文の冒頭を表示する。0文字で非表示")}</p>
              </div>
              <div className={css(styles, "number-control")}>
                <input
                  aria-label={t("次の課題の表示文字数")}
                  min={0}
                  max={40}
                  onChange={(event) =>
                    onChange({
                      nextChallengePreviewLength: clampInteger(
                        event.currentTarget.value,
                        0,
                        40,
                      ),
                    })
                  }
                  step={1}
                  type="number"
                  value={settings.nextChallengePreviewLength}
                />
                <span>{t("文字")}</span>
                <div className={css(styles, "number-stepper")} aria-label={t("次の課題の表示文字数を調整")}>
                  <button
                    aria-label={t("次の課題の表示文字数を増やす")}
                    disabled={settings.nextChallengePreviewLength >= 40}
                    onClick={() =>
                      updateNextChallengePreviewLength(
                        settings.nextChallengePreviewLength + 1,
                      )
                    }
                    type="button"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    aria-label={t("次の課題の表示文字数を減らす")}
                    disabled={settings.nextChallengePreviewLength <= 0}
                    onClick={() =>
                      updateNextChallengePreviewLength(
                        settings.nextChallengePreviewLength - 1,
                      )
                    }
                    type="button"
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>
              </div>
            </section>
          </div>
        </section>

        <section className={css(styles, "settings-category")} aria-labelledby="danger-settings">
          <h3 className={css(styles, "settings-category-title")} id="danger-settings">
            {t("危険な操作")}
          </h3>
          <div className={css(styles, "settings-category-list")}>
            <section className={css(styles, "settings-row danger-row")} aria-labelledby="clear-local-data-setting">
              <div>
                <h4 id="clear-local-data-setting">{t("データと設定を消去")}</h4>
                <p>{t("ユーザーデータだけの削除、設定だけの初期化、またはその両方を選ぶ")}</p>
              </div>
              <div className={css(styles, "danger-actions")}>
                <button
                  className={css(styles, "danger-button")}
                  data-clear-scope="user-data"
                  onClick={() => handleClearLocalData("user-data")}
                  type="button"
                >
                  <Trash2 size={17} />
                  {t("ユーザーデータ")}
                </button>
                <button
                  className={css(styles, "danger-button secondary-danger-button")}
                  data-clear-scope="settings"
                  onClick={() => handleClearLocalData("settings")}
                  type="button"
                >
                  <RotateCcw size={17} />
                  {t("設定を初期化")}
                </button>
                <button
                  className={css(styles, "danger-button")}
                  data-clear-scope="all"
                  onClick={() => handleClearLocalData("all")}
                  type="button"
                >
                  <Trash2 size={17} />
                  {t("両方")}
                </button>
              </div>
            </section>
          </div>
        </section>
      </div>
    </section>
  );
}
