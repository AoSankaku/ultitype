"use client";

import type { ReactNode } from "react";
import { cx, css } from "../_lib/css-module";
import { AppHeader } from "./AppHeader";
import { MobileViewportWarning } from "./MobileViewportWarning";
import styles from "./AppShell.module.css";
import {
  type UseTypingSessionOptions,
  useTypingSession,
} from "../_lib/useTypingSession";
import { LocaleProvider } from "../_lib/i18n";

type AppShellProps = {
  children: (session: ReturnType<typeof useTypingSession>) => ReactNode;
  className?: string;
  sessionOptions?: UseTypingSessionOptions;
};

export function AppShell({ children, className, sessionOptions }: AppShellProps) {
  const session = useTypingSession(sessionOptions);
  const isZenDimmed =
    session.screen === "typing" &&
    session.typingPanelProps.startedAt !== null &&
    !session.typingPanelProps.isFinished &&
    session.settings.typingLayoutMode === "focus";

  return (
    <LocaleProvider language={session.settings.appLanguage} ready={session.settingsReady}>
      {(language) => (
        <main
          data-app-shell
          data-zen-active={isZenDimmed ? "true" : undefined}
          className={cx(css(styles, "shell"), className)}
        >
          <AppHeader
            bestPracticeRank={session.bestPracticeRank}
            bestPracticeScore={session.bestPracticeScore}
            bestProductionRank={session.bestProductionRank}
            bestProductionScore={session.bestProductionScore}
            isZenDimmed={isZenDimmed}
            soundSettings={session.settings}
          />
          <MobileViewportWarning />
          {children(
            language === session.settings.appLanguage
              ? session
              : {
                  ...session,
                  settings: { ...session.settings, appLanguage: language },
                },
          )}
        </main>
      )}
    </LocaleProvider>
  );
}
