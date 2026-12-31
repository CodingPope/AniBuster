"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Cover } from "@/components/covers/Cover";
import { Receipt } from "@/components/receipt/Receipt";
import { CloseButton } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { prefersReducedMotion } from "@/hooks/media";
import { getTitle } from "@/lib/catalog";
import { commitmentOf, type Commitment } from "@/lib/catalog/describe";
import { classNames } from "@/lib/classNames";
import { stackOrder } from "@/lib/store/receipt";
import type { StoreSession } from "@/lib/store/session";
import { Hand } from "./Hand";
import styles from "./Checkout.module.css";

const SEND_OFF: Record<Commitment, string> = {
  movie: "Grab the popcorn.",
  short: "Start with one episode tonight.",
  weeks: "That's your next couple of weeks sorted.",
  haul: "See you in a few months.",
};
const MS_PER_LETTER = 24;
/** Long enough to see the cases and finish reading before the receipt covers them. */
const READING_MS = 1300;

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

interface CheckoutProps {
  session: StoreSession;
  onNewCard: () => void;
  onClose: () => void;
}

/** The cashier hands over all three cases, then the receipt prints by itself. */
export function Checkout({ session, onNewCard, onClose }: CheckoutProps) {
  const [top, ...others] = stackOrder(session).map(getTitle);
  const message = top.id === session.lockedId
    ? `You got ${top.title}! ${SEND_OFF[commitmentOf(top)]}`
    : `All yours! Start with ${top.title}.`;
  const typed = useTypewriter(message);
  const [isPrinted, setIsPrinted] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const holdRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setIsPrinted(true), message.length * MS_PER_LETTER + READING_MS);
    return () => clearTimeout(timer);
  }, [message]);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    holdRef.current?.animate(
      [{ transform: "translateY(70vh)" }, { transform: "translateY(-26px)", offset: 0.7 }, { transform: "none" }],
      { duration: 750, easing: "ease-out" },
    );
  }, []);

  return (
    <>
      {/* Before the scene, so it closes first and focus goes back through both dialogs to the store. */}
      {isPrinted && <Receipt session={session} onNewCard={onNewCard} onClose={onClose} />}
      <Modal className={styles.dialog} label="Checkout" initialFocus={closeRef} onClose={onClose}>
        <div className={styles.scene} onClick={() => setIsPrinted(true)}>
          <div className={styles.rays} />
          <div ref={holdRef} className={styles.hold}>
            {others.map((title) => <Cover key={title.id} title={title} className={styles.under} />)}
            <Cover title={top} className={styles.cover} />
            <Hand className={classNames(styles.hand, styles.left)} />
            <Hand className={classNames(styles.hand, styles.right)} />
          </div>
          <div className={styles.textBox}>
            <p className="visually-hidden" role="status">{message}</p>
            <p aria-hidden="true">{typed}</p>
          </div>
        </div>
        <CloseButton ref={closeRef} className={styles.close} onClick={onClose} />
      </Modal>
    </>
  );
}
