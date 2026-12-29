"use client";

import { useState } from "react";
import { Wordmark } from "@/components/brand/Wordmark";
import { Button, CloseButton } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { getTitle } from "@/lib/catalog";
import { formatEpisodes } from "@/lib/catalog/describe";
import { BRAND_NAME } from "@/lib/brand";
import { copyText } from "@/lib/copyText";
import { shareText } from "@/lib/shareText";
import { receiptText } from "@/lib/store/receipt";
import type { StoreSession } from "@/lib/store/session";
import styles from "./Receipt.module.css";

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });
const COPIED = "Copied. Go send it to someone.";
const BLOCKED = "Your browser blocked copying. Try a screenshot.";

interface ReceiptProps {
  session: StoreSession;
  onNewCard: () => void;
  onClose: () => void;
}

export function Receipt({ session, onNewCard, onClose }: ReceiptProps) {
  const [message, setMessage] = useState("");

  async function handleCopy(container: HTMLElement) {
    const copied = await copyText(receiptText(session), container);
    setMessage(copied ? COPIED : BLOCKED);
  }

  async function handleShare(container: HTMLElement) {
    const result = await shareText(
      { title: `My ${BRAND_NAME} picks`, text: receiptText(session), url: window.location.origin },
      container,
    );
    setMessage({ shared: "Shared.", copied: COPIED, cancelled: "", failed: BLOCKED }[result]);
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
            Every cover on your wall fit your card, and your three picks came from that wall.
          </p>
          <p>
            {session.pickedBy === "ai"
              ? "AI suggested titles for your card, code checked new ones on AniList, and AI picked three from the wall."
              : "The AI wasn't part of this one. Your picks came from our sample titles and simple theme matching."}
          </p>
        </details>
        <div className={styles.actions}>
          <Button variant="primary" onClick={(event) => handleShare(event.currentTarget.parentElement ?? document.body)}>
            Share
          </Button>
          <Button onClick={(event) => handleCopy(event.currentTarget.parentElement ?? document.body)}>Copy receipt</Button>
          <Button onClick={onNewCard}>New card</Button>
        </div>
        <p className={styles.message} role="status">{message}</p>
      </div>
    </Modal>
  );
}
