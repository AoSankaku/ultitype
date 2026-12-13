"use client";

import { ArrowUpRight, Lock } from "lucide-react";
import Link from "next/link";
import { modes, type ModeId, type TypingMode } from "@/src/lib/typing";
import { challengeLanguages } from "../_lib/constants";
import { css } from "../_lib/css-module";
import { getModePath } from "../_lib/mode-routes";
import { useI18n } from "../_lib/i18n";
import { modeIcons } from "../_lib/mode-icons";
import {
  ALPHA_PRODUCTION_LOCK_MESSAGE,
  type ProductionModeId,
  type ProductionModePlayability,
} from "../_lib/release-gates";
import { type SoundSettings, useTypingSounds } from "../_lib/typing-sounds";
import type { ChallengeLanguage, ProductionDuration } from "../_lib/types";
import type { ChallengeThemeId } from "../_lib/challenge-theme-schedule";
import { ChallengeThemeSelector } from "./ChallengeThemeSelector";
import styles from "./ModeSelectScreen.module.css";

type ModeSelectScreenProps = {
  challengeLanguage: ChallengeLanguage;
  productionDuration: ProductionDuration;
  productionDurations: readonly ProductionDuration[];
  productionPlayableModes: ProductionModePlayability;
  productionUnlocked: boolean;
  selectedChallengeThemeId?: ChallengeThemeId;
  weeklyChallengeThemeId?: ChallengeThemeId;
  challengeThemeOverride?: boolean;
  challengeThemeSelectorEnabled?: boolean;
  soundSettings: SoundSettings;
  onChangeChallengeLanguage: (language: ChallengeLanguage) => void;
  onProductionDurationChange: (duration: ProductionDuration) => void;
  onSelectChallengeTheme?: (themeId: ChallengeThemeId | null) => void;
  onSelectMode?: (modeId: ModeId) => void;
};

