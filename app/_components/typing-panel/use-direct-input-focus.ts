import { useLayoutEffect, type RefObject } from "react";
import { getDirectInputFocusRetryDelays } from "./ime-input";

type DirectInputFocusOptions = {
  acceptsTextInput: boolean;
  autoFocusDirectInput: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  isFinished: boolean;
  isPreview: boolean;
  isProductionBlocked: boolean;
  modeId: string;
};

export function useDirectInputFocus({
  acceptsTextInput,
  autoFocusDirectInput,
  inputRef,
  isFinished,
  isPreview,
  isProductionBlocked,
  modeId,
}: DirectInputFocusOptions) {
  useLayoutEffect(() => {
    if (
      acceptsTextInput ||
      !autoFocusDirectInput ||
      isFinished ||
      isPreview ||
      isProductionBlocked ||
      !inputRef.current
    ) {
      return;
    }

    const focusNow = () => inputRef.current?.focus({ preventScroll: true });
    const animationFrames = new Set<number>();
    const focusOnNextFrame = () => {
      const frame = window.requestAnimationFrame(() => {
        animationFrames.delete(frame);
        focusNow();
      });
      animationFrames.add(frame);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        focusNow();
        focusOnNextFrame();
      }
    };

    focusNow();
    focusOnNextFrame();
    const retryTimers = getDirectInputFocusRetryDelays({
      acceptsTextInput,
      autoFocusDirectInput,
      isDevelopment: process.env.NODE_ENV === "development",
      isProductionBlocked,
    }).map((delay) => window.setTimeout(focusOnNextFrame, delay));

    window.addEventListener("focus", focusOnNextFrame);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      animationFrames.forEach((frame) => window.cancelAnimationFrame(frame));
      retryTimers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("focus", focusOnNextFrame);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    acceptsTextInput,
    autoFocusDirectInput,
    inputRef,
    isFinished,
    isPreview,
    isProductionBlocked,
    modeId,
  ]);
}
