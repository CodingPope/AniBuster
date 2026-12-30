import type { CSSProperties } from "react";
import type { AnimeTitle } from "@/lib/catalog";
import { classNames } from "@/lib/classNames";
import { paletteFor } from "@/lib/design/palette";
import { hash } from "@/lib/hash";
import { CoverArt } from "./CoverArt";
import { CoverImage } from "./CoverImage";
import styles from "./Cover.module.css";

/** Long words need smaller type to fit the width of a case. */
function titleSize(title: string): string | undefined {
  const longestWord = Math.max(...title.split(" ").map((word) => word.length));
  if (longestWord > 9) return styles.smallest;
  if (longestWord > 8 || title.length > 15) return styles.smaller;
}

/** Where the light falls, from -24% to 24% of the way across. */
function glare(titleId: string): CSSProperties & Record<"--glare", string> {
  return { "--glare": `${(hash(titleId) % 49) - 24}%` };
}

/** The front of a case. The title is printed only on drawn covers, because official art has its own. */
export function Cover({ title, className }: { title: AnimeTitle; className?: string }) {
  const { background, text } = paletteFor(title.id);
  return (
    <span className={classNames(styles.case, className)} style={glare(title.id)}>
      <span className={styles.sleeve} style={{ background, color: text }}>
        <CoverArt title={title} className={styles.art} />
        <span className={classNames(styles.title, titleSize(title.title))}>{title.title}</span>
        <CoverImage title={title} />
      </span>
    </span>
  );
}

export function BlankCase() {
  return <span className={classNames(styles.case, styles.blank)}><span className={styles.sleeve} /></span>;
}

/** A shelf divider. Pressing it restocks the wall. */
export function FreshPullCase() {
  return (
    <span className={styles.divider}>
      <span className={styles.pocket}>
        <b>Restock the&nbsp;wall</b>
        <small>New titles, same picks</small>
      </span>
    </span>
  );
}

/** A case turned sideways on the shelf. Without a title it is an empty case. */
export function Spine({ title, className }: { title?: AnimeTitle; className?: string }) {
  if (!title) return <span className={classNames(styles.spine, className)} />;
  const { background, text } = paletteFor(title.id);
  return (
    <span className={classNames(styles.spine, className)} aria-hidden="true">
      <span style={{ background, color: text }}>{title.title}</span>
    </span>
  );
}
