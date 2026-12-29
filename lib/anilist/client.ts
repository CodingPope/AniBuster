const ENDPOINT = "https://graphql.anilist.co";
const TIMEOUT_MS = 6_000;
const DEFAULT_RETRY_SECONDS = 60;
const WINDOW_MS = 60_000;
const REQUESTS_PER_WINDOW = 28; // AniList allows 30

export class AniListError extends Error {
  constructor(message: string, readonly retryAfterSeconds: number) {
    super(message);
  }
}

let blockedUntil = 0;
let sent: Array<{ at: number; cost: number }> = [];

/** How many requests this server can still send in the current minute. */
export function requestsLeft(): number {
  const now = Date.now();
  if (now < blockedUntil) return 0;
  sent = sent.filter(({ at }) => now - at < WINDOW_MS);
  return REQUESTS_PER_WINDOW - sent.reduce((total, { cost }) => total + cost, 0);
}

/**
 * Every visitor shares one limit of about 30 requests a minute, and each search
 * inside a query counts as a request. After a 429 nothing is sent until AniList allows it.
 */
export async function queryAniList(
  query: string,
  variables: Record<string, unknown>,
  { cost = 1, ...init }: RequestInit & { cost?: number } = {},
): Promise<unknown> {
  const secondsLeft = Math.ceil((blockedUntil - Date.now()) / 1000);
  if (secondsLeft > 0) throw new AniListError("Waiting for AniList's rate limit to reset", secondsLeft);

  sent.push({ at: Date.now(), cost });
  const response = await fetch(ENDPOINT, {
    ...init,
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const retryAfter = Number(response.headers.get("retry-after")) || DEFAULT_RETRY_SECONDS;
    if (response.status === 429) blockedUntil = Date.now() + retryAfter * 1000;
    throw new AniListError(`AniList returned status ${response.status}`, retryAfter);
  }
  return response.json();
}
