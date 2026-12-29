import type { CSSProperties, RefObject } from "react";
import { BlankCase, Cover, FreshPullCase, Spine } from "@/components/covers/Cover";
import { Sign } from "@/components/ui/Sign";
import { getTitle, TITLES, type AnimeTitle } from "@/lib/catalog";
import { classNames } from "@/lib/classNames";
import { isWallLow, type StoreSession, type WallCell } from "@/lib/store/session";
import styles from "./Wall.module.css";

const FILLER_PLACES = [0, 1, 2];
const SPINE_TITLES = TITLES.filter(({ title }) => title.length <= 15);

/**
 * Sample titles for the sideways cases that fill out the shelves. Every place draws from its own short
 * list, so no title repeats, and when one goes on the wall only its spine changes.
 */
function fillerTitle({ cells, stocked }: StoreSession, cellIndex: number, place: number): AnimeTitle | undefined {
  const fillers = cells.flatMap((cell, index) => (cell.kind === "filler" ? [index] : []));
  const step = fillers.length * FILLER_PLACES.length;
  const first = fillers.indexOf(cellIndex) * FILLER_PLACES.length + place;
  return SPINE_TITLES.find(({ id }, index) => index % step === first && !stocked.includes(id));
}

/** Cases on a real shelf are never perfectly straight. */
function lean(cellIndex: number): CSSProperties {
  return { rotate: `${((cellIndex * 7) % 5) * 0.22 - 0.44}deg` };
}

/** The title on the shelf label. A pick keeps its label, so its place on the wall is still marked. */
function labelFor(cell: WallCell): string | undefined {
  if (cell.kind === "title" && (cell.face === "cover" || cell.face === "out")) return getTitle(cell.titleId).title;
}

function TitleCell({ cell, onChoose }: { cell: Extract<WallCell, { kind: "title" }>; onChoose: (titleId: string) => void }) {
  switch (cell.face) {
    case "blank":
      return <BlankCase />;
    case "out":
      return <span className={styles.gap} />;
    case "spine":
      return <Spine title={cell.titleId ? getTitle(cell.titleId) : undefined} className={cell.flip ? styles.turnSpine : undefined} />;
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
          <Cover title={title} />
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
      <Sign fixing="screwed" className={styles.sign}>
        <h2>The wall</h2>
        <p>See one you like better? Tap it to pull it down.</p>
      </Sign>
      <div className={styles.wall}>
        {session.cells.map((cell, index) => (
          <div key={index} className={styles.cell}>
            <span className={styles.panel} />
            <span className={styles.shelf} />
            <div className={styles.back}>
              <div
                className={styles.spot}
                style={lean(index)}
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
                {cell.kind === "filler" && FILLER_PLACES.map((place) => <Spine key={place} title={fillerTitle(session, index, place)} />)}
                {cell.kind === "title" && <TitleCell cell={cell} onChoose={onChoose} />}
              </div>
            </div>
            {/* The case's button already says the title. */}
            <div className={styles.rail} aria-hidden="true">
              {cell.kind === "title" && <span className={styles.label}><span>{labelFor(cell)}</span></span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
