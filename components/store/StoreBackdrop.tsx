import styles from "./StoreBackdrop.module.css";

/** The store behind everything. It stays put while the page scrolls. */
export function StoreBackdrop({ isDimmed }: { isDimmed: boolean }) {
  return <div className={styles.backdrop} data-dimmed={isDimmed || undefined} aria-hidden="true" />;
}
