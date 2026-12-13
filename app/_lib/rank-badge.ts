export type RankBadgeShape = "pill" | "plate" | "medallion" | "crest";

export type RankBadgeTier = "unranked" | "entry" | "advanced" | "elite" | "master" | "ultimate";

export type RankBadgeSpec = {
  accentColor: string;
  borderColor: string | null;
  borderGloss: boolean;
  doubleBorder: boolean;
  fillColor: string;
  foregroundColor: string;
  glossy: boolean;
  innerBorderColor: string | null;
  rainbow: boolean;
  shape: RankBadgeShape;
  text: string;
  textStrokeColor: string | null;
  tier: RankBadgeTier;
};

const rankColors = {
  G: "#8f98a6",
  F: "#93d867",
  E: "#6bc4ff",
  D: "#2ec468",
  C: "#388bff",
  B: "#ff9b3d",
  A: "#ff5358",
  S: "#e2b23c",
  M: "#7b3ff2",
  M20: "#422266",
  M40: "#14171d",
  UM: "#e646ff",
} as const;

const rankCoreFills = {
  G: "#1c2028",
  F: "#182319",
  E: "#14222e",
  D: "#13241c",
  C: "#142038",
  B: "#2b1d12",
  A: "#2d1519",
  S: "#261e0e",
} as const;

const glossAngleDegrees = -22;

export function getRankBadgeSpec(rank: string): RankBadgeSpec {
  const text = rank.trim().toUpperCase() || "-";

  if (text === "-" || text === "NR") {
    return {
      accentColor: rankColors.G,
      borderColor: "#636c7a",
      borderGloss: false,
      doubleBorder: false,
      fillColor: "#2b303a",
      foregroundColor: "#e6ebf2",
      glossy: false,
      innerBorderColor: null,
      rainbow: false,
      shape: "pill",
      text: "NR",
      textStrokeColor: null,
      tier: "unranked",
    };
  }

  const prefix = getRankColorKey(text);
  const color = rankColors[prefix] ?? rankColors.G;

  if (prefix === "UM") {
    return {
      accentColor: color,
      borderColor: "rgba(255, 255, 255, 0.72)",
      borderGloss: true,
      doubleBorder: true,
      fillColor: color,
      foregroundColor: "#111318",
      glossy: true,
      innerBorderColor: "rgba(255, 255, 255, 0.45)",
      rainbow: true,
      shape: "crest",
      text,
      textStrokeColor: "#ffffff",
      tier: "ultimate",
    };
  }

  if (prefix === "M" || prefix === "M20" || prefix === "M40") {
    return {
      accentColor: color,
      borderColor: prefix === "M40" ? "#5a6475" : prefix === "M20" ? "#8b5cf6" : "#b893ff",
      borderGloss: true,
      doubleBorder: true,
      fillColor: color,
      foregroundColor: "#ffffff",
      glossy: true,
      innerBorderColor: "rgba(255, 255, 255, 0.24)",
      rainbow: false,
      shape: "crest",
      text,
      textStrokeColor: null,
      tier: "master",
    };
  }

  if (prefix === "S") {
    return {
      accentColor: color,
      borderColor: color,
      borderGloss: true,
      doubleBorder: true,
      fillColor: rankCoreFills.S,
      foregroundColor: "#fff4d1",
      glossy: true,
      innerBorderColor: "rgba(246, 206, 102, 0.45)",
      rainbow: false,
      shape: "medallion",
      text,
      textStrokeColor: null,
      tier: "elite",
    };
  }

  if (prefix === "C" || prefix === "B" || prefix === "A") {
    return {
      accentColor: color,
      borderColor: color,
      borderGloss: false,
      doubleBorder: false,
      fillColor: rankCoreFills[prefix],
      foregroundColor: "#f7f9fc",
      glossy: false,
      innerBorderColor: `${color}55`,
      rainbow: false,
      shape: "plate",
      text,
      textStrokeColor: null,
      tier: "advanced",
    };
  }

  return {
    accentColor: color,
    borderColor: color,
    borderGloss: false,
    doubleBorder: false,
    fillColor: rankCoreFills[prefix],
    foregroundColor: "#f2f5f9",
    glossy: false,
    innerBorderColor: null,
    rainbow: false,
    shape: "pill",
    text,
    textStrokeColor: null,
    tier: "entry",
  };
}

