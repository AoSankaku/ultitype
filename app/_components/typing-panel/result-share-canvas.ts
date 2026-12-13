import type { AppLanguage, Theme, VisualStyle } from "../../_lib/types";
import { drawRankBadge } from "../../_lib/rank-badge";
import { translate } from "../../_lib/i18n";
import { getShareCardPalette, type ShareCardPalette } from "../../_lib/visual-themes";
import { getResultShareHeading, getResultThemeFontSize } from "./result-share-heading";
import type { ShareResult } from "./result-share-card";

export const resultShareImageWidth = 1200;
export const resultShareImageHeight = 630;

export function formatResultDate(finishedAt: number, language: AppLanguage = "ja") {
  return new Intl.DateTimeFormat(language, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(finishedAt));
}

export function getResultScoreFontSize(measuredWidth: number, maxWidth = 186) {
  const baseSize = 48;
  const minimumSize = 30;
  if (measuredWidth <= maxWidth || measuredWidth <= 0) {
    return baseSize;
  }

  return Math.max(minimumSize, Math.floor((baseSize * maxWidth) / measuredWidth));
}

export function getResultCardMetrics(result: ShareResult, language: AppLanguage = "ja") {
  return [
    { label: translate(language, "ACCURACY"), value: `${(result.accuracy * 100).toFixed(1)}%` },
    { label: translate(language, "KEYS / SEC"), value: result.keysPerSecond.toFixed(2) },
    { label: translate(language, "CORRECT CHARS"), value: result.correctCharacters.toLocaleString(language) },
  ];
}

export function paintShareResult(
  context: CanvasRenderingContext2D,
  result: ShareResult,
  language: AppLanguage,
  visualStyle: VisualStyle,
  theme: Theme,
) {
  const palette = getShareCardPalette(visualStyle, theme);
  context.clearRect(0, 0, resultShareImageWidth, resultShareImageHeight);
  context.fillStyle = palette.background;
  context.fillRect(0, 0, resultShareImageWidth, resultShareImageHeight);
  paintStylePattern(context, palette);

  const accentGradient = context.createLinearGradient(0, 0, resultShareImageWidth, 0);
  accentGradient.addColorStop(0, palette.accentBar[0]);
  accentGradient.addColorStop(0.54, palette.accentBar[1]);
  accentGradient.addColorStop(1, palette.accentBar[2]);
  context.fillStyle = accentGradient;
  context.fillRect(0, 0, resultShareImageWidth, 8);

  context.fillStyle = palette.accent;
  context.font = '700 26px "Quantico", "Noto Sans JP", sans-serif';
  context.fillText("ULTITYPE", 72, 74);
  context.fillStyle = palette.muted;
  context.font = '700 17px "M PLUS 1", "Noto Sans JP", sans-serif';
  context.fillText(translate(language, "Share Result"), 72, 106, 550);

  context.textAlign = "right";
  context.fillStyle = palette.muted;
  context.font = '700 19px "Trispace", "Noto Sans JP", sans-serif';
  context.fillText(formatResultDate(result.finishedAt, language), 1128, 76);
  context.fillStyle = palette.soft;
  context.font = '700 15px "M PLUS 1", "Noto Sans JP", sans-serif';
  context.fillText(`${translate(language, result.mode.label)} / ${result.language.toUpperCase()}`, 1128, 106);
  context.textAlign = "left";

  drawRoundedPanel(context, 72, 144, 1056, 156, palette.cardRadius, palette.surface, palette.border);

  const heading = getResultShareHeading(result.challengeTheme, result.language, language);
  context.fillStyle = palette.muted;
  context.font = '700 17px "M PLUS 1", "Noto Sans JP", sans-serif';
  context.fillText(heading.category, 104, 194, 584);
  context.fillStyle = palette.text;
  context.font = '900 42px "M PLUS 1", "Noto Sans JP", sans-serif';
  const themeFontSize = getResultThemeFontSize(context.measureText(heading.theme).width);
  context.font = `900 ${themeFontSize}px "M PLUS 1", "Noto Sans JP", sans-serif`;
  context.fillText(heading.theme, 104, 249, 584);

  paintRankBadge(context, result.rank, 730, 170, 166, 104);
  context.fillStyle = palette.muted;
  context.font = '700 16px "M PLUS 1", "Noto Sans JP", sans-serif';
  context.fillText(translate(language, "Score"), 930, 190, 190);
  const scoreText = Math.round(result.score).toLocaleString(language);
  context.fillStyle = palette.text;
  context.font = '900 48px "Quantico", "Trispace", sans-serif';
  const scoreFontSize = getResultScoreFontSize(context.measureText(scoreText).width);
  context.font = `900 ${scoreFontSize}px "Quantico", "Trispace", sans-serif`;
  context.fillText(scoreText, 930, 241);
  context.fillStyle = palette.muted;
  context.font = '700 16px "Trispace", sans-serif';
  context.fillText("PTS", 930, 270);

  const metrics = getResultCardMetrics(result, language);
  const metricColors = [palette.accent, palette.accent2, palette.gold];
  metrics.forEach((metric, index) => {
    const x = 72 + index * 360;
    drawRoundedPanel(context, x, 324, 336, 154, palette.cardRadius, palette.surfaceInset, palette.border);
    context.fillStyle = metricColors[index] ?? palette.accent;
    context.fillRect(x + 24, 344, 28, 3);
    context.fillStyle = palette.muted;
    context.font = '700 15px "M PLUS 1", "Noto Sans JP", sans-serif';
    context.fillText(metric.label, x + 24, 376, 288);
    context.fillStyle = palette.text;
    context.font = '900 48px "Quantico", "Trispace", sans-serif';
    context.fillText(metric.value, x + 24, 438);
  });

  context.fillStyle = palette.soft;
  context.font = '700 16px "M PLUS 1", "Noto Sans JP", sans-serif';
  context.fillText(translate(language, "速さだけじゃない。精度と安定性まで、次の一打へ。"), 72, 548, 890);
  context.textAlign = "right";
  context.fillStyle = palette.accent;
  context.fillText("ultitype", 1128, 548);
  context.fillStyle = palette.divider;
  context.fillRect(72, 578, 1056, 1);
  context.textAlign = "left";
}

