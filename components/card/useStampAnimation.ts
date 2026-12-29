import { useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { finished, prefersReducedMotion, wait } from "@/hooks/media";

/** Stamps the card, then shrinks it into its button in the header while the counter drops away. */
export function useStampAnimation(targetRef: RefObject<HTMLButtonElement | null>, onShrink: () => void) {
  const cardRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const stampRef = useRef<HTMLDivElement>(null);
  const [isStamped, setIsStamped] = useState(false);

  async function stamp() {
    flushSync(() => setIsStamped(true));
    const animation = stampRef.current?.animate(
      [
        { transform: "rotate(-13deg) scale(2.6)", opacity: 0 },
        { transform: "rotate(-13deg) scale(.94)", opacity: 1, offset: 0.7 },
        { transform: "rotate(-13deg)", opacity: 1 },
      ],
      { duration: 320 },
    );
    if (animation) await finished(animation);
  }

  async function shrink() {
    flushSync(onShrink);
    const card = cardRef.current;
    const target = targetRef.current;
    if (!card || !target) return;
    const from = card.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const x = to.left - from.left;
    const y = to.top - from.top;

    counterRef.current?.animate([{ transform: "none" }, { transform: "translateY(110vh)" }], {
      duration: 650,
      easing: "ease-in",
      fill: "forwards",
    });
    await finished(
      card.animate(
        [
          { transform: "none", opacity: 1 },
          {
            transform: `translate(${x}px, ${y}px) scale(${to.width / from.width}, ${to.height / from.height})`,
            opacity: 0.7,
          },
        ],
        { duration: 620, easing: "ease-in", fill: "forwards" },
      ),
    );
  }

  async function play() {
    if (prefersReducedMotion()) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
    await wait(300);
    await stamp();
    await wait(380);
    await shrink();
  }

  return { cardRef, counterRef, stampRef, isStamped, play };
}
