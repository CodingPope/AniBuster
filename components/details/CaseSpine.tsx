import type { RefObject } from "react";
import { VerticalWordmark } from "@/components/brand/Wordmark";
import { CoverArt } from "@/components/covers/CoverArt";
import { CoverImage } from "@/components/covers/CoverImage";
import type { AnimeTitle } from "@/lib/catalog";
import { paletteFor } from "@/lib/design/palette";
import styles from "./CaseSpine.module.css";

interface CaseSpineProps {
  title: AnimeTitle;
  titleRef: RefObject<HTMLDivElement | null>;
}

export function CaseSpine({ title, titleRef }: CaseSpineProps) {
  const { background, text } = paletteFor(title.id);
  return (
    <div className={styles.print} style={{ background, color: text }}>
      <div className={styles.brand}><VerticalWordmark /></div>
      <div ref={titleRef} className={styles.title}><span>{title.title}</span></div>
      <div className={styles.art}>
        <CoverArt title={title} crop="square" />
        <CoverImage title={title} />
      </div>
    </div>
  );
}
