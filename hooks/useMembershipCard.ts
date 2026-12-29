import { useCallback, useSyncExternalStore } from "react";
import { EMPTY_CARD, type MembershipCard } from "@/lib/card/card";
import { cardStorage } from "@/lib/card/cardStorage";

const getServerCard = () => EMPTY_CARD;

export function useMembershipCard() {
  const card = useSyncExternalStore(cardStorage.subscribe, cardStorage.get, getServerCard);
  const updateCard = useCallback((changes: Partial<MembershipCard>) => {
    cardStorage.set({ ...cardStorage.get(), ...changes });
  }, []);
  return { card, updateCard };
}
