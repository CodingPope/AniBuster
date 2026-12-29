import type { z } from "zod";

/** Keeps the entries that fit the schema, so one odd entry doesn't lose the rest. */
export function validEntries<Entry>(entries: readonly unknown[], schema: z.ZodType<Entry>): Entry[] {
  return entries.flatMap((entry) => {
    const parsed = schema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}
