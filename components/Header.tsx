import type { RefObject } from "react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { classNames } from "@/lib/classNames";
import styles from "./Header.module.css";

interface HeaderProps {
  /** On the store screen it is painted steel above the shelves. Otherwise the logo hangs from the ceiling. */
  isMounted: boolean;
  showCardButton: boolean;
  cardButtonRef: RefObject<HTMLButtonElement | null>;
  onOpenCard: () => void;
}

export function Header({ isMounted, showCardButton, cardButtonRef, onOpenCard }: HeaderProps) {
  return (
    <header className={classNames(styles.header, isMounted ? styles.mounted : styles.hanging)}>
      <span className={styles.logo}><Logo /></span>
      {showCardButton && (
        <Button ref={cardButtonRef} className={styles.cardButton} onClick={onOpenCard}>
          <i aria-hidden="true" />
          <span>Your card</span>
        </Button>
      )}
    </header>
  );
}
