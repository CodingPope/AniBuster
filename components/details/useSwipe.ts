import { useLayoutEffect, useRef, type PointerEvent, type RefObject } from "react";
import { finished, prefersReducedMotion } from "@/hooks/media";

/** Smaller moves could still be a tap or a scroll. */
const START_PX = 10;
/** How far a slow drag has to go, as a share of the screen. A quick flick can be shorter. */
const FAR_ENOUGH = 0.22;
const FLICK_PX_PER_MS = 0.45;
const SLIDE_MS = 170;

interface Drag {
  pointerId: number;
  x: number;
  y: number;
  startedAt: number;
  isSideways: boolean;
}

interface SwipeOptions {
  sceneRef: RefObject<HTMLElement | null>;
  /** Changes when another case is shown, so that one can slide in. */
  shownId: string;
  isEnabled: boolean;
  onBrowse: (direction: 1 | -1) => void;
}

/** Drags the case sideways with a finger, and slides the next one in. Mice use the arrows, so text can be selected. */
export function useSwipe({ sceneRef, shownId, isEnabled, onBrowse }: SwipeOptions) {
  const drag = useRef<Drag | null>(null);
  const arrivingFrom = useRef<1 | -1 | null>(null);
  const isLeaving = useRef(false);

  function slide(from: string, to: string, options?: KeyframeAnimationOptions) {
    return sceneRef.current?.animate([{ translate: from }, { translate: to }], { duration: SLIDE_MS, easing: "ease-out", ...options });
  }

  useLayoutEffect(() => {
    const direction = arrivingFrom.current;
    const scene = sceneRef.current;
    arrivingFrom.current = null;
    isLeaving.current = false;
    if (!scene) return;
    scene.getAnimations().filter((animation) => animation.id === "leave").forEach((animation) => animation.cancel());
    scene.style.translate = "";
    if (!direction || prefersReducedMotion()) return;
    scene.animate([{ translate: `${direction * 100}vw` }, { translate: "0px" }], { duration: SLIDE_MS * 1.4, easing: "ease-out" });
  }, [shownId, sceneRef]);

  async function browse(direction: 1 | -1) {
    if (!isEnabled || isLeaving.current) return;
    isLeaving.current = true;
    arrivingFrom.current = direction;
    if (!prefersReducedMotion()) {
      const from = sceneRef.current?.style.translate || "0px";
      const leaving = slide(from, `${direction * -100}vw`, { id: "leave", fill: "forwards", easing: "ease-in" });
      if (leaving) await finished(leaving);
      if (!sceneRef.current) return; // closed meanwhile
    }
    onBrowse(direction);
  }

  function release(event: PointerEvent, isCancelled: boolean) {
    const current = drag.current;
    if (current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!current.isSideways) return;
    const moved = event.clientX - current.x;
    const speed = Math.abs(moved) / Math.max(1, event.timeStamp - current.startedAt);
    if (!isCancelled && (Math.abs(moved) > window.innerWidth * FAR_ENOUGH || speed > FLICK_PX_PER_MS)) {
      void browse(moved < 0 ? 1 : -1);
      return;
    }
    const scene = sceneRef.current;
    if (!scene) return;
    if (!prefersReducedMotion()) slide(scene.style.translate || "0px", "0px");
    scene.style.translate = "";
  }

  return {
    browse: (direction: 1 | -1) => void browse(direction),
    swipeHandlers: {
      onPointerDown(event: PointerEvent) {
        if (event.pointerType === "mouse" || !event.isPrimary || !isEnabled || isLeaving.current) return;
        drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, startedAt: event.timeStamp, isSideways: false };
      },
      onPointerMove(event: PointerEvent) {
        const current = drag.current;
        if (current?.pointerId !== event.pointerId) return;
        const [x, y] = [event.clientX - current.x, event.clientY - current.y];
        if (!current.isSideways && Math.abs(x) > START_PX && Math.abs(x) > Math.abs(y)) current.isSideways = true;
        if (current.isSideways && sceneRef.current) sceneRef.current.style.translate = `${x}px`;
      },
      onPointerUp: (event: PointerEvent) => release(event, false),
      onPointerCancel: (event: PointerEvent) => release(event, true),
    },
  };
}
