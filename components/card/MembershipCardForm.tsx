"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";
import { Barcode } from "@/components/ui/Barcode";
import { Button } from "@/components/ui/Button";
import { CheckboxGroup, RadioGroup, type Choice } from "@/components/ui/ChoiceGroup";
import { Combobox } from "@/components/ui/Combobox";
import {
  addEntry, MAX_FAVORITES, MAX_MOODS, MIN_FAVORITES, MOODS, type Experience, type MembershipCard,
} from "@/lib/card/card";
import { useFavoriteOptions } from "@/hooks/useFavoriteOptions";
import type { Commitment } from "@/lib/catalog/describe";
import { MoreOptions } from "./MoreOptions";
import { TokenList } from "./TokenList";
import { useStampAnimation } from "./useStampAnimation";
import styles from "./MembershipCardForm.module.css";

const EXPERIENCE_CHOICES: ReadonlyArray<Choice<Experience>> = [
  { value: "never", label: "Never" },
  { value: "few", label: "A few" },
  { value: "loads", label: "Loads" },
];
const TIME_CHOICES: ReadonlyArray<Choice<Commitment>> = [
  { value: "movie", label: "Just a movie", detail: "Around 2 hours" },
  { value: "short", label: "Short series", detail: "Up to 6 hours" },
  { value: "weeks", label: "A couple of weeks", detail: "6 to 15 hours" },
  { value: "haul", label: "Long haul", detail: "Over 15 hours" },
];

function favoritesPlaceholder(count: number): string {
  if (count >= MAX_FAVORITES) return "That's five, you're set";
  return count ? "Add another" : "Breaking Bad";
}

interface MembershipCardFormProps {
  card: MembershipCard;
  onChange: (changes: Partial<MembershipCard>) => void;
  /** Shows the button in the header that the card shrinks into. */
  onShrink: () => void;
  shrinkTargetRef: RefObject<HTMLButtonElement | null>;
  onSubmit: () => void;
  /** Set when there are picks to go back to. */
  onReturn?: () => void;
}

export function MembershipCardForm({ card, onChange, onShrink, shrinkTargetRef, onSubmit, onReturn }: MembershipCardFormProps) {
  const [error, setError] = useState("");
  const { options, load } = useFavoriteOptions();
  const favoriteRef = useRef<HTMLInputElement>(null);
  const { cardRef, stampRef, isStamped, play } = useStampAnimation(shrinkTargetRef, onShrink);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isStamped) return;
    const missing = MIN_FAVORITES - card.favorites.length;
    if (missing > 0) {
      setError(`Add ${missing} more favorite${missing === 1 ? "" : "s"} so we have something to go on.`);
      favoriteRef.current?.focus();
      return;
    }
    await play();
    onSubmit();
  }

  return (
    <section className={styles.scene}>
      <div className={styles.intro}>
        <h1>What are we watching tonight?</h1>
        <p>Tell us what you already love. We&apos;ll pull three anime off the shelf.</p>
        {onReturn && !isStamped && <Button className={styles.return} onClick={onReturn}>Back to my picks</Button>}
      </div>
      <div ref={cardRef} className={styles.card} data-stamped={isStamped || undefined}>
        <div className={styles.sheet}>
          <div className={styles.head}>
            <h2>Membership card</h2>
            <div className={styles.code}>
              <Barcode value="membership-card" />
              <span>Takes under a minute</span>
            </div>
          </div>
          <form className={styles.form} noValidate onSubmit={handleSubmit}>
            <div>
              <label className={styles.label} htmlFor="favorite">Your favorites</label>
              <p className={styles.hint} id="favorite-hint">
                Add 3 to 5 shows, movies or anime. Not in the list? Type it and press Enter. Typos are fine.
              </p>
              <Combobox
                id="favorite"
                inputRef={favoriteRef}
                options={options}
                onFocus={load}
                exclude={card.favorites}
                allowCustom
                placeholder={favoritesPlaceholder(card.favorites.length)}
                disabled={card.favorites.length >= MAX_FAVORITES}
                describedBy="favorite-hint form-error"
                onAdd={(title) => {
                  onChange({ favorites: addEntry(card.favorites, title, MAX_FAVORITES) });
                  setError("");
                }}
              />
              <TokenList
                items={card.favorites}
                onRemove={(title) => {
                  onChange({ favorites: card.favorites.filter((item) => item !== title) });
                  favoriteRef.current?.focus();
                }}
              />
            </div>
            <RadioGroup
              legend="How much anime have you seen?"
              choices={EXPERIENCE_CHOICES}
              value={card.experience}
              onChange={(experience) => onChange({ experience })}
            />
            <RadioGroup
              legend="How much time do you have?"
              choices={TIME_CHOICES}
              value={card.time}
              onChange={(time) => onChange({ time })}
            />
            <CheckboxGroup
              legend="In the mood for"
              hint="Optional. Pick up to two."
              options={MOODS}
              selected={MOODS.filter((mood) => card.moods.includes(mood))}
              max={MAX_MOODS}
              onChange={(moods) => onChange({ moods })}
            />
            <MoreOptions card={card} onChange={onChange} />
            <p className={styles.error} id="form-error" role="alert">{error}</p>
            <Button type="submit" variant="primary" className={styles.submit}>
              Find my three
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7" /></svg>
            </Button>
          </form>
        </div>
        {isStamped && <div ref={stampRef} className={styles.stamp}>MEMBER</div>}
      </div>
    </section>
  );
}
