import { useLayoutEffect, type RefObject } from "react";
import type { CaseBackRefs } from "./CaseBack";

const MIN_PRINT = 14;
const MAX_PRINT = { phone: 18, desktop: 21 };
const MIN_SPINE = 12;
const STEP = 0.5;

function isClipped({ scrollWidth, clientWidth, scrollHeight, clientHeight }: HTMLElement): boolean {
  return scrollWidth > clientWidth || scrollHeight > clientHeight;
}

/** The largest type where all the main info shows at once. At the minimum size the print scrolls instead. */
function fitBack(sleeve: HTMLElement, print: HTMLElement, main: HTMLElement) {
  let size = window.innerWidth > 600 ? MAX_PRINT.desktop : MAX_PRINT.phone;
  sleeve.style.setProperty("--fs", `${size}px`);
  while (main.offsetHeight > print.clientHeight && size > MIN_PRINT) {
    size -= STEP;
    sleeve.style.setProperty("--fs", `${size}px`);
  }
}

function fitSpine(spineTitle: HTMLElement) {
  spineTitle.style.fontSize = "";
  let size = parseFloat(getComputedStyle(spineTitle).fontSize);
  while (isClipped(spineTitle) && size > MIN_SPINE) {
    size = Math.max(MIN_SPINE, size - STEP);
    spineTitle.style.fontSize = `${size}px`;
  }
}

/** Sizes the print to the case, and again when the window or the content changes, or the fonts arrive. */
export function useFitPrint(
  { sleeveRef, printRef, mainRef }: CaseBackRefs,
  spineTitleRef: RefObject<HTMLElement | null>,
  titleId: string,
  content: unknown,
) {
  useLayoutEffect(() => {
    const fit = () => {
      if (sleeveRef.current && printRef.current && mainRef.current) {
        fitBack(sleeveRef.current, printRef.current, mainRef.current);
      }
      if (spineTitleRef.current) fitSpine(spineTitleRef.current);
    };
    fit();
    document.fonts.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [sleeveRef, printRef, mainRef, spineTitleRef, titleId, content]);
}
