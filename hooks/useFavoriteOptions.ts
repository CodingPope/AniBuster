import { useCallback, useRef, useState } from "react";
import { z } from "zod";
import { FAVORITES } from "@/lib/catalog";
import { simplify, type TitleOption } from "@/lib/titleSearch";

const RowsSchema = z.array(z.tuple([z.string(), z.string(), z.number().nullable()]));
const keyOf = ({ title, type }: TitleOption) => `${simplify(title)}|${type}`;

async function loadOptions(): Promise<TitleOption[]> {
  const response = await fetch("/data/favorites.json");
  if (!response.ok) throw new Error(`The favorites list returned status ${response.status}`);
  const known = new Set(FAVORITES.map(keyOf));
  const more = RowsSchema.parse(await response.json()).map(([title, type, year]) => ({ title, type, year }));
  return [...FAVORITES, ...more.filter((option) => !known.has(keyOf(option)))];
}

/** Thousands of shows and movies, loaded the first time someone uses the box. */
export function useFavoriteOptions() {
  const [options, setOptions] = useState<readonly TitleOption[]>(FAVORITES);
  const hasStarted = useRef(false);

  const load = useCallback(async () => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    try {
      setOptions(await loadOptions());
    } catch (error) {
      hasStarted.current = false; // try again next time
      console.warn("Only the short favorites list is available:", error);
    }
  }, []);

  return { options, load };
}
