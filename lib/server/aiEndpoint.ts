import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import type { DailyLimit } from "@/lib/dailyLimit";
import { startTrace } from "./telemetry";

interface AiEndpoint<Input, Output> {
  name: string;
  input: z.ZodType<Input>;
  output: z.ZodType<Output>;
  /** Per visitor. */
  requestsPerMinute?: number;
  /** Per visitor. Answers from the cache are free, so they don't count. */
  answersPerDay: number;
  cacheSeconds?: number;
  /** Set canCache to false for answers that would be better on another try. */
  answer: (input: Input, redis: Redis) => Promise<{ result: Output; canCache: boolean }>;
}

/** Throw this from `answer` when the request is at fault, not us. */
export class RejectedRequest extends Error {}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

function jsonError(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

function clientIp(request: NextRequest): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || undefined;
}

/** Counts one use. Upstash lets everything through when Redis is slow, so that counts as a failure here. */
async function countUse(limiter: Ratelimit, visitor: string) {
  const { success, reset, reason } = await limiter.limit(visitor);
  if (reason === "timeout") throw new Error("The rate limit check timed out");
  return { isAllowed: success, reset, headers: { "Retry-After": String(Math.max(1, Math.ceil((reset - Date.now()) / 1000))) } };
}

/** Wraps a model call with validation, limits per visitor and caching. */
export function aiEndpoint<Input, Output>({
  name,
  input,
  output,
  requestsPerMinute = 10,
  answersPerDay,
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
    const trace = startTrace(name, redis);
    const cacheKey = `ani-buster:${name}:v8:${sha256(JSON.stringify(parsed.data))}`;
    const visitor = sha256(ip);
    try {
      const perMinute = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(requestsPerMinute, "1 m"),
        prefix: `ani-buster:limit:${name}`,
      });
      const minute = await countUse(perMinute, visitor);
      if (!minute.isAllowed) {
        trace.finish("limited");
        return jsonError("Too many requests. Try again shortly.", 429, minute.headers);
      }

      const saved = output.safeParse(await redis.get(cacheKey));
      if (saved.success) {
        trace.finish("cached");
        return NextResponse.json(saved.data);
      }

      const perDay = new Ratelimit({
        redis,
        limiter: Ratelimit.fixedWindow(answersPerDay, "1 d"),
        prefix: `ani-buster:daily:${name}`,
      });
      const day = await countUse(perDay, visitor);
      if (!day.isAllowed) {
        trace.finish("limited");
        const limit: DailyLimit = { dailyLimitResetsAt: day.reset };
        return NextResponse.json(limit, { status: 429, headers: day.headers });
      }
    } catch (error) {
      // Without the limit, anyone could run up the bill, so stop here.
      console.error(`${name} ${trace.id}: rate limit or cache failed:`, error);
      trace.finish("failed");
      return jsonError("Recommendations are temporarily unavailable.", 503);
    }

    try {
      const { result, canCache } = await trace.run(() => answer(parsed.data, redis));
      if (canCache) {
        await redis.set(cacheKey, result, { ex: cacheSeconds }).catch((error: unknown) => {
          console.error(`${name} ${trace.id}: answer could not be cached:`, error);
        });
      }
      trace.finish("answered");
      return NextResponse.json(result);
    } catch (error) {
      if (error instanceof RejectedRequest) {
        trace.finish("rejected");
        return jsonError(error.message, 400);
      }
      console.error(`${name} ${trace.id}: no usable answer:`, error);
      trace.finish("failed");
      return jsonError("Recommendations are temporarily unavailable.", 502);
    }
  };
}
