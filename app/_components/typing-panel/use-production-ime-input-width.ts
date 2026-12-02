import { useEffect, useState } from "react";
import { readLocalStorageItem } from "../../_lib/browser-storage";
import { productionImeInputWidthStorageKey } from "./common";
import { clampProductionImeInputWidth } from "./ime-input";

export function useProductionImeInputWidth(enabled: boolean) {
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const raw = readLocalStorageItem(productionImeInputWidthStorageKey);
    if (raw === null || raw.trim() === "") return;
    const value = Number(raw);
    const savedWidth = value > 0 ? clampProductionImeInputWidth(value) : null;
    if (savedWidth !== null) setWidth(savedWidth);
  }, [enabled]);

  return [width, setWidth] as const;
}
