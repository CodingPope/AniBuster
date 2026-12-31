import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { Button, CloseButton } from "@/components/ui/Button";
import { SWAP_REASONS, type SwapReason } from "@/lib/store/swapReasons";
import styles from "./ActionBar.module.css";

interface ActionBarProps {
  pager: ReactNode;
  isAskingWhy: boolean;
  onAskWhy: () => void;
  onSwap: (reason?: SwapReason) => void;
  onWatch: () => void;
  onClose: () => void;
  closeRef: RefObject<HTMLButtonElement | null>;
  swapRef: RefObject<HTMLButtonElement | null>;
}

/** The first press on Swap offers reasons. The same button then swaps without one. */
export function ActionBar({ pager, isAskingWhy, onAskWhy, onSwap, onWatch, onClose, closeRef, swapRef }: ActionBarProps) {
  const firstReasonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isAskingWhy) firstReasonRef.current?.focus();
  }, [isAskingWhy]);

  return (
    <div className={styles.bar}>
      {isAskingWhy && (
        <div className={styles.reasons} role="group" aria-label="What's wrong with it?">
          {SWAP_REASONS.map(({ reason, label }, index) => (
            <Button
              key={reason}
              ref={index === 0 ? firstReasonRef : undefined}
              className={styles.reason}
              onClick={() => onSwap(reason)}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      {pager}
      <div className={styles.actions}>
        <CloseButton ref={closeRef} className={styles.close} onClick={onClose} />
        <Button
          ref={swapRef}
          className={styles.action}
          aria-expanded={isAskingWhy ? undefined : false}
          onClick={() => (isAskingWhy ? onSwap() : onAskWhy())}
        >
          {isAskingWhy ? "Just swap it" : "Swap it"}
        </Button>
        <Button variant="primary" className={styles.action} onClick={onWatch}>Watch this</Button>
      </div>
    </div>
  );
}