export function drawRankBadge(
  context: CanvasRenderingContext2D,
  rank: string,
  width: number,
  height: number,
) {
  const spec = getRankBadgeSpec(rank);
  context.clearRect(0, 0, width, height);

  const borderWidth = spec.borderColor ? getRankBadgeBorderWidth(height, spec.tier) : 0;
  const inset = Math.max(borderWidth / 2 + 1, Math.min(width, height) * 0.06);
  const x = inset;
  const y = inset;
  const badgeWidth = width - inset * 2;
  const badgeHeight = height - inset * 2;

  drawTierPath(context, spec.shape, x, y, badgeWidth, badgeHeight);
  context.fillStyle = spec.rainbow
    ? createRainbowGradient(context, x, y, badgeWidth, badgeHeight)
    : spec.fillColor;
  context.fill();

  // Subtle upper depth sheen for non-unranked emblems
  if (spec.tier !== "unranked") {
    drawSubtleTopSheen(context, spec.shape, x, y, badgeWidth, badgeHeight, spec);
  }

  // Left accent bar on advanced plates for instant speed-reading
  if (spec.shape === "plate") {
    context.save();
    drawTierPath(context, spec.shape, x, y, badgeWidth, badgeHeight);
    context.clip();
    const stripeWidth = Math.max(3, Math.round(badgeWidth * 0.075));
    context.fillStyle = spec.accentColor;
    context.fillRect(x, y, stripeWidth, badgeHeight);
    context.restore();
  }

  if (spec.glossy) {
    drawGloss(context, spec.shape, x, y, badgeWidth, badgeHeight, spec);
  }

  if (spec.innerBorderColor && badgeHeight >= 26) {
    const innerInset = Math.max(3, borderWidth + 1.5);
    drawTierPath(
      context,
      spec.shape,
      x + innerInset,
      y + innerInset,
      badgeWidth - innerInset * 2,
      badgeHeight - innerInset * 2,
    );
    context.lineWidth = 1;
    context.strokeStyle = spec.innerBorderColor;
    context.stroke();
  }

  if (spec.borderColor) {
    context.lineWidth = borderWidth;
    context.strokeStyle = spec.borderColor;
    drawTierPath(context, spec.shape, x, y, badgeWidth, badgeHeight);
    context.stroke();

    if (spec.borderGloss) {
      drawBorderGloss(context, spec.shape, x, y, badgeWidth, badgeHeight, borderWidth);
    }
  }

  drawRankText(context, spec, width, height);
}

function getRankColorKey(rank: string): keyof typeof rankColors {
  if (rank.startsWith("UM")) {
    return "UM";
  }

  if (rank.startsWith("M")) {
    const number = Number.parseInt(rank.slice(1), 10);
    if (number >= 40) {
      return "M40";
    }
    if (number >= 20) {
      return "M20";
    }
    return "M";
  }

  const prefix = rank[0] as keyof typeof rankColors;
  return prefix in rankColors ? prefix : "G";
}

function drawTierPath(
  context: CanvasRenderingContext2D,
  shape: RankBadgeShape,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  context.beginPath();

  if (shape === "pill") {
    const radius = Math.min(height / 2, width / 2);
    drawRoundedRect(context, x, y, width, height, radius);
    return;
  }

  if (shape === "plate") {
    const radius = Math.min(height * 0.22, 8);
    drawRoundedRect(context, x, y, width, height, radius);
    return;
  }

  if (shape === "medallion") {
    const bevel = Math.min(height * 0.26, width * 0.16, 12);
    drawChamferedRect(context, x, y, width, height, bevel);
    return;
  }

  // Crest: crisp octagonal chamfer with prominent corner cuts
  const cut = Math.min(height * 0.24, width * 0.15, 11);
  drawChamferedRect(context, x, y, width, height, cut);
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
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
}

function drawChamferedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  cut: number,
) {
  context.moveTo(x + cut, y);
  context.lineTo(x + width - cut, y);
  context.lineTo(x + width, y + cut);
  context.lineTo(x + width, y + height - cut);
  context.lineTo(x + width - cut, y + height);
  context.lineTo(x + cut, y + height);
  context.lineTo(x, y + height - cut);
  context.lineTo(x, y + cut);
  context.closePath();
}

function drawSubtleTopSheen(
  context: CanvasRenderingContext2D,
  shape: RankBadgeShape,
  x: number,
  y: number,
  width: number,
  height: number,
  spec: RankBadgeSpec,
) {
  context.save();
  drawTierPath(context, shape, x, y, width, height);
  context.clip();
  const topSheen = context.createLinearGradient(x, y, x, y + height);
  topSheen.addColorStop(0, spec.rainbow ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.12)");
  topSheen.addColorStop(0.45, "rgba(255, 255, 255, 0)");
  topSheen.addColorStop(1, "rgba(0, 0, 0, 0.18)");
  context.fillStyle = topSheen;
  context.fillRect(x, y, width, height);
  context.restore();
}

