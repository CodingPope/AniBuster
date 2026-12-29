"use client";

import { useState } from "react";
import { Wordmark } from "@/components/brand/Wordmark";
import { Button, CloseButton } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { getTitle } from "@/lib/catalog";
import { formatEpisodes } from "@/lib/catalog/describe";
import { copyText } from "@/lib/copyText";
import { receiptText } from "@/lib/store/receipt";
import type { StoreSession } from "@/lib/store/session";
import styles from "./Receipt.module.css";

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

interface ReceiptProps {
  session: StoreSession;
  onNewCard: () => void;
  onClose: () => void;
}

export function Receipt({ session, onNewCard, onClose }: ReceiptProps) {
  const [copyResult, setCopyResult] = useState("");

  async function handleCopy(container: HTMLElement) {
    const copied = await copyText(receiptText(session), container);
    setCopyResult(copied ? "Copied. Go send it to someone." : "Your browser blocked copying. Try a screenshot.");
  }

  return (
    <Modal className={styles.dialog} labelledBy="receipt-title" onClose={onClose}>
      <div className={styles.paper}>
        <CloseButton onClick={onClose} />
        <h2 id="receipt-title"><Wordmark /></h2>
        <p className={styles.date}>{DATE_FORMAT.format(new Date())}</p>
        <ol>
          {session.picks.map((pick) => {
            if (!pick) return null;
            const title = getTitle(pick.titleId);
            return (
              <li key={pick.titleId}>
                <span>
                  {pick.role}
                  <strong>{title.title}</strong>
                  {pick.titleId === session.lockedId && <span className={styles.watching}>Watching this one</span>}
                </span>
                <span className={styles.length}>{formatEpisodes(title)}</span>
              </li>
            );
          })}
        </ol>
        <details className={styles.reveal}>
          <summary>Picked from {session.stocked.length} titles on your wall</summary>
          <p>
            The wall wasn&apos;t decoration. Every cover you saw was a real candidate for your card, and your three picks
            came from it.
          </p>
          <p>
            This demo uses sample data and simple theme matching. In the finished app, AI suggests the titles, code
            checks each one against real anime data, and then AI picks three from what&apos;s left.
          </p>
        </details>
        <div className={styles.actions}>
          <Button variant="primary" onClick={(event) => handleCopy(event.currentTarget.parentElement ?? document.body)}>
            Copy receipt
          </Button>
          <Button onClick={onNewCard}>New card</Button>
        </div>
        <p className={styles.copyResult} role="status">{copyResult}</p>
      </div>
    </Modal>
  );
}
