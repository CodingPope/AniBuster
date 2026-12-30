import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import type { Redis } from "@upstash/redis";
import { after } from "next/server";
import { z } from "zod";
import { costOf, type Usage } from "./prices";

/**
 * Records what each AI request did: which models it called, what they cost, how long they took and what went wrong.
 * Nothing a visitor typed is kept, and neither is their IP address.
 */

/**
 * "answered" and "cached" gave the browser an answer. After any other outcome the store falls back to theme matching.
 * "limited" is a visitor over their limit, and "rejected" a request that asked for something we don't have.
 */
export type Outcome = "answered" | "cached" | "limited" | "rejected" | "failed";

/** Parts of an answer that can fail while the rest still works. */
export type Fallback =
  | "favorites_as_typed" | "no_story_search" | "no_title_vectors" | "anilist_search" | "anilist_details" | "anilist_budget" | "search_not_saved";

export interface ModelCall extends Usage {
  name: string;
  model: string;
  /** Changes whenever the instructions do, so results can be compared before and after an edit. */
  prompt?: string;
  ms: number;
  /** Null when we don't know the model's price. */
  costUsd: number | null;
  error?: string;
}

export interface RequestEvent {
  id: string;
  at: string;
  endpoint: string;
  outcome: Outcome;
  ms: number;
  calls: ModelCall[];
  fallbacks: Fallback[];
}

const DAYS_KEPT = 30;
const MAX_EVENTS_PER_DAY = 10_000;

export const eventsKey = (day: string) => `ani-buster:events:${day}`;

type Notes = Pick<RequestEvent, "calls" | "fallbacks">;

/** Lets code deep inside a request add to that request's notes, even while other requests run on the same server. */
const currentNotes = new AsyncLocalStorage<Notes>();

export function recordFallback(fallback: Fallback): void {
  const notes = currentNotes.getStore();
  if (notes && !notes.fallbacks.includes(fallback)) notes.fallbacks.push(fallback);
}

export class ModelStatusError extends Error {
  constructor(readonly status: number) {
    super(`The model returned status ${status}`);
  }
}

function kindOf(error: unknown): string {
  if (error instanceof ModelStatusError) return `status_${error.status}`;
  if (error instanceof z.ZodError || error instanceof SyntaxError) return "bad_answer";
  if (error instanceof Error && error.name === "TimeoutError") return "timeout";
  return "other";
}

/**
 * Times one model call. Pass its usage to `report` as soon as it arrives, because an answer
 * that turns out to be unusable still has to be paid for.
 */
export async function trackCall<Result>(
  { name, model, instructions }: { name: string; model: string; instructions?: string },
  call: (report: (usage: Usage) => void) => Promise<Result>,
): Promise<Result> {
  const startedAt = performance.now();
  let usage: Usage = { inputTokens: 0, cachedTokens: 0, outputTokens: 0, webSearches: 0 };
  let error: string | undefined;
  try {
    return await call((reported) => { usage = reported; });
  } catch (thrown) {
    error = kindOf(thrown);
    throw thrown;
  } finally {
    currentNotes.getStore()?.calls.push({
      name, model, ...usage,
      ...(instructions && { prompt: createHash("sha256").update(instructions).digest("hex").slice(0, 8) }),
      ms: Math.round(performance.now() - startedAt),
      costUsd: costOf(model, usage),
      ...(error && { error }),
    });
  }
}

async function save(redis: Redis, event: RequestEvent) {
  const key = eventsKey(event.at.slice(0, 10));
  try {
    await redis.pipeline()
      .lpush(key, event)
      .ltrim(key, 0, MAX_EVENTS_PER_DAY - 1)
      .expire(key, DAYS_KEPT * 24 * 60 * 60)
      .exec();
  } catch (error) {
    console.warn("The request could not be recorded:", error);
  }
}

export function startTrace(endpoint: string, redis: Redis) {
  const id = randomUUID();
  const at = new Date().toISOString();
  const startedAt = performance.now();
  const notes: Notes = { calls: [], fallbacks: [] };
  return {
    id,
    /** Everything `work` calls can add to this request's notes. */
    run: <Result>(work: () => Promise<Result>) => currentNotes.run(notes, work),
    finish(outcome: Outcome) {
      const event: RequestEvent = { id, at, endpoint, outcome, ms: Math.round(performance.now() - startedAt), ...notes };
      console.info(JSON.stringify(event));
      after(() => save(redis, event)); // once the answer is sent, so nobody waits for it
    },
  };
}
