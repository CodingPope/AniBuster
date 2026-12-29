import { useRef } from "react";
import { Combobox } from "@/components/ui/Combobox";
import { CheckboxGroup, RadioGroup, type Choice } from "@/components/ui/ChoiceGroup";
import {
  addEntry, AVOIDABLE_WARNINGS, COUNTRIES, MAX_SEEN, type AudioPreference, type MembershipCard,
} from "@/lib/card/card";
import { ANIME_FAVORITES } from "@/lib/catalog";
import { TokenList } from "./TokenList";
import styles from "./MembershipCardForm.module.css";

const AUDIO_CHOICES: ReadonlyArray<Choice<AudioPreference>> = [
  { value: "any", label: "Either is fine" },
  { value: "dub", label: "Needs a dub" },
];
const COMPLETE_ONLY = "Complete stories only";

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
        <div>
          <label className={styles.label} htmlFor="country">Country</label>
          <select
            id="country"
            className={styles.select}
            value={card.country}
            onChange={(event) => onChange({ country: event.target.value })}
          >
            {COUNTRIES.map((country) => <option key={country}>{country}</option>)}
          </select>
        </div>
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
