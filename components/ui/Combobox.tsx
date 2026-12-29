"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { nameKey } from "@/lib/names";
import { searchTitles, type TitleOption } from "@/lib/titleSearch";
import styles from "./Combobox.module.css";

interface ComboboxProps {
  id: string;
  options: readonly TitleOption[];
  /** Already added, so not suggested again. */
  exclude: readonly string[];
  /** Accept text that isn't in the list. */
  allowCustom?: boolean;
  placeholder: string;
  disabled?: boolean;
  describedBy?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** For lists that only load once they're needed. */
  onFocus?: () => void;
  onAdd: (value: string) => void;
}

const MAX_SUGGESTIONS = 7;

export function Combobox({
  id, options, exclude, allowCustom = false, placeholder, disabled, describedBy, inputRef, onFocus, onAdd,
}: ComboboxProps) {
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const available = isOpen ? options.filter(({ title }) => !exclude.includes(title)) : [];
  const suggestions = searchTitles(available, text, MAX_SUGGESTIONS);
  const hasSuggestions = suggestions.length > 0;
  const optionId = (index: number) => `${listId}-${index}`;

  function close() {
    setIsOpen(false);
    setActiveIndex(-1);
  }

  // Closing the keyboard on a phone takes focus from the input, but the list has to stay for the tap
  // that follows. So it closes on a tap elsewhere. Pointerup, because scrolling doesn't send one.
  useEffect(() => {
    if (!isOpen) return;
    function handlePointerUp({ target }: PointerEvent) {
      if (target instanceof Node && !boxRef.current?.contains(target)) close();
    }
    document.addEventListener("pointerup", handlePointerUp);
    return () => document.removeEventListener("pointerup", handlePointerUp);
  }, [isOpen]);

  function add(value: string) {
    onAdd(value);
    setText("");
    close();
  }

  function valueToAdd(): string | undefined {
    if (activeIndex >= 0) return suggestions[activeIndex]?.title;
    const typed = nameKey(text);
    const exact = options.find(({ title }) => nameKey(title) === typed);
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
    <div ref={boxRef} className={styles.combobox}>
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
        onFocus={onFocus}
        onBlur={({ relatedTarget }) => {
          if (relatedTarget) close(); // moved to another control
        }}
      />
      <ul
        id={listId}
        className={styles.options}
        role="listbox"
        aria-label="Matches"
        hidden={!hasSuggestions}
        onMouseDown={(event) => event.preventDefault()} // keeps focus in the input
      >
        {suggestions.map((option, index) => (
          <li
            key={`${option.type}-${option.title}-${option.year}`}
            id={optionId(index)}
            role="option"
            aria-selected={index === activeIndex}
            ref={index === activeIndex ? (item) => item?.scrollIntoView({ block: "nearest" }) : undefined}
            onClick={() => add(option.title)}
          >
            {option.title}{" "}
            <small>{option.year ? `${option.type}, ${option.year}` : option.type}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
