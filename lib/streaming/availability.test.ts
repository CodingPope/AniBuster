import { expect, it } from "vitest";
import type { Listing } from "@/lib/catalog/types";
import { availabilityOf } from "./availability";
import type { StreamingReport } from "./schema";

const sourceUrl = "https://justwatch.example";
const netflix = { site: "Netflix" as const, url: "https://netflix.example/1" };
const listing = (streaming: Listing["streaming"], hasOtherStreaming = false): Listing => ({
  coverUrl: "https://example.com/a.jpg", streaming, hasOtherStreaming,
});
const found = (services: StreamingReport["services"], hasOthers = false) => ({
  status: "found" as const,
  report: { services, hasOthers, sourceUrl },
});

it("trusts the search for which services, and AniList for direct links", () => {
  expect(availabilityOf(found(["Hulu", "Netflix"]), listing([netflix, { site: "HBO Max", url: "https://max.example" }]))).toEqual({
    status: "confirmed",
    services: [{ site: "Hulu", url: undefined }, netflix],
    sourceUrl,
  });
});

it("only says a title isn't streaming when AniList agrees", () => {
  expect(availabilityOf(found([]), listing([]))).toEqual({ status: "not streaming" });
  expect(availabilityOf(found([]), listing([netflix]))).toEqual({ status: "unconfirmed", services: [netflix] });
  expect(availabilityOf(found([], true), listing([]))).toEqual({ status: "confirmed", services: [], sourceUrl });
});

it("falls back to AniList when the search fails", () => {
  expect(availabilityOf({ status: "failed" }, listing([netflix]))).toEqual({ status: "unconfirmed", services: [netflix] });
});

it("doesn't say a title isn't streaming when AniList is down or lists a service we can't name", () => {
  expect(availabilityOf(found([]), undefined)).toEqual({ status: "unconfirmed", services: [] });
  expect(availabilityOf(found([]), listing([], true))).toEqual({ status: "unconfirmed", services: [] });
});
