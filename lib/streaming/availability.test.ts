import { expect, it } from "vitest";
import { availabilityOf } from "./availability";
import type { StreamingReport } from "./schema";

const sourceUrl = "https://justwatch.example";
const netflix = { site: "Netflix" as const, url: "https://netflix.example/1" };
const found = (services: StreamingReport["services"], hasOthers = false) => ({
  status: "found" as const,
  report: { services, hasOthers, sourceUrl },
});

it("trusts the search for which services, and AniList for direct links", () => {
  expect(availabilityOf(found(["Hulu", "Netflix"]), [netflix, { site: "HBO Max", url: "https://max.example" }])).toEqual({
    status: "confirmed",
    services: [{ site: "Hulu", url: undefined }, netflix],
    sourceUrl,
  });
});

it("only says a title isn't streaming when AniList agrees", () => {
  expect(availabilityOf(found([]), [])).toEqual({ status: "not streaming" });
  expect(availabilityOf(found([]), [netflix])).toEqual({ status: "unconfirmed", services: [netflix] });
  expect(availabilityOf(found([], true), [])).toEqual({ status: "confirmed", services: [], sourceUrl });
});

it("falls back to AniList when the search fails", () => {
  expect(availabilityOf({ status: "failed" }, [netflix])).toEqual({ status: "unconfirmed", services: [netflix] });
});
