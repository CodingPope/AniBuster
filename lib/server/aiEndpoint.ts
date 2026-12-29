import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";

interface AiEndpoint<Input, Output> {
  name: string;
  input: z.ZodType<Input>;
  output: z.ZodType<Output>;
  /** Per visitor. */
  requestsPerMinute?: number;
  cacheSeconds?: number;
  /** Set canCache to false for answers that would be better on another try. */
  answer: (input: Input, redis: Redis) => Promise<{ result: Output; canCache: boolean }>;
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

function jsonError(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

function clientIp(request: NextRequest): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || undefined;
}

/** Wraps a model call with validation, a rate limit per visitor and caching. */
export function aiEndpoint<Input, Output>({
  name,
  input,
  output,
  requestsPerMinute = 10,
  cacheSeconds = 60 * 60,
  answer,
}: AiEndpoint<Input, Output>) {
  return async function POST(request: NextRequest): Promise<NextResponse> {
    const parsed = input.safeParse(await request.json().catch(() => undefined));
    if (!parsed.success) return jsonError("Invalid request.", 400);

    const ip = clientIp(request);
    if (!ip) return jsonError("A client IP is required for rate limiting.", 400);

    const { OPENAI_API_KEY, UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env;
    if (!OPENAI_API_KEY || !url || !token) return jsonError("Recommendations are not configured.", 503);

    const redis = new Redis({ url, token });
    const cacheKey = `ani-buster:${name}:v4:${sha256(JSON.stringify(parsed.data))}`;
    let cached: unknown;
    try {
      const limiter = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(requestsPerMinute, "1 m"),
        prefix: `ani-buster:limit:${name}`,
      });
      const { success, reset } = await limiter.limit(sha256(ip));
      if (!success) {
        const seconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
        return jsonError("Too many requests. Try again shortly.", 429, { "Retry-After": String(seconds) });
      }
      cached = await redis.get(cacheKey);
    } catch (error) {
      // Without the limit, anyone could run up the bill, so stop here.
      console.error(`${name}: rate limit or cache failed:`, error);
      return jsonError("Recommendations are temporarily unavailable.", 503);
    }

    const saved = output.safeParse(cached);
    if (saved.success) return NextResponse.json(saved.data);

    try {
      const { result, canCache } = await answer(parsed.data, redis);
      if (canCache) {
        await redis.set(cacheKey, result, { ex: cacheSeconds }).catch((error: unknown) => {
          console.error(`${name}: answer could not be cached:`, error);
        });
      }
      return NextResponse.json(result);
    } catch (error) {
      console.error(`${name}: no usable answer:`, error);
      return jsonError("Recommendations are temporarily unavailable.", 502);
    }
  };
}
