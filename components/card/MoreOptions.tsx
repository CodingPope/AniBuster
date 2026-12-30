import { useRef } from "react";
import { Combobox } from "@/components/ui/Combobox";
import { CheckboxGroup, RadioGroup, type Choice } from "@/components/ui/ChoiceGroup";
import {
  addEntry, AVOIDABLE_WARNINGS, MAX_SEEN, type AudioPreference, type MembershipCard,
} from "@/lib/card/card";
import { useTaste } from "@/hooks/useTaste";
import { ANIME_FAVORITES } from "@/lib/catalog";
import { forget, type Verdict } from "@/lib/taste/taste";
import { tasteStorage } from "@/lib/taste/tasteStorage";
import { TokenList } from "./TokenList";
import styles from "./MembershipCardForm.module.css";

const AUDIO_CHOICES: ReadonlyArray<Choice<AudioPreference>> = [
  { value: "any", label: "Either is fine" },
  { value: "dub", label: "Needs a dub" },
];
const COMPLETE_ONLY = "Complete stories only";

/** What the store learned from earlier choices, so nothing is remembered that can't be undone. */
function LearnedTaste({ label, hint, verdicts }: { label: string; hint: string; verdicts: readonly Verdict[] }) {
  const taste = useTaste();
  const entries = taste.filter(({ verdict }) => verdicts.includes(verdict));
  if (!entries.length) return null;
  return (
    <div role="group" aria-label={label}>
      <p className={styles.label}>{label}</p>
      <p className={styles.hint}>{hint}</p>
      <TokenList
        items={entries.map(({ title }) => title)}
        onRemove={(title) => {
          const entry = entries.find((other) => other.title === title);
          if (entry) tasteStorage.set(forget(tasteStorage.get(), entry.anilistId));
        }}
      />
    </div>
  );
}

interface MoreOptionsProps {
  card: MembershipCard;
  onChange: (changes: Partial<MembershipCard>) => void;
}

export function MoreOptions({ card, onChange }: MoreOptionsProps) {
  const seenRef = useRef<HTMLInputElement>(null);
  return (
    <details className={styles.more}>
      <summary>More options</summary>
      <div className={styles.moreFields}>
        <div>
          <label className={styles.label} htmlFor="seen">Already seen</label>
          <Combobox
            id="seen"
            inputRef={seenRef}
            options={ANIME_FAVORITES}
            exclude={card.seen}
            placeholder="Anime to leave off the wall"
            onAdd={(title) => onChange({ seen: addEntry(card.seen, title, MAX_SEEN) })}
          />
          <TokenList
            items={card.seen}
            onRemove={(title) => {
              onChange({ seen: card.seen.filter((item) => item !== title) });
              seenRef.current?.focus();
            }}
          />
        </div>
        <LearnedTaste label="You chose" hint="We look for more like these. Remove one to forget it." verdicts={["watching", "pulled"]} />
        <LearnedTaste label="You passed on" hint="We steer away from these. Remove one to forget it." verdicts={["nope", "dark"]} />
        <RadioGroup legend="Sub or dub" choices={AUDIO_CHOICES} value={card.audio} onChange={(audio) => onChange({ audio })} />
        <CheckboxGroup
          legend="Story"
          options={[COMPLETE_ONLY]}
          selected={card.completeOnly ? [COMPLETE_ONLY] : []}
          onChange={(selected) => onChange({ completeOnly: selected.length > 0 })}
        />
        <CheckboxGroup
          legend="Leave out"
          options={AVOIDABLE_WARNINGS}
          selected={AVOIDABLE_WARNINGS.filter((warning) => card.avoid.includes(warning))}
          onChange={(avoid) => onChange({ avoid })}
        />
      </div>
    </details>
  );
}