function createRainbowGradient(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const gradient = context.createLinearGradient(x, y + height, x + width, y);
  gradient.addColorStop(0, "#e63946");
  gradient.addColorStop(0.18, "#f0801e");
  gradient.addColorStop(0.35, "#e0b012");
  gradient.addColorStop(0.52, "#1eb558");
  gradient.addColorStop(0.69, "#1c9be0");
  gradient.addColorStop(0.84, "#5a52e0");
  gradient.addColorStop(1, "#bc3ce6");
  return gradient;
}

function drawGloss(
  context: CanvasRenderingContext2D,
  shape: RankBadgeShape,
  x: number,
  y: number,
  width: number,
  height: number,
  spec: RankBadgeSpec,
) {
  context.save();
  drawTierPath(context, shape, x, y, width, height);
  context.clip();

  const angle = (getRankBadgeGlossAngleDegrees() * Math.PI) / 180;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const bandWidth = width * 1.85;
  const bandHeight = height * 0.54;

  context.save();
  context.translate(centerX, centerY);
  context.rotate(angle);
  context.filter = `blur(${getRankBadgeGlossBlur(height)}px)`;

  const diagonalGloss = context.createLinearGradient(0, -bandHeight / 2, 0, bandHeight / 2);
  diagonalGloss.addColorStop(0, "rgba(255, 255, 255, 0)");
  diagonalGloss.addColorStop(0.3, "rgba(255, 255, 255, 0.12)");
  diagonalGloss.addColorStop(0.5, "rgba(255, 255, 255, 0.44)");
  diagonalGloss.addColorStop(0.7, "rgba(255, 255, 255, 0.12)");
  diagonalGloss.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = diagonalGloss;
  context.fillRect(-bandWidth / 2, -height * 0.5, bandWidth, bandHeight);
  context.restore();

  const colorGloss = context.createLinearGradient(x, y + height, x + width, y);
  colorGloss.addColorStop(0, "rgba(255, 255, 255, 0)");
  colorGloss.addColorStop(
    0.5,
    spec.tier === "elite" ? "rgba(255, 232, 148, 0.22)" : "rgba(255, 255, 255, 0.2)",
  );
  colorGloss.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = colorGloss;
  context.fillRect(x, y, width, height);

  context.restore();
}

function drawBorderGloss(
  context: CanvasRenderingContext2D,
  shape: RankBadgeShape,
  x: number,
  y: number,
  width: number,
  height: number,
  borderWidth: number,
) {
  context.save();
  context.filter = `blur(${getRankBadgeGlossBlur(height) * 0.7}px)`;

  const borderGloss = context.createLinearGradient(x, y + height, x + width, y);
  borderGloss.addColorStop(0, "rgba(255, 255, 255, 0)");
  borderGloss.addColorStop(0.36, "rgba(255, 244, 178, 0.1)");
  borderGloss.addColorStop(0.5, "rgba(255, 255, 255, 0.74)");
  borderGloss.addColorStop(0.64, "rgba(255, 244, 178, 0.1)");
  borderGloss.addColorStop(1, "rgba(255, 255, 255, 0)");

  context.lineWidth = borderWidth * 0.85;
  context.strokeStyle = borderGloss;
  drawTierPath(context, shape, x, y, width, height);
  context.stroke();
  context.restore();
}

function drawRankText(
  context: CanvasRenderingContext2D,
  spec: RankBadgeSpec,
  width: number,
  height: number,
) {
  const fontSize = Math.min(height * 0.54, width / Math.max(2.35, spec.text.length * 0.74));
  context.fillStyle = spec.foregroundColor;
  context.font = getRankBadgeTextFont(fontSize);
  context.textAlign = "center";
  context.textBaseline = "middle";
  const textX = spec.shape === "plate" ? width / 2 + Math.max(1, width * 0.02) : width / 2;
  const textY = height / 2 + fontSize * 0.035;

  if (spec.textStrokeColor) {
    context.lineJoin = "round";
    context.lineWidth = getRankBadgeTextStrokeWidth(fontSize);
    context.strokeStyle = spec.textStrokeColor;
    context.strokeText(spec.text, textX, textY);
  }

  context.fillText(spec.text, textX, textY);
}

export function getRankBadgeBorderWidth(height: number, tier: RankBadgeTier = "entry") {
  if (tier === "unranked") {
    return Math.max(1.5, height * 0.06);
  }
  if (tier === "master" || tier === "ultimate") {
    return Math.max(2, height * 0.075);
  }
  return Math.max(2.5, height * 0.095);
}

export function getRankBadgeTextFont(fontSize: number) {
  return `700 ${fontSize}px "Quantico", "Trispace", Arial, sans-serif`;
}

export function getRankBadgeTextStrokeWidth(fontSize: number) {
  return Math.max(3, fontSize * 0.16);
}

export function getRankBadgeGlossAngleDegrees() {
  return glossAngleDegrees;
}

export function getRankBadgeGlossBlur(height: number) {
  return Math.max(3, height * 0.11);
}
