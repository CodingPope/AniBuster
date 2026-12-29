import { useCallback, useEffect, useSyncExternalStore } from "react";
import { getTitle, type AnimeTitle } from "@/lib/catalog";
import { postJson } from "@/lib/postJson";
import type { StreamingLookup } from "@/lib/streaming/availability";
import { StreamingReportSchema } from "@/lib/streaming/schema";

const CHECKING: StreamingLookup = { status: "checking" };
const lookups = new Map<string, StreamingLookup>();
const listeners = new Set<() => void>();

function save(titleId: string, lookup: StreamingLookup) {
  lookups.set(titleId, lookup);
  listeners.forEach((listener) => listener());
}

/** Starts a search unless there already is one. Failed searches can be tried again. */
export async function checkStreaming(titleId: string): Promise<void> {
  const known = lookups.get(titleId);
  if (known && known.status !== "failed") return;
  save(titleId, CHECKING);
  const { title, year } = getTitle(titleId);
  const reply = await postJson("/api/streaming", { title, year }, StreamingReportSchema);
  save(titleId, reply.status === "answered" ? { status: "found", report: reply.answer } : { status: "failed" });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Where a title streams in the US. Usually ready, because picks are checked as they land on the shelf. */
export function useStreaming({ id }: AnimeTitle): StreamingLookup {
  useEffect(() => void checkStreaming(id), [id]);
  const getLookup = useCallback(() => lookups.get(id) ?? CHECKING, [id]);
  return useSyncExternalStore(subscribe, getLookup, () => CHECKING);
}
