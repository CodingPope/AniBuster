import { useId, type ReactNode } from "react";
import styles from "./ChoiceGroup.module.css";

export interface Choice<T extends string> {
  value: T;
  label: string;
  detail?: string;
}

interface ChoiceProps {
  type: "radio" | "checkbox";
  name?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}

function ChoiceInput({ onChange, children, ...input }: ChoiceProps) {
  return (
    <label className={styles.choice}>
      <input {...input} onChange={(event) => onChange(event.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function Group({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      {hint && <p className={styles.hint}>{hint}</p>}
      <div className={styles.choices}>{children}</div>
    </fieldset>
  );
}

interface RadioGroupProps<T extends string> {
  legend: string;
  choices: ReadonlyArray<Choice<T>>;
  value: T;
  onChange: (value: T) => void;
}

export function RadioGroup<T extends string>({ legend, choices, value, onChange }: RadioGroupProps<T>) {
  const name = useId();
  return (
    <Group legend={legend}>
      {choices.map((choice) => (
        <ChoiceInput
          key={choice.value}
          type="radio"
          name={name}
          checked={choice.value === value}
          onChange={() => onChange(choice.value)}
        >
          {choice.label}
          {choice.detail && <small>{choice.detail}</small>}
        </ChoiceInput>
      ))}
    </Group>
  );
}

interface CheckboxGroupProps<T extends string> {
  legend: string;
  hint?: string;
  options: readonly T[];
  selected: readonly T[];
  /** Once this many are picked, the rest are disabled. */
  max?: number;
  onChange: (selected: T[]) => void;
}

export function CheckboxGroup<T extends string>({
  legend, hint, options, selected, max = options.length, onChange,
}: CheckboxGroupProps<T>) {
  return (
    <Group legend={legend} hint={hint}>
      {options.map((option) => {
        const checked = selected.includes(option);
        return (
          <ChoiceInput
            key={option}
            type="checkbox"
            checked={checked}
            disabled={!checked && selected.length >= max}
            onChange={(isChecked) =>
              onChange(options.filter((item) => (item === option ? isChecked : selected.includes(item))))
            }
          >
            {option}
          </ChoiceInput>
        );
      })}
    </Group>
  );
}
