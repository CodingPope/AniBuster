import type { RefObject } from "react";
import { Cover } from "@/components/covers/Cover";
import { Button } from "@/components/ui/Button";
import { Placard } from "@/components/ui/Placard";
import { Sign } from "@/components/ui/Sign";
import { Sticker } from "@/components/ui/Sticker";
import { getTitle } from "@/lib/catalog";
import { lengthLabel } from "@/lib/catalog/describe";
import { PICK_ROLES } from "@/lib/matching/matching";
import { SLOTS, type Pick, type SlotIndex, type SlotSelection, type StoreSession } from "@/lib/store/session";
import { TapeLoader } from "./TapeLoader";
import styles from "./PicksShelf.module.css";

function SwapIcon() {
  return (
    <svg className={styles.swapIcon} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 11a8 8 0 0 1 14-5l2 2M20 3v5h-5M20 13a8 8 0 0 1-14 5l-2-2M4 21v-5h5" />
    </svg>
  );
}

interface PickCaseProps {
  pick: Pick;
  buttonRef: (button: HTMLButtonElement | null) => void;
  onOpen: () => void;
  onSwap: () => void;
}

function PickCase({ pick, buttonRef, onOpen, onSwap }: PickCaseProps) {
  const title = getTitle(pick.titleId);
  return (
    <>
      <Placard className={styles.role}>{pick.role}</Placard>
      <button
        ref={buttonRef}
        type="button"
        className={styles.open}
        aria-label={`${pick.role}: ${title.title}. Open details.`}
        style={{ visibility: pick.inFlight ? "hidden" : undefined }}
        onClick={onOpen}
      >
        <Cover title={title} />
        <Sticker className={styles.sticker}>{lengthLabel(title)}</Sticker>
      </button>
      <h3>{title.title}</h3>
      <Button className={styles.swap} aria-label={`Swap ${title.title}`} onClick={onSwap}><SwapIcon />Swap</Button>
    </>
  );
}

interface PicksShelfProps {
  session: StoreSession;
  status: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  pickRefs: RefObject<Array<HTMLButtonElement | null>>;
  onOpen: (slot: SlotIndex) => void;
  onSwap: (slots: SlotSelection) => void;
  onCheckOut: () => void;
}

export function PicksShelf({ session, status, headingRef, pickRefs, onOpen, onSwap, onCheckOut }: PicksShelfProps) {
  const isReady = session.phase === "ready";
  const isSearching = !isReady && session.picks.every((pick) => !pick);
  return (
    <div className={styles.shelf}>
      <Sign fixing="hung" className={styles.sign}>
        <h2 ref={headingRef} tabIndex={-1}>{isReady ? "Your three picks" : "Finding your picks"}</h2>
        <p className={styles.status}>{status}</p>
      </Sign>
      <div className={styles.picks}>
        <div className={styles.rail} />
        {isSearching && <TapeLoader />}
        {SLOTS.map((slot) => {
          const pick = session.picks[slot];
          return (
            <div key={slot} className={styles.pick} style={{ gridColumn: slot + 2 }}>
              {pick ? (
                <PickCase
                  pick={pick}
                  buttonRef={(button) => {
                    pickRefs.current[slot] = button;
                  }}
                  onOpen={() => onOpen(slot)}
                  onSwap={() => onSwap([slot])}
                />
              ) : (
                <>
                  {!isSearching && <Placard className={styles.role}>{PICK_ROLES[slot]}</Placard>}
                  <div className={styles.emptySpot}>{isReady && "Nothing left that fits"}</div>
                </>
              )}
            </div>
          );
        })}
      </div>
      {isReady && (
        <div className={styles.actions}>
          <Button onClick={() => onSwap(SLOTS)}><SwapIcon />Swap all three</Button>
          {session.picks.some(Boolean) && <Button variant="primary" onClick={onCheckOut}>Check out</Button>}
        </div>
      )}
    </div>
  );
}
