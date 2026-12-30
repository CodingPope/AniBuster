import { createLocalStore } from "@/lib/localStore";
import { parseCard } from "./card";

export const cardStorage = createLocalStore("ani-buster:card", parseCard);
