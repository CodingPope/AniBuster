import type { RefObject } from "react";
import { Cover } from "@/components/covers/Cover";
import { Button } from "@/components/ui/Button";
import { getTitle } from "@/lib/catalog";
import { commitmentLabel } from "@/lib/catalog/describe";
import { PICK_ROLES } from "@/lib/matching/matching";
import { SLOTS, type Pick, type SlotIndex, type StoreSession } from "@/lib/store/session";
import styles from "./PicksShelf.module.css";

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
      <div className={styles.role}>{pick.role}</div>
      <button
        ref={buttonRef}
        type="button"
        className={styles.open}
        aria-label={`${pick.role}: ${title.title}. Open details.`}
        style={{ visibility: pick.inFlight ? "hidden" : undefined }}
        onClick={onOpen}
      >
        <Cover title={title} />
        <span className={styles.sticker}>{commitmentLabel(title)}</span>
      </button>
      <h3>{title.title}</h3>
      <Button className={styles.swap} aria-label={`Swap ${title.title}`} onClick={onSwap}>Swap</Button>
    </>
  );
}

interface PicksShelfProps {
  session: StoreSession;
  status: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  pickRefs: RefObject<Array<HTMLButtonElement | null>>;
  onOpen: (slot: SlotIndex) => void;
  onSwap: (slots: readonly SlotIndex[]) => void;
}

export function PicksShelf({ session, status, headingRef, pickRefs, onOpen, onSwap }: PicksShelfProps) {
  const isReady = session.phase === "ready";
  return (
    <div className={styles.shelf}>
      <div className={styles.inner}>
        <h2 ref={headingRef} tabIndex={-1}>{isReady ? "Your three picks" : "Finding your picks"}</h2>
        <p className={styles.status}>{status}</p>
        <div className={styles.picks}>
          {SLOTS.map((slot) => {
            const pick = session.picks[slot];
            return (
              <div key={slot} className={styles.pick}>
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
                    <div className={styles.role}>{PICK_ROLES[slot]}</div>
                    <div className={styles.stand}>{isReady && "Nothing left that fits"}</div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        {isReady && (
          <div className={styles.swapAll}>
            <Button onClick={() => onSwap(SLOTS)}>Swap all three</Button>
          </div>
        )}
      </div>
    </div>
  );
}
