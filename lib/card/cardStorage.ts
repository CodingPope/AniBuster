import { EMPTY_CARD, parseCard, type MembershipCard } from "./card";

const STORAGE_KEY = "ani-buster:card";
const listeners = new Set<() => void>();
let current: MembershipCard | null = null;

function read(): MembershipCard {
  try {
    return parseCard(localStorage.getItem(STORAGE_KEY));
  } catch {
    return EMPTY_CARD; // storage is blocked, for example in private browsing
  }
}

/** The saved card as an external store, so React can read it without an effect. */
export const cardStorage = {
  get(): MembershipCard {
    return (current ??= read());
  },
  set(card: MembershipCard): void {
    current = card;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(card));
    } catch {
      // The card still works for this visit, it just won't be remembered.
    }
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
