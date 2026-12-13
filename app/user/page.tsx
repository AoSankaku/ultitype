"use client";

import { ArrowLeft } from "lucide-react";
import { modes } from "@/src/lib/typing";
import { css } from "../_lib/css-module";
import { AppShell } from "../_components/AppShell";
import { RankBadgeCanvas } from "../_components/RankBadgeCanvas";
import { SelectSoundLink } from "../_components/SelectSoundLink";
import styles from "./UserPage.module.css";
import { translate } from "../_lib/i18n";
import { getModeSelectPath } from "../_lib/mode-routes";

export default function UserPage() {
  return (
    <AppShell className={css(styles, "user-page")}>
      {(session) => (
        <div className={css(styles, "user-container")}>
          <header className={css(styles, "user-page-head")}>
            <div>
              <h1>{translate(session.settings.appLanguage, "ローカルユーザー")}</h1>
              <p>{translate(session.settings.appLanguage, "Keybase連携は未設定です。")}</p>
            </div>
            <SelectSoundLink
              className={css(styles, "icon-link")}
              href={getModeSelectPath(session.challengeLanguage)}
              aria-label={translate(session.settings.appLanguage, "戻る")}
              soundKind="back"
              title={translate(session.settings.appLanguage, "戻る")}
            >
              <ArrowLeft size={18} />
            </SelectSoundLink>
          </header>

          <section
            className={css(styles, "user-summary")}
            aria-label={translate(session.settings.appLanguage, "ユーザー概要")}
          >
            <div className={css(styles, "user-summary-card")}>
              <span>{translate(session.settings.appLanguage, "仮ランク")}</span>
              <div className={css(styles, "user-summary-value")}>
                <RankBadgeCanvas
                  className={css(styles, "user-summary-rank-canvas")}
                  height={40}
                  rank={session.bestPracticeRank.label}
                  width={86}
                />
                <strong>{Math.round(session.bestPracticeScore).toLocaleString()}</strong>
              </div>
            </div>
            <div className={css(styles, "user-summary-card")}>
              <span>{translate(session.settings.appLanguage, "本番ランク")}</span>
              <div className={css(styles, "user-summary-value")}>
                <RankBadgeCanvas
                  className={css(styles, "user-summary-rank-canvas")}
                  height={40}
                  rank={session.bestProductionRank.label}
                  width={86}
                />
                <strong>{Math.round(session.bestProductionScore).toLocaleString()}</strong>
              </div>
            </div>
          </section>

          <section className={css(styles, "user-sessions-panel")}>
            <h2 className={css(styles, "section-title")}>
              {translate(session.settings.appLanguage, "Recent Sessions")}
            </h2>
            {session.sessions.length === 0 ? (
              <p className={css(styles, "empty")}>
                {translate(session.settings.appLanguage, "まだ保存されたセッションはありません。")}
              </p>
            ) : (
              <ol className={css(styles, "user-session-list")}>
                {session.sessions.map((storedSession) => (
                  <li key={`${storedSession.createdAt}-${storedSession.modeId}`}>
                    <RankBadgeCanvas
                      className={css(styles, "history-rank-canvas")}
                      height={30}
                      rank={storedSession.rank}
                      width={66}
                    />
                    <strong>{Math.round(storedSession.score).toLocaleString()}</strong>
                    <span className={css(styles, "history-metrics")}>
                      <span>{storedSession.keysPerSecond.toFixed(2)} k/s</span>
                      <span>{(storedSession.accuracy * 100).toFixed(1)}%</span>
                    </span>
                    <small>
                      {translate(
                        session.settings.appLanguage,
                        modes.find((item) => item.id === storedSession.modeId)?.label ?? "",
                      )}
                    </small>
                    <em>
                      {translate(
                        session.settings.appLanguage,
                        storedSession.challengeLanguage === "en" ? "English" : "日本語",
                      )}
                    </em>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
