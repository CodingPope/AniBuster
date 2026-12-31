"use client";

import { useRef, useState, type KeyboardEvent, type WheelEvent } from "react";
import { Cover } from "@/components/covers/Cover";
import { Modal } from "@/components/ui/Modal";
import { useStreaming } from "@/hooks/useStreaming";
import type { MembershipCard } from "@/lib/card/card";
import { getTitle } from "@/lib/catalog";
import { classNames } from "@/lib/classNames";
import { staffNote, type StaffNote } from "@/lib/matching/matching";
import type { Pick, SlotIndex, StoreSession } from "@/lib/store/session";
import type { SwapReason } from "@/lib/store/swapReasons";
import { ActionBar } from "./ActionBar";
import { CaseBack, DETAILS_TITLE_ID } from "./CaseBack";
import { CaseSpine } from "./CaseSpine";
import { Pager } from "./Pager";
import { useCaseMotion } from "./useCaseMotion";
import { useFitPrint } from "./useFitPrint";
import { useSwipe } from "./useSwipe";
import styles from "./CaseDetails.module.css";

interface CaseDetailsProps {
  pick: Pick;
  slot: SlotIndex;
  /** All three, to swipe between. */
  picks: StoreSession["picks"];
  /** The AI's reason for this title, if it gave one. */
  note?: StaffNote;
  card: MembershipCard;
  /** Where the case sat on the shelf, so it can flip up from there. */
  openedFrom?: DOMRect;
  onSwap: (reason?: SwapReason) => void;
  onWatch: () => void;
  onBrowse: (direction: 1 | -1) => void;
  onClose: () => void;
}

/** A closed 3D case seen from the back. */
export function CaseDetails({ pick, slot, picks, note, card, openedFrom, onSwap, onWatch, onBrowse, onClose }: CaseDetailsProps) {
  const title = getTitle(pick.titleId);
  const [isAskingWhy, setIsAskingWhy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const swapRef = useRef<HTMLButtonElement>(null);
  const sleeveRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const spineTitleRef = useRef<HTMLDivElement>(null);
  const { sceneRef, boxRef, handlePointerMove } = useCaseMotion(openedFrom);
  const streaming = useStreaming(title);
  useFitPrint({ sleeveRef, printRef, mainRef }, spineTitleRef, title.id, streaming);
  const canBrowse = picks.filter(Boolean).length > 1;
  const { browse, swipeHandlers } = useSwipe({ sceneRef, shownId: title.id, isEnabled: canBrowse, onBrowse: handleBrowse });

  function handleBrowse(direction: 1 | -1) {
    setIsAskingWhy(false);
    onBrowse(direction);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    browse(event.key === "ArrowRight" ? 1 : -1);
  }

  function handleEscape(): boolean {
    if (!isAskingWhy) return false;
    setIsAskingWhy(false);
    swapRef.current?.focus();
    return true;
  }

  /** Scrolls the print from anywhere on the screen, not only when the pointer is over it. */
  function handleWheel(event: WheelEvent) {
    const print = printRef.current;
    if (print && event.target instanceof Node && !print.contains(event.target)) print.scrollTop += event.deltaY;
  }

  return (
    <Modal
      className={styles.dialog}
      labelledBy={DETAILS_TITLE_ID}
      initialFocus={closeRef}
      onClose={onClose}
      onEscape={handleEscape}
    >
      <div
        className={styles.stage}
        {...swipeHandlers}
        onPointerMove={(event) => {
          handlePointerMove(event);
          swipeHandlers.onPointerMove(event);
        }}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        onClick={(event) => {
          if (event.target === event.currentTarget || event.target === sceneRef.current) onClose();
        }}
      >
        <div ref={sceneRef} className={styles.scene}>
          <div ref={boxRef} className={styles.box} onClick={() => setIsAskingWhy(false)}>
            <div className={classNames(styles.side, styles.front)} aria-hidden="true">
              <Cover title={title} className={styles.cover} />
            </div>
            <div className={classNames(styles.side, styles.spine)} aria-hidden="true">
              <CaseSpine title={title} titleRef={spineTitleRef} />
            </div>
            <div className={classNames(styles.side, styles.opening)} />
            <div className={classNames(styles.side, styles.top)} />
            <div className={classNames(styles.side, styles.bottom)} />
            <div className={classNames(styles.side, styles.back)}>
              <CaseBack
                key={title.id}
                title={title}
                role={pick.role}
                note={note ?? staffNote(title, card)}
                moods={card.moods}
                streaming={streaming}
                sleeveRef={sleeveRef}
                printRef={printRef}
                mainRef={mainRef}
              />
            </div>
          </div>
          <div className={styles.shadow} />
        </div>
        <ActionBar
          isAskingWhy={isAskingWhy}
          onAskWhy={() => setIsAskingWhy(true)}
          onSwap={onSwap}
          onWatch={onWatch}
          pager={canBrowse && <Pager slot={slot} picks={picks} onBrowse={browse} />}
          onClose={onClose}
          closeRef={closeRef}
          swapRef={swapRef}
        />
      </div>
    </Modal>
  );
}
