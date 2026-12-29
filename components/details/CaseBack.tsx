import { useState, type CSSProperties, type RefObject } from "react";
import { CoverArt } from "@/components/covers/CoverArt";
import { CoverImage } from "@/components/covers/CoverImage";
import { Barcode } from "@/components/ui/Barcode";
import { prefersReducedMotion } from "@/hooks/media";
import type { AnimeTitle, Theme } from "@/lib/catalog";
import { formatAudio, formatEpisodes, formatLength, STORY_STATUS, whereToStart } from "@/lib/catalog/describe";
import { classNames } from "@/lib/classNames";
import { paletteFor } from "@/lib/design/palette";
import type { StaffNote } from "@/lib/matching/matching";
import type { StreamingLookup } from "@/lib/streaming/availability";
import { WhereToWatch } from "./WhereToWatch";
import styles from "./CaseBack.module.css";

export const DETAILS_TITLE_ID = "details-title";
const END_TOLERANCE = 6;

export interface CaseBackRefs {
  sleeveRef: RefObject<HTMLDivElement | null>;
  printRef: RefObject<HTMLDivElement | null>;
  mainRef: RefObject<HTMLDivElement | null>;
}

interface CaseBackProps extends CaseBackRefs {
  title: AnimeTitle;
  role: string;
  note: StaffNote;
  moods: readonly Theme[];
  streaming: StreamingLookup;
}

function needsSmallerType(title: string): boolean {
  return title.length > 18 || /\S{11}/.test(title);
}

function Themes({ themes, moods }: { themes: readonly Theme[]; moods: readonly Theme[] }) {
  const matching = themes.filter((theme) => moods.includes(theme));
  const others = themes.filter((theme) => !moods.includes(theme));
  return (
    <p className={styles.themes}>
      {[...matching, ...others].map((theme, index) => (
        <span key={theme}>
          {index > 0 && ", "}
          {moods.includes(theme) ? <mark>{theme}</mark> : theme}
        </span>
      ))}
    </p>
  );
}

function MainInfo({ title, role, note, moods, streaming }: Omit<CaseBackProps, keyof CaseBackRefs>) {
  const { background, secondary, text } = paletteFor(title.id);
  const artColors: CSSProperties & Record<`--${string}`, string> = { "--art-background": background, "--art-shade": secondary };
  return (
    <>
      <div className={styles.band} style={{ background, color: text }}>
        <div className={styles.bandText}>
          <p className={styles.role}>{role}</p>
          <h2 id={DETAILS_TITLE_ID} className={classNames(needsSmallerType(title.title) && styles.longTitle)}>
            {title.title}
          </h2>
        </div>
        <div className={styles.bandArt} style={artColors}>
          <CoverArt title={title} crop="square" />
          <CoverImage title={title} />
        </div>
      </div>
      <div className={styles.copy}>
        <div className={styles.note}>
          <h3>{note.heading}</h3>
          <p>{note.body}</p>
        </div>
        <p>{title.blurb}</p>
        <Themes themes={title.themes} moods={moods} />
        <dl className={styles.spec}>
          <div>
            <dt>Length</dt>
            <dd>{formatEpisodes(title)}<span>{formatLength(title)}</span></dd>
          </div>
          <div>
            <dt>Story</dt>
            <dd>{STORY_STATUS[title.status].label}</dd>
          </div>
          <div className={styles.watch}>
            <WhereToWatch title={title} lookup={streaming} />
            <Barcode value={title.id} className={styles.barcode} />
          </div>
        </dl>
      </div>
    </>
  );
}

function ExtraDetails({ title }: { title: AnimeTitle }) {
  const status = STORY_STATUS[title.status];
  return (
    <section className={styles.extra} aria-labelledby="extra-title">
      <h3 id="extra-title">Before you press play</h3>
      <dl>
        <div>
          <dt>Where to start</dt>
          <dd>{whereToStart(title)}</dd>
        </div>
        <div>
          <dt>Content warnings</dt>
          <dd>{title.warnings.join(", ") || "No warnings listed"}</dd>
        </div>
        <div>
          <dt>Audio</dt>
          <dd>{formatAudio(title)}</dd>
        </div>
        <div>
          <dt>Released</dt>
          <dd>{title.year}</dd>
        </div>
        <div className={styles.fullRow}>
          <dt>Is the story finished?</dt>
          <dd>{status.label}<small>{status.detail}</small></dd>
        </div>
      </dl>
    </section>
  );
}

/** The printed back of the case. The case stays put and only the print scrolls. */
export function CaseBack({ title, role, note, moods, streaming, sleeveRef, printRef, mainRef }: CaseBackProps) {
  const [isAtEnd, setIsAtEnd] = useState(false);
  return (
    <div ref={sleeveRef} className={styles.sleeve}>
      <div
        ref={printRef}
        className={styles.print}
        tabIndex={0}
        role="region"
        aria-label="Back of the case"
        onScroll={({ currentTarget: { scrollTop, clientHeight, scrollHeight } }) =>
          setIsAtEnd(scrollTop + clientHeight >= scrollHeight - END_TOLERANCE)
        }
      >
        <div ref={mainRef} className={styles.main}>
          <MainInfo title={title} role={role} note={note} moods={moods} streaming={streaming} />
        </div>
        <ExtraDetails title={title} />
      </div>
      {/* A shortcut for pointers. Keyboards and screen readers scroll the region itself. */}
      <button
        type="button"
        className={styles.moreCue}
        data-hidden={isAtEnd || undefined}
        tabIndex={-1}
        aria-hidden="true"
        onClick={() =>
          printRef.current?.scrollTo({
            top: printRef.current.scrollHeight,
            behavior: prefersReducedMotion() ? "auto" : "smooth",
          })
        }
      >
        More details
        <i />
      </button>
    </div>
  );
}
