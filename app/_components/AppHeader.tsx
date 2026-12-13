"use client";

import { Settings, Star, UserRound } from "lucide-react";
import type { Rank } from "@/src/lib/typing";
import { css } from "../_lib/css-module";
import { useI18n } from "../_lib/i18n";
import type { SoundSettings } from "../_lib/typing-sounds";
import { APP_VERSION_LABEL } from "../_lib/version";
import { RankBadgeCanvas } from "./RankBadgeCanvas";
import { SelectSoundLink } from "./SelectSoundLink";
import styles from "./AppHeader.module.css";

type AppHeaderProps = {
  bestPracticeRank: Rank;
  bestPracticeScore: number;
  bestProductionRank: Rank;
  bestProductionScore: number;
  isZenDimmed?: boolean;
  soundSettings: SoundSettings;
};

export function AppHeader({
  bestPracticeRank,
  bestPracticeScore,
  bestProductionRank,
  bestProductionScore,
  isZenDimmed = false,
  soundSettings,
}: AppHeaderProps) {
  const { t } = useI18n();
  const bestOverallRank =
    bestProductionScore > bestPracticeScore ? bestProductionRank : bestPracticeRank;

  return (
    <header
      className={css(styles, "app-header", isZenDimmed ? "zen-dimmed" : "")}
      aria-label={t("UltiType header")}
    >
      <div className={css(styles, "brand-block")}>
        <SelectSoundLink
          className={css(styles, "brand-link")}
          href="/"
          soundSettings={soundSettings}
        >
          <span className={css(styles, "brand-mark")} aria-hidden="true" />
          <span className={css(styles, "brand-title")}>
            <h1>UltiType</h1>
            <span className={css(styles, "app-version")}>{APP_VERSION_LABEL}</span>
          </span>
        </SelectSoundLink>
      </div>

      <nav className={css(styles, "header-status")} aria-label={t("settings")}>
        <SelectSoundLink
          aria-label={t("ランクガイド（現在 {rank}）", { rank: bestOverallRank.label })}
          className={css(styles, "rank-guide-link")}
          href="/ranks"
          soundSettings={soundSettings}
          title={t("ランクガイド")}
        >
          <span className={css(styles, "rank-strip")} aria-label={t("saved ratings")}>
            <RankPill label={t("仮")} rank={bestPracticeRank.label} score={bestPracticeScore} />
            <span className={css(styles, "rank-divider")} aria-hidden="true" />
            <RankPill label={t("本")} rank={bestProductionRank.label} score={bestProductionScore} />
          </span>
          <Star size={14} className={css(styles, "rank-guide-star")} aria-hidden="true" />
        </SelectSoundLink>

        <div className={css(styles, "header-actions")}>
          <SelectSoundLink
            aria-label={t("ユーザー")}
            className={css(styles, "settings-button")}
            href="/user"
            soundSettings={soundSettings}
            title={t("ユーザー")}
          >
            <UserRound size={17} />
          </SelectSoundLink>
          <SelectSoundLink
            aria-label={t("設定")}
            className={css(styles, "settings-button")}
            href="/settings"
            soundSettings={soundSettings}
            title={t("設定")}
          >
            <Settings size={17} />
          </SelectSoundLink>
        </div>
      </nav>
    </header>
  );
}

function RankPill({ label, rank, score }: { label: string; rank: string; score: number }) {
  return (
    <span className={css(styles, "rank-badge")}>
      <span className={css(styles, "rank-badge-label")}>{label}</span>
      <RankBadgeCanvas
        className={css(styles, "rank-badge-canvas")}
        height={24}
        rank={rank}
        width={52}
      />
      <small>{Math.round(score).toLocaleString()}</small>
    </span>
  );
}
