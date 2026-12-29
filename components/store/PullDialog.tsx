import { Button, CloseButton } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { getTitle } from "@/lib/catalog";
import { formatEpisodes, formatLength, STORY_STATUS } from "@/lib/catalog/describe";
import { SLOTS, type PickSlots, type SlotIndex } from "@/lib/store/session";
import styles from "./PullDialog.module.css";

interface PullDialogProps {
  titleId: string;
  picks: PickSlots;
  onReplace: (slot: SlotIndex) => void;
  onClose: () => void;
}

/** Asks which pick a title from the wall should replace. */
export function PullDialog({ titleId, picks, onReplace, onClose }: PullDialogProps) {
  const title = getTitle(titleId);
  return (
    <Modal className={styles.dialog} labelledBy="pull-title" onClose={onClose}>
      <div className={styles.panel}>
        <CloseButton onClick={onClose} />
        <h2 id="pull-title">{title.title}</h2>
        <p>
          <strong>
            {formatEpisodes(title)}. {formatLength(title)}. {STORY_STATUS[title.status].label}.
          </strong>
        </p>
        <p>{title.blurb}</p>
        <p>
          <strong>Which pick should it replace?</strong>
        </p>
        {SLOTS.map((slot) => {
          const pick = picks[slot];
          return (
            <Button key={slot} className={styles.option} onClick={() => onReplace(slot)}>
              {pick ? getTitle(pick.titleId).title : "The empty spot"}
            </Button>
          );
        })}
      </div>
    </Modal>
  );
}
