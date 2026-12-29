import type { VideoStore } from "@/hooks/useVideoStore";
import { EMPTY_CARD, MIN_FAVORITES } from "@/lib/card/card";
import { cardStorage } from "@/lib/card/cardStorage";
import { coversOnWall, turnSpineOut, type SlotIndex } from "@/lib/store/session";
import styles from "./JumpBar.module.css";

interface JumpBarProps {
  store: VideoStore;
  openCard: () => void;
  openStore: (options?: Parameters<VideoStore["start"]>[0]) => Promise<boolean>;
  openDetails: (slot: SlotIndex) => void;
  lockIn: (slot: SlotIndex) => void;
  openReceipt: () => void;
}

const COVERS_LEFT_ON_LOW_WALL = 3;
const SLOW_SEARCH_MS = 9000;

function setSampleCard() {
  cardStorage.set({
    ...EMPTY_CARD,
    favorites: ["Breaking Bad", "Severance", "Spider-Man: Into the Spider-Verse"],
    moods: ["Dark"],
    experience: "few",
  });
}

function fillCardIfNeeded() {
  if (cardStorage.get().favorites.length < MIN_FAVORITES) setSampleCard();
}

/** Jumps straight to any state while developing. AniBuster only renders it in development, so it never ships. */
export function JumpBar({ store, openCard, openStore, openDetails, lockIn, openReceipt }: JumpBarProps) {
  function open(options?: Parameters<VideoStore["start"]>[0]) {
    fillCardIfNeeded();
    return openStore(options);
  }

  /** Opens the store without animation, then runs the jump if there were enough titles for it. */
  async function whenReady(jump: () => void) {
    await open({ quick: true });
    if (store.isReady()) jump();
  }

  const jumps: Record<string, () => unknown> = {
    Form: openCard,
    "Sample card": () => {
      setSampleCard();
      openCard();
    },
    Loading: () => open(),
    "Slow loading": () => open({ searchMs: SLOW_SEARCH_MS }),
    Picks: () => open({ quick: true }),
    Details: () => whenReady(() => openDetails(0)),
    "Low wall": () =>
      whenReady(() =>
        store.overwriteSession((session) =>
          coversOnWall(session)
            .slice(COVERS_LEFT_ON_LOW_WALL)
            .reduce((next, { index, titleId }) => turnSpineOut(next, index, titleId), session),
        ),
      ),
    "Lock in": () => whenReady(() => lockIn(0)),
    Receipt: () =>
      whenReady(() => {
        lockIn(0);
        openReceipt();
      }),
    "Not enough titles": () => whenReady(() => store.overwriteSession((session) => ({ ...session, phase: "empty" }))),
  };

  return (
    <nav className={styles.bar} aria-label="Testing tool, not part of the app">
      <span>Jump to:</span>
      {Object.entries(jumps).map(([name, jump]) => (
        <button key={name} type="button" onClick={() => void jump()}>{name}</button>
      ))}
    </nav>
  );
}
