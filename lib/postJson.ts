import type { z } from "zod";

const TIMEOUT_MS = 30_000;

/** Posts to one of our endpoints. Returns undefined when there is no usable answer, so callers can fall back. */
export async function postJson<Answer>(path: string, body: unknown, answer: z.ZodType<Answer>): Promise<Answer | undefined> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`${path} returned status ${response.status}`);
    return answer.parse(await response.json());
  } catch (error) {
    console.warn(`No usable answer from ${path}:`, error);
  }
}
