import styles from "./TokenList.module.css";

interface TokenListProps {
  items: readonly string[];
  onRemove: (item: string) => void;
}

export function TokenList({ items, onRemove }: TokenListProps) {
  if (!items.length) return null;
  return (
    <div className={styles.tokens}>
      {items.map((item) => (
        <button key={item} type="button" className={styles.token} aria-label={`Remove ${item}`} onClick={() => onRemove(item)}>
          {item}
          <b aria-hidden="true">✕</b>
        </button>
      ))}
    </div>
  );
}
