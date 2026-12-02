"use client";

import { css } from "../_lib/css-module";
import { useI18n } from "../_lib/i18n";
import styles from "./TypingPanel.module.css";

export function ChallengeDataStatus({
  hasFailed,
  onRetry,
}: {
  hasFailed: boolean;
  onRetry: () => void;
}) {
  const { t } = useI18n();

  return (
    <section
      aria-live="polite"
      className={css(styles, "practice-panel", "challenge-data-status")}
      role="status"
    >
      <p>{t(hasFailed ? "challengeLoadFailed" : "challengeLoading")}</p>
      {hasFailed ? (
        <button className={css(styles, "icon-button", "primary")} onClick={onRetry} type="button">
          {t("challengeLoadRetry")}
        </button>
      ) : null}
    </section>
  );
}
