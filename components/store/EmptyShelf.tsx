import { Button } from "@/components/ui/Button";
import { Sign } from "@/components/ui/Sign";
import styles from "./EmptyShelf.module.css";

export function EmptyShelf({ onChangeCard }: { onChangeCard: () => void }) {
  return (
    <div className={styles.scene}>
      <Sign fixing="hung" className={styles.empty}>
        <h2>The shelf came up short</h2>
        <p>
          Fewer than three titles fit everything on your card. Try a different amount of time, or remove something from
          More options.
        </p>
        <Button variant="primary" autoFocus onClick={onChangeCard}>Change my card</Button>
      </Sign>
    </div>
  );
}
