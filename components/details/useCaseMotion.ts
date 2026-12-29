import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { prefersReducedMotion } from "@/hooks/media";

/** Flat to the screen, so the print is level and easy to read. Matches --ry in the CSS. */
const REST_ANGLE = 180;
/** Kept tiny, because people read while the mouse moves. */
const TILT = { x: 0.6, y: 1.2 };
const CENTER_DEPTH = "translateZ(calc(var(--d) / -2))";
const FLIP: KeyframeAnimationOptions = { duration: 620, easing: "cubic-bezier(.35,.05,.2,1)" };

/** Flips the case from its spot on the shelf to its back, then tilts it with the mouse. */
export function useCaseMotion(openedFrom: DOMRect | undefined) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scene = sceneRef.current;
    const box = boxRef.current;
    if (!scene || !box || !openedFrom || prefersReducedMotion()) return;

    const to = scene.getBoundingClientRect();
    const x = openedFrom.left + openedFrom.width / 2 - (to.left + to.width / 2);
    const y = openedFrom.top + openedFrom.height / 2 - (to.top + to.height / 2);
    const scale = `scale(${openedFrom.width / to.width}, ${openedFrom.height / to.height})`;
    const flip = box.animate(
      [
        { transform: `translate(${x}px, ${y}px) ${scale} ${CENTER_DEPTH} rotateX(0deg) rotateY(0deg)` },
        { transform: `translate(0, -10px) scale(.92, .92) ${CENTER_DEPTH} rotateX(4deg) rotateY(80deg)`, offset: 0.5 },
        { transform: `translate(0, 0) scale(1, 1) ${CENTER_DEPTH} rotateX(0deg) rotateY(${REST_ANGLE}deg)` },
      ],
      FLIP,
    );
    // Start face on, then move the camera to the right so the spine comes into view.
    const camera = scene.animate([{ perspectiveOrigin: "50% 50%" }, { perspectiveOrigin: "300% -20%" }], FLIP);
    return () => {
      flip.cancel();
      camera.cancel();
    };
  }, [openedFrom]);

  function handlePointerMove(event: PointerEvent) {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const x = event.clientX / window.innerWidth - 0.5;
    const y = event.clientY / window.innerHeight - 0.5;
    boxRef.current?.style.setProperty("--ry", `${REST_ANGLE + x * TILT.y}deg`);
    boxRef.current?.style.setProperty("--rx", `${-y * TILT.x}deg`);
  }

  return { sceneRef, boxRef, handlePointerMove };
}
