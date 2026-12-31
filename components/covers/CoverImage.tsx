"use client";

import Image from "next/image";
import { useCallback, useState } from "react";
import { useListing } from "@/components/listings/ListingsProvider";
import type { AnimeTitle } from "@/lib/catalog";
import styles from "./Cover.module.css";

/**
 * Official art that fills its positioned parent and hides the drawn cover
 * beneath it. Renders nothing if there is no image or it fails to load.
 */
export function CoverImage({ title }: { title: AnimeTitle }) {
  const url = useListing(title)?.coverUrl;
  const [failedUrl, setFailedUrl] = useState<string>();
  // Next loads the image again whenever this changes, so it can't be a new function on every render.
  const handleError = useCallback(() => setFailedUrl(url), [url]);
  if (!url || url === failedUrl) return null;
  return (
    // Unoptimized so images come straight from AniList and we don't store copies.
    <Image
      key={url}
      src={url}
      alt=""
      fill
      unoptimized
      loading="eager"
      className={styles.image}
      onError={handleError}
    />
  );
}
