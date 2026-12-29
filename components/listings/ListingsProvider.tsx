"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AnimeTitle, Listing } from "@/lib/catalog";
import type { Listings } from "@/lib/anilist/listings";

const ListingsContext = createContext<Listings>({});

/** Shares what AniList lists for the sample titles. Titles the AI adds bring their own listing. */
export function ListingsProvider({ listings, children }: { listings: Listings; children: ReactNode }) {
  return <ListingsContext value={listings}>{children}</ListingsContext>;
}

/** Undefined when AniList couldn't be reached. */
export function useListing(title: AnimeTitle): Listing | undefined {
  const listings = useContext(ListingsContext);
  return title.listing ?? listings[title.id];
}
