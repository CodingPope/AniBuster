import type { RefObject } from "react";
import { BlankCase, Cover, FreshPullCase, Spine } from "@/components/covers/Cover";
import { getTitle } from "@/lib/catalog";
import { classNames } from "@/lib/classNames";
import { hash } from "@/lib/hash";
import { isWallLow, type StoreSession, type WallCell } from "@/lib/store/session";
import styles from "./Wall.module.css";

const FILLER_SPINES = [1, 2, 3, 4];

function TitleCell({ cell, onChoose }: { cell: Extract<WallCell, { kind: "title" }>; onChoose: (titleId: string) => void }) {
  switch (cell.face) {
    case "blank":
      return <BlankCase />;
    case "out":
      return <span className={styles.gap} />;
    case "spine":
      return <Spine seed={hash(cell.titleId ?? "x")} className={cell.flip ? styles.turnSpine : undefined} />;
    case "cover": {
      const title = getTitle(cell.titleId);
      return (
        <button
          key={cell.titleId} // a new title replays the flip
          type="button"
          className={cell.flip ? styles.turnCover : undefined}
          aria-label={`${title.title}. Pull off the wall.`}
          onClick={() => onChoose(cell.titleId)}
        >
          <Cover title={title} hasLabel />
        </button>
      );
    }
    default: {
      const _exhaustive: never = cell;
      return _exhaustive;
    }
  }
}

interface WallProps {
  session: StoreSession;
  wallRef: RefObject<HTMLDivElement | null>;
  cellRefs: RefObject<Array<HTMLElement | null>>;
  freshPullRef: RefObject<HTMLButtonElement | null>;
  onChoose: (titleId: string) => void;
  onFreshPull: () => void;
}

export function Wall({ session, wallRef, cellRefs, freshPullRef, onChoose, onFreshPull }: WallProps) {
  return (
    <div ref={wallRef} className={styles.wrap}>
      <h2>The wall</h2>
      <p>See one you like better? Tap it to pull it down.</p>
      <div className={styles.wall}>
        {session.cells.map((cell, index) => (
          <div key={index} className={styles.cell}>
            <div
              className={styles.spot}
              ref={(spot) => {
                cellRefs.current[index] = spot;
              }}
            >
              {cell.kind === "fresh" && (
                <button
                  ref={freshPullRef}
                  type="button"
                  className={classNames(isWallLow(session) && styles.wiggle)}
                  aria-label="Fresh pull. Restock the wall with new titles and keep your three picks."
                  onClick={onFreshPull}
                >
                  <FreshPullCase />
                </button>
              )}
              {cell.kind === "filler" && FILLER_SPINES.map((n) => <Spine key={n} seed={index * 3 + n} />)}
              {cell.kind === "title" && <TitleCell cell={cell} onChoose={onChoose} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
