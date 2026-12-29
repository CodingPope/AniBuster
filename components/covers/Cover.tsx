import type { AnimeTitle } from "@/lib/catalog";
import { classNames } from "@/lib/classNames";
import { paletteFor, spineColor } from "@/lib/design/palette";
import { CoverArt } from "./CoverArt";
import { CoverImage } from "./CoverImage";
import styles from "./Cover.module.css";

/** Long words need smaller type to fit the width of a case. */
function titleSize(title: string): string | undefined {
  const longestWord = Math.max(...title.split(" ").map((word) => word.length));
  if (longestWord > 9) return styles.smallest;
  if (longestWord > 8 || title.length > 15) return styles.smaller;
}

interface CoverProps {
  title: AnimeTitle;
  /** Prints the name along the bottom, over the art, instead of only on drawn covers. */
  hasLabel?: boolean;
  className?: string;
}

export function Cover({ title, hasLabel = false, className }: CoverProps) {
  const { background, text } = paletteFor(title.id);
  return (
    <span className={classNames(styles.case, styles.plastic, className)} style={{ background, color: text }}>
      <CoverArt title={title} className={styles.art} />
      {!hasLabel && <span className={classNames(styles.title, titleSize(title.title))}>{title.title}</span>}
      <CoverImage title={title} />
      {hasLabel && <span className={styles.label}><span>{title.title}</span></span>}
    </span>
  );
}

export function BlankCase() {
  return <span className={classNames(styles.case, styles.blank)} />;
}

export function FreshPullCase() {
  return (
    <span className={classNames(styles.case, styles.plastic, styles.freshPull)}>
      <b>Fresh pull</b>
      <small>
        New wall,
        <br />
        same picks
      </small>
    </span>
  );
}

/** A case turned sideways on the shelf. The seed picks its color. */
export function Spine({ seed, className }: { seed: number; className?: string }) {
  return <span className={classNames(styles.spine, className)} style={{ background: spineColor(seed) }} />;
}