export function ModeSelectScreen({
  challengeLanguage,
  productionDuration,
  productionDurations,
  productionPlayableModes,
  productionUnlocked,
  selectedChallengeThemeId,
  weeklyChallengeThemeId,
  challengeThemeOverride = false,
  challengeThemeSelectorEnabled = false,
  soundSettings,
  onChangeChallengeLanguage,
  onProductionDurationChange,
  onSelectChallengeTheme,
  onSelectMode,
}: ModeSelectScreenProps) {
  const { t } = useI18n();
  const playTypingSound = useTypingSounds(soundSettings);

  function handleSelectMode(modeId: ModeId) {
    playTypingSound("select");
    onSelectMode?.(modeId);
  }

  function handleLanguageChange(language: ChallengeLanguage) {
    if (challengeLanguage !== language) {
      playTypingSound("select");
    }

    onChangeChallengeLanguage(language);
  }

  const productionModes = modes.filter(
    (item): item is TypingMode & { id: ProductionModeId } => item.group === "production",
  );
  const hasPlayableProductionMode = productionModes.some(
    (item) => productionPlayableModes[item.id],
  );

  return (
    <section className={css(styles, "mode-select-screen")} aria-label={t("mode selection")}>
      <div className={css(styles, "mode-select-intro")}>
        <div className={css(styles, "mode-select-heading")}>
          <h2>{t("Modes")}</h2>
          <p>{t("練習モードまたは本番モードを選択してください。")}</p>
        </div>

        <div className={css(styles, "challenge-controls")}>
          <label className={css(styles, "practice-language-label")}>
            <span>{t("練習言語")}</span>
            <select
              aria-label={t("練習言語")}
              className={css(styles, "practice-language-select")}
              value={challengeLanguage}
              onChange={(event) => {
                const language = event.currentTarget.value;
                if (language === "ja" || language === "en") handleLanguageChange(language);
              }}
            >
              {challengeLanguages.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <ChallengeThemeSelector
            challengeLanguage={challengeLanguage}
            isDevelopment={challengeThemeSelectorEnabled}
            isThemeOverride={challengeThemeOverride}
            selectedThemeId={selectedChallengeThemeId ?? "typing-tips"}
            weeklyThemeId={weeklyChallengeThemeId ?? "typing-tips"}
            onSelectTheme={onSelectChallengeTheme ?? (() => undefined)}
          />
        </div>
      </div>

      <div className={css(styles, "mode-select-group")}>
        <section className={css(styles, "mode-select-section")}>
          <div className={css(styles, "mode-select-section-bar")}>
            <div className={css(styles, "mode-select-section-heading")}>
              <h3>{t("練習モード")}</h3>
              <span>{t("Practice")}</span>
            </div>
          </div>
          <div className={css(styles, "mode-select-grid practice-modes")}>
            {modes
              .filter((item) => item.group === "practice")
              .map((item) => (
                <ModeSelectCard
                  key={item.id}
                  locked={false}
                  mode={item}
                  challengeLanguage={challengeLanguage}
                  productionDuration={productionDuration}
                  onSelect={() => handleSelectMode(item.id)}
                />
              ))}
          </div>
        </section>

        <section className={css(styles, "mode-select-section production-section")}>
          <div className={css(styles, "mode-select-section-bar")}>
            <div className={css(styles, "mode-select-section-heading")}>
              <h3>{t("本番モード")}</h3>
              <span>{t("Rating")}</span>
            </div>
            <div className={css(styles, "duration-block mode-select-duration")}>
              <div className={css(styles, "segmented")} role="group" aria-label={t("本番モード")}>
                {productionDurations.map((duration) => (
                  <button
                    className={productionDuration === duration ? css(styles, "selected") : ""}
                    disabled={!hasPlayableProductionMode}
                    key={duration}
                    onClick={() => onProductionDurationChange(duration)}
                    title={!hasPlayableProductionMode ? t(ALPHA_PRODUCTION_LOCK_MESSAGE) : undefined}
                    type="button"
                  >
                    {t("{minutes}分", { minutes: duration / 60 })}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!hasPlayableProductionMode ? (
            <p className={css(styles, "alpha-lock-note")}>{t(ALPHA_PRODUCTION_LOCK_MESSAGE)}</p>
          ) : null}

          <div className={css(styles, "mode-select-grid production-modes")}>
            {productionModes.map((item) => {
              const productionPlayable = productionPlayableModes[item.id];

              return (
                <ModeSelectCard
                  key={item.id}
                  lockLabel={productionPlayable ? "A0" : "Alpha"}
                  lockReason={
                    productionPlayable
                      ? t("仮レーティング A0 以上で解放")
                      : t(ALPHA_PRODUCTION_LOCK_MESSAGE)
                  }
                  locked={!productionPlayable || !productionUnlocked}
                  mode={item}
                  challengeLanguage={challengeLanguage}
                  productionDuration={productionDuration}
                  onSelect={() => handleSelectMode(item.id)}
                />
              );
            })}
          </div>
        </section>
      </div>
    </section>
  );
}

function ModeSelectCard({
  challengeLanguage,
  lockLabel,
  lockReason,
  locked,
  mode,
  productionDuration,
  onSelect,
}: {
  challengeLanguage: ChallengeLanguage;
  lockLabel?: string;
  lockReason?: string;
  locked: boolean;
  mode: TypingMode;
  productionDuration: ProductionDuration;
  onSelect: () => void;
}) {
  const { t } = useI18n();
  const ModeIcon = modeIcons[mode.id];
  const cardContents = (
    <>
      <div className={css(styles, "mode-card-top")}>
        <span className={css(styles, "mode-icon")} aria-hidden="true">
          <ModeIcon size={22} strokeWidth={2} />
        </span>
        <div className={css(styles, "mode-card-meta")}>
          {!locked ? (
            <span className={css(styles, "mode-code")}>{t(mode.shortLabel)}</span>
          ) : (
            <span className={css(styles, "mode-lock")}>
              <Lock size={13} />
              {lockLabel}
            </span>
          )}
          {!locked ? (
            <ArrowUpRight size={16} className={css(styles, "mode-card-arrow")} aria-hidden="true" />
          ) : null}
        </div>
      </div>
      <div className={css(styles, "mode-card-copy")}>
        <strong>{t(mode.label)}</strong>
        <small>{t(mode.description)}</small>
      </div>
    </>
  );

  if (!locked) {
    return (
      <Link
        className={css(styles, "mode-select-card")}
        href={getModePath(
          mode.id,
          challengeLanguage,
          mode.group === "production" ? productionDuration : undefined,
        )}
        onClick={onSelect}
        title={t(mode.description)}
      >
        {cardContents}
      </Link>
    );
  }

  return (
    <button
      className={css(styles, "mode-select-card locked")}
      disabled
      title={lockReason}
      type="button"
    >
      {cardContents}
    </button>
  );
}
