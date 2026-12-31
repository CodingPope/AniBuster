"use client";

import { useState } from "react";
import { PrintedLogo } from "@/components/brand/PrintedLogo";
import { Button, CloseButton } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { BRAND_NAME } from "@/lib/brand";
import { drawReceipt } from "@/lib/receiptImage";
import { saveImage, shareImage } from "@/lib/shareImage";
import { howPicked, receiptLines } from "@/lib/store/receipt";
import type { StoreSession } from "@/lib/store/session";
import styles from "./Receipt.module.css";

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });
const SAVED = "Saved. Look in your downloads.";
const FAILED = "We couldn't make the image. Try a screenshot.";

interface ReceiptProps {
  session: StoreSession;
  onNewCard: () => void;
  onClose: () => void;
}

export function Receipt({ session, onNewCard, onClose }: ReceiptProps) {
  const [message, setMessage] = useState("");
  const [date] = useState(() => DATE_FORMAT.format(new Date()));
  const lines = receiptLines(session);
  // Drawn right away, because browsers only open the share menu if it follows the tap without a wait.
  const [drawing] = useState(() =>
    drawReceipt({ lines, date, titleCount: session.stocked.length, site: window.location.host }).catch((error: unknown) => {
      console.warn("The receipt image couldn't be made:", error);
      return undefined;
    }));

  async function handleShare() {
    const image = await drawing;
    if (!image) return setMessage(FAILED);
    const result = await shareImage(image, `My three from ${BRAND_NAME}. Get yours: ${window.location.origin}`);
    setMessage({ shared: "Shared.", copied: "Copied the image. Go paste it to someone.", saved: SAVED, cancelled: "" }[result]);
  }

  async function handleSave() {
    const image = await drawing;
    if (image) saveImage(image);
    setMessage(image ? SAVED : FAILED);
  }

  return (
    <Modal className={styles.dialog} labelledBy="receipt-title" onClose={onClose}>
      <div className={styles.paper}>
        <CloseButton onClick={onClose} />
        <h2 id="receipt-title"><PrintedLogo paper="var(--paper)" /></h2>
        <p className={styles.date}>{date}</p>
        <ol>
          {lines.map(({ titleId, role, title, length, isWatching }) => (
            <li key={titleId}>
              <span>
                {role}
                <strong>{title}</strong>
                {isWatching && <span className={styles.watching}>Watching this one</span>}
              </span>
              <span className={styles.length}>{length}</span>
            </li>
          ))}
        </ol>
        <details className={styles.reveal}>
          <summary>Picked from {session.stocked.length} titles on your wall</summary>
          <p>
            Every cover on your wall fit your card, and your three picks came from that wall.
          </p>
          <p>{howPicked(session)}</p>
        </details>
        <div className={styles.actions}>
          <Button variant="primary" onClick={() => void handleShare()}>Share</Button>
          <Button onClick={() => void handleSave()}>Save image</Button>
          <Button onClick={onNewCard}>New card</Button>
        </div>
        <p className={styles.message} role="status">{message}</p>
      </div>
    </Modal>
  );
}
