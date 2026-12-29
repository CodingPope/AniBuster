import type { RefObject } from "react";
import { Cover } from "@/components/covers/Cover";
import type { Flight } from "@/hooks/useFlight";
import { getTitle } from "@/lib/catalog";
import styles from "./Flyer.module.css";

/** The case you see in the air between the wall and the shelf. */
export function Flyer({ flight, flyerRef }: { flight: Flight | null; flyerRef: RefObject<HTMLDivElement | null> }) {
  if (!flight) return null;
  const { left, top, width } = flight.target;
  return (
    <div ref={flyerRef} className={styles.flyer} style={{ left, top, width }} aria-hidden="true">
      <Cover title={getTitle(flight.titleId)} />
    </div>
  );
}
