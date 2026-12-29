import type { ReactNode } from "react";
import { classNames } from "@/lib/classNames";
import styles from "./Placard.module.css";

/** A category card in a clear holder, for the top of a shelf. */
export function Placard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={classNames(styles.placard, className)}><span className={styles.card}>{children}</span></div>;
}
