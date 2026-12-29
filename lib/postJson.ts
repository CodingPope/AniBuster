import type { z } from "zod";
import { DailyLimitSchema } from "./dailyLimit";

const TIMEOUT_MS = 30_000;

export type Reply<Answer> =
  | { status: "answered"; answer: Answer }
  | { status: "limited"; resetsAt: number }
  | { status: "failed" };

/** Posts to one of our endpoints. Never throws, so callers can fall back. */
export async function postJson<Answer>(path: string, body: unknown, answer: z.ZodType<Answer>): Promise<Reply<Answer>> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 429) {
      const limit = DailyLimitSchema.safeParse(await response.json());
      if (limit.success) return { status: "limited", resetsAt: limit.data.dailyLimitResetsAt };
    }
    if (!response.ok) throw new Error(`${path} returned status ${response.status}`);
    return { status: "answered", answer: answer.parse(await response.json()) };
  } catch (error) {
    console.warn(`No usable answer from ${path}:`, error);
    return { status: "failed" };
  }
}
