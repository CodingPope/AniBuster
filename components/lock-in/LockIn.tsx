"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Cover } from "@/components/covers/Cover";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { prefersReducedMotion } from "@/hooks/media";
import { getTitle } from "@/lib/catalog";
import { commitmentOf, type Commitment } from "@/lib/catalog/describe";
import { classNames } from "@/lib/classNames";
import { Hand } from "./Hand";
import styles from "./LockIn.module.css";

const SEND_OFF: Record<Commitment, string> = {
  movie: "Grab the popcorn.",
  short: "Start with one episode tonight.",
  weeks: "That's your next couple of weeks sorted.",
  haul: "See you in a few months.",
};
const MS_PER_LETTER = 24;

/** Reveals text one letter at a time, like an old RPG text box. */
function useTypewriter(text: string): string {
  const [length, setLength] = useState(() => (prefersReducedMotion() ? text.length : 0));
  useEffect(() => {
    if (length >= text.length) return;
    const timer = setTimeout(() => setLength(length + 1), MS_PER_LETTER);
    return () => clearTimeout(timer);
  }, [length, text.length]);
  return text.slice(0, length);
}

interface LockInProps {
  titleId: string;
  onPrintReceipt: () => void;
  onClose: () => void;
}

export function LockIn({ titleId, onPrintReceipt, onClose }: LockInProps) {
  const title = getTitle(titleId);
  const message = `You got ${title.title}! ${SEND_OFF[commitmentOf(title)]}`;
  const typed = useTypewriter(message);
  const receiptRef = useRef<HTMLButtonElement>(null);
  const holdRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    holdRef.current?.animate(
      [{ transform: "translateY(70vh)" }, { transform: "translateY(-26px)", offset: 0.7 }, { transform: "none" }],
      { duration: 750, easing: "ease-out" },
    );
  }, []);

  return (
    <Modal className={styles.dialog} label="Locked in" initialFocus={receiptRef} onClose={onClose}>
      <div className={styles.scene}>
        <div className={styles.rays} />
        <div ref={holdRef} className={styles.hold}>
          <Cover title={title} className={styles.cover} />
          <Hand className={classNames(styles.hand, styles.left)} />
          <Hand className={classNames(styles.hand, styles.right)} />
        </div>
        <div className={styles.textBox}>
          <p className="visually-hidden" role="status">{message}</p>
          <p aria-hidden="true">{typed}</p>
          <div className={styles.actions}>
            <Button ref={receiptRef} variant="primary" onClick={onPrintReceipt}>Print my receipt</Button>
            <Button onClick={onClose}>Keep looking</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
