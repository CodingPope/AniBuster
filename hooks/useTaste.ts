import { useSyncExternalStore } from "react";
import { EMPTY_TASTE } from "@/lib/taste/taste";
import { tasteStorage } from "@/lib/taste/tasteStorage";

const getServerTaste = () => EMPTY_TASTE;

export function useTaste() {
  return useSyncExternalStore(tasteStorage.subscribe, tasteStorage.get, getServerTaste);
}