function drawRoundedPanel(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill: string,
  stroke: string,
) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.arcTo(x + width, y, x + width, y + radius, radius);
  context.lineTo(x + width, y + height - radius);
  context.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  context.lineTo(x + radius, y + height);
  context.arcTo(x, y + height, x, y + height - radius, radius);
  context.lineTo(x, y + radius);
  context.arcTo(x, y, x + radius, y, radius);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = stroke;
  context.lineWidth = 1.5;
  context.stroke();
}

function paintStylePattern(context: CanvasRenderingContext2D, palette: ShareCardPalette) {
  if (palette.subtlePattern === "ticks") {
    context.strokeStyle = palette.divider;
    context.lineWidth = 1;
    for (let x = 72; x <= 1128; x += 24) {
      const major = (x - 72) % 96 === 0;
      context.beginPath();
      context.moveTo(x, 22);
      context.lineTo(x, major ? 34 : 28);
      context.stroke();
    }
    return;
  }

  if (palette.subtlePattern === "rules") {
    context.strokeStyle = palette.divider;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(72, 126);
    context.lineTo(1128, 126);
    context.moveTo(72, 504);
    context.lineTo(1128, 504);
    context.stroke();
  }
}

function paintRankBadge(
  context: CanvasRenderingContext2D,
  rank: string,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const badgeCanvas = document.createElement("canvas");
  badgeCanvas.width = width;
  badgeCanvas.height = height;
  const badgeContext = badgeCanvas.getContext("2d");
  if (!badgeContext) {
    return;
  }
  drawRankBadge(badgeContext, rank, width, height);
  context.drawImage(badgeCanvas, x, y, width, height);
}
