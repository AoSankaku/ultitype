type DirectInputCompositionState = {
  isComposing?: boolean;
  key: string;
  keyCode?: number;
};

export function isDirectInputCompositionActive({
  isComposing,
  key,
  keyCode,
}: DirectInputCompositionState) {
  return Boolean(isComposing || key === "Process" || keyCode === 229);
}

export function restoreDirectInputFocus(
  input: HTMLTextAreaElement | null,
  activeElement: Element | null,
  resetComposition = false,
) {
  if (!input) {
    return false;
  }

  if (resetComposition) {
    input.blur();
    input.focus({ preventScroll: true });
    return true;
  }

  if (activeElement === input) {
    return false;
  }

  input.focus({ preventScroll: true });
  return true;
}
