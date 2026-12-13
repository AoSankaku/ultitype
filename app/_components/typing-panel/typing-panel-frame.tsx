"use client";

import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Focus,
  Lock,
  RotateCcw,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { css } from "../../_lib/css-module";
import { useI18n } from "../../_lib/i18n";
import type { TypingLayoutMode } from "../../_lib/types";
import styles from "../TypingPanel.module.css";
import { Metric } from "./session-summary";

type TopDisplayMetric = {
  id: string;
  label: string;
  value: ReactNode;
};

type VisibleRank = {
  isConcealed: boolean;
  label: string;
};

export function TypingPanelMeters({
  progress,
  topDisplayMetrics,
}: {
  progress: number;
  topDisplayMetrics: TopDisplayMetric[];
}) {
  return (
    <div className={css(styles, "hud-band")}>
      {topDisplayMetrics.length > 0 ? (
        <div className={css(styles, "meter-row")}>
          {topDisplayMetrics.map((metric) => (
            <Metric
              icon={metric.id === "remainingTime" ? <Timer size={14} /> : undefined}
              key={metric.id}
              label={metric.label}
              value={metric.value}
            />
          ))}
        </div>
      ) : null}

      <div className={css(styles, "progress-track")} aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

export function TypingPanelHeader({
  PrepareActionIcon,
  SessionModeIcon,
  isPreview = false,
  onBackToModeSelect,
  onChangeTypingLayoutMode,
  onPrepareSession,
  onResetSession,
  scoreLabel,
  typingLayoutMode = "focus",
  visibleModeLabel,
  visiblePrepareActionTitle,
  visibleRank,
}: {
  PrepareActionIcon: LucideIcon;
  SessionModeIcon: LucideIcon | null;
  isPreview?: boolean;
  onBackToModeSelect: () => void;
  onChangeTypingLayoutMode?: (mode: TypingLayoutMode) => void;
  onPrepareSession: () => void;
  onResetSession: () => void;
  scoreLabel: string;
  typingLayoutMode?: TypingLayoutMode;
  visibleModeLabel: string;
  visiblePrepareActionTitle: string;
  visibleRank: VisibleRank;
}) {
  const { t } = useI18n();
  const isTelemetry = typingLayoutMode === "telemetry";

  return (
    <div className={css(styles, "session-head")}>
      <div className={css(styles, "session-identity")}>
        <p className={css(styles, "mode-label")}>{visibleModeLabel}</p>
        <h2 className={css(styles, "session-title")}>
          {SessionModeIcon ? (
            <span className={css(styles, "session-mode-symbol")} aria-label={visibleModeLabel}>
              <SessionModeIcon size={72} strokeWidth={1.8} aria-hidden="true" />
            </span>
          ) : null}
          <span
            aria-label={visibleRank.isConcealed ? t("Rank hidden for the first 30 seconds") : undefined}
            className={css(styles, "session-rank-value", visibleRank.isConcealed ? "concealed" : "")}
          >
            {visibleRank.label}
          </span>
          <span className={css(styles, "session-score-value")}>{scoreLabel}</span>
        </h2>
      </div>

      <div className={css(styles, "actions")}>
        <button
          className={css(styles, "icon-button")}
          onClick={onBackToModeSelect}
          title={t("モード選択")}
          type="button"
        >
          <ArrowLeft size={17} />
        </button>
        <button
          className={css(styles, "icon-button primary")}
          onClick={onPrepareSession}
          title={visiblePrepareActionTitle}
          type="button"
        >
          <PrepareActionIcon size={17} />
        </button>
        <button
          className={css(styles, "icon-button")}
          onClick={onResetSession}
          title={t("リセット")}
          type="button"
        >
          <RotateCcw size={17} />
        </button>
        {!isPreview && onChangeTypingLayoutMode ? (
          <button
            aria-label={t(isTelemetry ? "配信・計測モード" : "フォーカスモード")}
            aria-pressed={isTelemetry}
            className={css(styles, "layout-mode-toggle", isTelemetry ? "active" : "")}
            onClick={() => onChangeTypingLayoutMode(isTelemetry ? "focus" : "telemetry")}
            title={t(isTelemetry ? "フォーカスモードへ切替" : "配信・計測モードへ切替")}
            type="button"
          >
            {isTelemetry ? <Activity size={15} /> : <Focus size={15} />}
            <span>{t(isTelemetry ? "配信・計測" : "フォーカス")}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function LockedPanel({ productionBlockReason }: { productionBlockReason: string }) {
  return (
    <div className={css(styles, "locked-panel")}>
      <Lock size={26} />
      <p>{productionBlockReason}</p>
    </div>
  );
}

export function TypingPanelResultBand({
  finishReason,
}: {
  finishReason: string | null;
}) {
  const { t } = useI18n();
  if (finishReason !== "retired") {
    return null;
  }

  return (
    <div className={css(styles, "result-band", "retired")}>
      <CheckCircle2 size={18} />
      <span>{t("無入力が続いたためリタイアしました")}</span>
    </div>
  );
}
