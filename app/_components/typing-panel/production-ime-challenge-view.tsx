"use client";

import type { JapaneseFuriganaEntry } from "@/src/lib/challenge-text";
import type { ImeProductionScore } from "@/src/lib/typing";
import { css } from "../../_lib/css-module";
import styles from "../TypingPanel.module.css";
import { useStableProductionImePromptScrollMarkerPosition } from "./production-ime-scroll";
import { ProductionLongDisplay } from "./production-long-display";

export function ProductionImeChallengeView({
  display,
  furigana,
  input,
  score,
  nextChallengeDisplay,
  nextChallengeFurigana,
  showDisplayText,
  showFurigana,
  showFuriganaMarker,
  showKanjiMarker,
}: {
  display: string;
  furigana: JapaneseFuriganaEntry[];
  input: string;
  score?: ImeProductionScore | null;
  nextChallengeDisplay: string;
  nextChallengeFurigana: JapaneseFuriganaEntry[];
  showDisplayText: boolean;
  showFurigana: boolean;
  showFuriganaMarker: boolean;
  showKanjiMarker: boolean;
}) {
  const scrollMarkerCharacterIndex = useStableProductionImePromptScrollMarkerPosition(
    input,
    display,
    score,
  );

  return (
    <div className={css(styles, "production-ime-layout")}>
      {showDisplayText ? (
        <ProductionLongDisplay
          display={display}
          furigana={furigana}
          input=""
          nextChallengeDisplay={nextChallengeDisplay}
          nextChallengeFurigana={nextChallengeFurigana}
          romajiTarget={null}
          scrollAnchorLine={1}
          scrollMarkerCharacterIndex={scrollMarkerCharacterIndex}
          showFurigana={showFurigana}
          showFuriganaMarker={showFuriganaMarker}
          showKanjiMarker={showKanjiMarker}
        />
      ) : null}
    </div>
  );
}
