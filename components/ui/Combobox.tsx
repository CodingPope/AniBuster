"use client";

import { useId, useState, type KeyboardEvent, type RefObject } from "react";
import styles from "./Combobox.module.css";

export interface ComboboxOption {
  title: string;
  type: string;
}

interface ComboboxProps {
  id: string;
  options: readonly ComboboxOption[];
  /** Already added, so not suggested again. */
  exclude: readonly string[];
  /** Accept text that isn't in the list. */
  allowCustom?: boolean;
  placeholder: string;
  disabled?: boolean;
  describedBy?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  onAdd: (value: string) => void;
}

const MAX_SUGGESTIONS = 7;

function suggest(options: readonly ComboboxOption[], exclude: readonly string[], text: string): ComboboxOption[] {
  const query = text.trim().toLowerCase();
  if (!query) return [];
  const startsWithQuery = ({ title }: ComboboxOption) => Number(title.toLowerCase().startsWith(query));
  return options
    .filter(({ title }) => title.toLowerCase().includes(query) && !exclude.includes(title))
    .sort((a, b) => startsWithQuery(b) - startsWithQuery(a))
    .slice(0, MAX_SUGGESTIONS);
}

export function Combobox({
  id, options, exclude, allowCustom = false, placeholder, disabled, describedBy, inputRef, onAdd,
}: ComboboxProps) {
  const listId = useId();
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const suggestions = isOpen ? suggest(options, exclude, text) : [];
  const hasSuggestions = suggestions.length > 0;
  const optionId = (index: number) => `${listId}-${index}`;

  function close() {
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function add(value: string) {
    onAdd(value);
    setText("");
    close();
  }

  function valueToAdd(): string | undefined {
    if (activeIndex >= 0) return suggestions[activeIndex]?.title;
    const typed = text.trim().toLowerCase();
    const exact = options.find(({ title }) => title.toLowerCase() === typed);
    return exact?.title ?? (allowCustom ? text : suggestions[0]?.title);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && hasSuggestions) {
      event.preventDefault();
      const move = event.key === "ArrowDown" ? 1 : -1;
      const next = activeIndex < 0 && move < 0 ? suggestions.length - 1 : activeIndex + move;
      setActiveIndex((next + suggestions.length) % suggestions.length);
    } else if (event.key === "Enter" && text.trim()) {
      event.preventDefault();
      const value = valueToAdd();
      if (value) add(value);
    } else if (event.key === "Escape") {
      close();
    }
  }

  return (
    <div className={styles.combobox}>
      <input
        ref={inputRef}
        id={id}
        className={styles.input}
        role="combobox"
        autoComplete="off"
        aria-expanded={hasSuggestions}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-describedby={describedBy}
        placeholder={placeholder}
        disabled={disabled}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        onBlur={close}
      />
      <ul id={listId} className={styles.options} role="listbox" aria-label="Matches" hidden={!hasSuggestions}>
        {suggestions.map((option, index) => (
          <li
            key={`${option.type}-${option.title}`}
            id={optionId(index)}
            role="option"
            aria-selected={index === activeIndex}
            ref={index === activeIndex ? (item) => item?.scrollIntoView({ block: "nearest" }) : undefined}
            // Keeps focus in the input, so the list doesn't close before the choice lands.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => add(option.title)}
          >
            {option.title}
            <small>{option.type}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
