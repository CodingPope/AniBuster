import { createLocalStore } from "@/lib/localStore";
import { parseTaste } from "./taste";

export const tasteStorage = createLocalStore("ani-buster:taste", parseTaste);
