/**
 * Prints what the AI cost, how fast it was and how often it fell back.
 *
 *   npm run ai:report [days]
 *
 * Reads the requests saved by lib/server/telemetry.ts. Needs Node 22.18 or newer, which can import TypeScript.
 */
import { Redis } from "@upstash/redis";
import { summarize } from "../lib/server/aiReport.ts";

const days = Number(process.argv[2] ?? 7);
if (!Number.isInteger(days) || days < 1 || days > 30) {
  console.error("Days must be a whole number from 1 to 30.");
  process.exit(1);
}

const redis = new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN });
const dates = Array.from({ length: days }, (_, ago) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10));
const events = (await Promise.all(dates.map((day) => redis.lrange(`ani-buster:events:${day}`, 0, -1)))).flat();

const period = days === 1 ? "today" : `in the last ${days} days`;
const percent = (share) => `${Math.round(share * 100)}%`;
const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;
const dollars = (amount) => `$${amount.toFixed(4)}`;

if (!events.length) {
  console.log(`No requests ${period} (UTC).`);
} else {
  const { endpoints, calls, problems, costUsd, costPerSearchUsd, callsWithoutPrice } = summarize(events);
  console.log(`\n${events.length} requests ${period} (UTC)`);
  console.log(`Cost: ${dollars(costUsd)}${costPerSearchUsd === null ? "" : `, or ${dollars(costPerSearchUsd)} for each search`}`);
  if (callsWithoutPrice) console.log(`${callsWithoutPrice} calls used a model that isn't in lib/server/prices.ts, so the real cost is higher.`);
  console.log("\nRequests (times leave out saved answers)");
  console.table(endpoints.map(({ cached, limited, rejected, failed, partial, p50Ms, p95Ms, costUsd: cost, ...rest }) => ({
    ...rest, cached: percent(cached), limited: percent(limited), rejected: percent(rejected), failed: percent(failed), partial: percent(partial),
    p50: seconds(p50Ms), p95: seconds(p95Ms), cost: dollars(cost),
  })));
  console.log("Model calls (tokens are averages)");
  console.table(calls.map(({ errors, p95Ms, costUsd: cost, ...rest }) => ({
    ...rest, errors: percent(errors), p95: seconds(p95Ms), cost: dollars(cost),
  })));
  if (problems.length) {
    console.log("What went wrong");
    console.table(problems);
  }
}
