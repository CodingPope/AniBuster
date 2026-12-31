"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MembershipCardForm } from "@/components/card/MembershipCardForm";
import { Checkout } from "@/components/checkout/Checkout";
import { CaseDetails } from "@/components/details/CaseDetails";
import { JumpBar } from "@/components/dev/JumpBar";
import { Header } from "@/components/Header";
import { EmptyShelf } from "@/components/store/EmptyShelf";
import { Flyer } from "@/components/store/Flyer";
import { PicksShelf } from "@/components/store/PicksShelf";
import { PullDialog } from "@/components/store/PullDialog";
import { StoreBackdrop } from "@/components/store/StoreBackdrop";
import { Wall } from "@/components/store/Wall";
import { useMembershipCard } from "@/hooks/useMembershipCard";
import { useVideoStore } from "@/hooks/useVideoStore";
import { recognizedOnly } from "@/lib/recommendations/favorites";
import { neighborSlot, type SlotIndex, type SlotSelection } from "@/lib/store/session";
import type { SwapReason } from "@/lib/store/swapReasons";
import styles from "./AniBuster.module.css";

type Dialog =
  | { kind: "details"; slot: SlotIndex; openedFrom?: DOMRect }
  | { kind: "pull"; titleId: string }
  | { kind: "checkout" };

/** Decides which screen and dialog are open. Each screen manages its own state. */
export function AniBuster() {
  const { card, updateCard } = useMembershipCard();
  const store = useVideoStore();
  const { session, refs } = store;
  const [screen, setScreen] = useState<"card" | "store">("card");
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const cardButtonRef = useRef<HTMLButtonElement>(null);

  const closeDialog = () => setDialog(null);

  function openCard() {
    if (screen === "card" && !dialog) return;
    store.close();
    setDialog(null);
    setIsEnrolling(false);
    setScreen("card");
    window.scrollTo(0, 0);
  }

  function openStore(options?: Parameters<typeof store.start>[0]) {
    flushSync(() => {
      setDialog(null);
      setIsEnrolling(false);
      setScreen("store");
    });
    return store.start(options);
  }

  function returnToPicks() {
    flushSync(() => setScreen("store"));
    window.scrollTo(0, 0);
    store.resume();
  }

  function openDetails(slot: SlotIndex) {
    if (store.isReady()) setDialog({ kind: "details", slot, openedFrom: store.pickRect(slot) });
  }

  function choosePullTarget(titleId: string) {
    if (store.isReady()) setDialog({ kind: "pull", titleId });
  }

  function swap(slots: SlotSelection, reason?: SwapReason) {
    flushSync(closeDialog);
    void store.swap(slots, reason);
  }

  function lockIn(slot: SlotIndex) {
    if (store.lockIn(slot)) setDialog({ kind: "checkout" });
  }

  /** The case that's open can change, so focus goes to that one and not to the one that was tapped. */
  function closeDetails(slot: SlotIndex) {
    flushSync(closeDialog);
    refs.pickRefs.current[slot]?.focus({ preventScroll: true });
  }

  function renderDialog() {
    if (!dialog || !session) return null;
    switch (dialog.kind) {
      case "details": {
        const pick = session.picks[dialog.slot];
        return pick && (
          <CaseDetails
            pick={pick}
            slot={dialog.slot}
            picks={session.picks}
            note={session.notes[pick.titleId]}
            card={recognizedOnly(card, session.unrecognized)}
            openedFrom={dialog.openedFrom}
            onSwap={(reason) => swap([dialog.slot], reason)}
            onWatch={() => lockIn(dialog.slot)}
            onBrowse={(direction) => setDialog({ ...dialog, slot: neighborSlot(session.picks, dialog.slot, direction) })}
            onClose={() => closeDetails(dialog.slot)}
          />
        );
      }
      case "pull":
        return (
          <PullDialog
            titleId={dialog.titleId}
            picks={session.picks}
            onReplace={(slot) => {
              flushSync(closeDialog);
              void store.replacePick(slot, dialog.titleId);
            }}
            onClose={closeDialog}
          />
        );
      case "checkout":
        return <Checkout session={session} onNewCard={openCard} onClose={closeDialog} />;
      default: {
        const _exhaustive: never = dialog;
        return _exhaustive;
      }
    }
  }

  return (
    <>
      <div className="visually-hidden" role="status">
        {screen === "store" && <span key={store.announcement.id}>{store.announcement.text}</span>}
      </div>
      <StoreBackdrop isDimmed={screen === "store" || isEnrolling} />
      <Header
        isMounted={screen === "store"}
        showCardButton={screen === "store" || isEnrolling}
        cardButtonRef={cardButtonRef}
        onOpenCard={openCard}
      />
      <main>
        {screen === "card" && (
          <MembershipCardForm
            card={card}
            onChange={updateCard}
            shrinkTargetRef={cardButtonRef}
            onShrink={() => setIsEnrolling(true)}
            onSubmit={() => void openStore()}
            onReturn={session?.phase === "ready" ? returnToPicks : undefined}
          />
        )}
        {screen === "store" && session && (
          <section ref={refs.storeRef} className={styles.fixture}>
            {session.phase === "empty" ? (
              <EmptyShelf onChangeCard={openCard} />
            ) : (
              <>
                <PicksShelf
                  session={session}
                  status={store.announcement.text}
                  headingRef={refs.headingRef}
                  pickRefs={refs.pickRefs}
                  onOpen={openDetails}
                  onSwap={swap}
                  onCheckOut={() => store.isReady() && setDialog({ kind: "checkout" })}
                />
                <Wall
                  session={session}
                  wallRef={refs.wallRef}
                  cellRefs={refs.cellRefs}
                  freshPullRef={refs.freshPullRef}
                  onChoose={choosePullTarget}
                  onFreshPull={() => void store.freshPull()}
                />
              </>
            )}
          </section>
        )}
      </main>
      <Flyer flight={store.flight} flyerRef={refs.flyerRef} />
      {renderDialog()}
      {process.env.NODE_ENV === "development" && (
        <JumpBar
          store={store}
          openCard={openCard}
          openStore={openStore}
          openDetails={openDetails}
          lockIn={lockIn}
        />
      )}
    </>
  );
}
