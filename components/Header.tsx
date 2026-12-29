import type { RefObject } from "react";
import { Wordmark } from "@/components/brand/Wordmark";
import { Button } from "@/components/ui/Button";
import styles from "./Header.module.css";

interface HeaderProps {
  showCardButton: boolean;
  cardButtonRef: RefObject<HTMLButtonElement | null>;
  onOpenCard: () => void;
}

export function Header({ showCardButton, cardButtonRef, onOpenCard }: HeaderProps) {
  return (
    <header className={styles.header}>
      <span className={styles.logo}><Wordmark /></span>
      {showCardButton && (
        <Button ref={cardButtonRef} className={styles.cardButton} onClick={onOpenCard}>
          <i aria-hidden="true" />
          <span>Your card</span>
        </Button>
      )}
    </header>
  );
}
