import { useCallback, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { finished, prefersReducedMotion } from "./media";

export interface Flight {
  titleId: string;
  /** Where the case lands. It is drawn here and animated in from its start. */
  target: DOMRect;
}

interface FlightPlan {
  titleId: string;
  from: DOMRect | undefined;
  to: DOMRect | undefined;
  durationMs: number;
}

/** Flies a copy of a case between two spots on the page, one at a time. */
export function useFlight() {
  const [flight, setFlight] = useState<Flight | null>(null);
  const flyerRef = useRef<HTMLDivElement>(null);

  const fly = useCallback(
    async ({ titleId, from, to: target, durationMs }: FlightPlan) => {
      if (prefersReducedMotion() || !from?.width || !target?.width) return;

      flushSync(() => setFlight({ titleId, target }));
      const flyer = flyerRef.current;
      if (flyer) {
        const scale = from.width / target.width;
        const x = from.left - target.left;
        const y = from.top - target.top;
        await finished(
          flyer.animate(
            [
              { transform: `translate(${x}px, ${y}px) scale(${scale})` },
              {
                transform: `translate(${x / 2}px, ${y / 2 - 40}px) scale(${((scale + 1) / 2) * 1.12}) rotate(3deg)`,
                offset: 0.5,
              },
              { transform: "none" },
            ],
            { duration: durationMs, easing: "cubic-bezier(.3,.1,.2,1)" },
          ),
        );
      }
      flushSync(() => setFlight(null));
    },
    [],
  );

  return { flight, flyerRef, fly };
}
