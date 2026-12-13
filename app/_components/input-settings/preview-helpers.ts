import { removeRomajiVisualSpaces } from "../../_lib/challenge-utils-core";

export const mockInputCharactersPerSecond = 5;
export const initialMockElapsedMs = 1400;

export function calculateStickyPreviewScale(contentHeight: number, viewportHeight: number) {
  if (contentHeight <= 0 || viewportHeight <= 0) {
    return 1;
  }

  const maxHeight = viewportHeight * 0.5;
  return contentHeight > maxHeight ? maxHeight / contentHeight : 1;
}

export function calculateAnimatedMockInputProgress(
  guide: string,
  elapsedMs: number,
  charactersPerSecond = mockInputCharactersPerSecond,
) {
  const target = removeRomajiVisualSpaces(guide);

  if (!target) {
    return {
      completedPrompts: 0,
      input: "",
      targetLength: 0,
    };
  }

  const typedCharacters = Math.max(0, Math.floor((elapsedMs / 1000) * charactersPerSecond));

  return {
    completedPrompts: Math.floor(typedCharacters / target.length),
    input: target.slice(0, typedCharacters % target.length),
    targetLength: target.length,
  };
}

export function calculateAnimatedMockChallengeProgress(
  guides: string[],
  elapsedMs: number,
  charactersPerSecond = mockInputCharactersPerSecond,
) {
  const targets = guides.map((guide) => removeRomajiVisualSpaces(guide));
  const totalTargetLength = targets.reduce((total, target) => total + target.length, 0);

  if (targets.length === 0 || totalTargetLength === 0) {
    return {
      completedPrompts: 0,
      currentChallengeIndex: 0,
      input: "",
      nextChallengeIndex: 0,
      previousChallengeIndex: null as number | null,
      targetLength: 0,
    };
  }

  const typedCharacters = Math.max(0, Math.floor((elapsedMs / 1000) * charactersPerSecond));
  const completedCycles = Math.floor(typedCharacters / totalTargetLength);
  let remainingCharacters = typedCharacters % totalTargetLength;
  let completedPromptsInCycle = 0;
  let currentChallengeIndex = 0;

  for (let index = 0; index < targets.length; index += 1) {
    const targetLength = targets[index]?.length ?? 0;

    if (targetLength <= remainingCharacters) {
      remainingCharacters -= targetLength;
      completedPromptsInCycle += 1;
      continue;
    }

    currentChallengeIndex = index;
    break;
  }

  if (completedPromptsInCycle >= targets.length) {
    currentChallengeIndex = 0;
    completedPromptsInCycle = 0;
    remainingCharacters = 0;
  }

  const completedPrompts = completedCycles * targets.length + completedPromptsInCycle;

  return {
    completedPrompts,
    currentChallengeIndex,
    input: (targets[currentChallengeIndex] ?? "").slice(0, remainingCharacters),
    nextChallengeIndex: (currentChallengeIndex + 1) % targets.length,
    previousChallengeIndex:
      completedPrompts > 0
        ? (currentChallengeIndex - 1 + targets.length) % targets.length
        : null,
    targetLength: targets[currentChallengeIndex]?.length ?? 0,
  };
}
