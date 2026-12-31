import { classNames } from "@/lib/classNames";
import { getTitle } from "@/lib/catalog";
import { SLOTS, type SlotIndex, type StoreSession } from "@/lib/store/session";
import styles from "./Pager.module.css";

interface PagerProps {
  slot: SlotIndex;
  picks: StoreSession["picks"];
  onBrowse: (direction: 1 | -1) => void;
}

/** Shows there are more picks to swipe to, and does the same for people who don't swipe. */
export function Pager({ slot, picks, onBrowse }: PagerProps) {
  const filled = SLOTS.filter((other) => picks[other]);
  const pick = picks[slot];
  return (
    <div className={styles.pager}>
      <button type="button" className={styles.arrow} aria-label="Previous pick" onClick={() => onBrowse(-1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg>
      </button>
      <span className={styles.dots} aria-hidden="true">
        {filled.map((other) => <i key={other} className={classNames(other === slot && styles.current)} />)}
      </span>
      <button type="button" className={styles.arrow} aria-label="Next pick" onClick={() => onBrowse(1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" /></svg>
      </button>
      <span className="visually-hidden" role="status">
        {pick && `${pick.role}: ${getTitle(pick.titleId).title}. Pick ${filled.indexOf(slot) + 1} of ${filled.length}.`}
      </span>
    </div>
  );
}
