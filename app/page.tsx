import { connection } from "next/server";
import { AniBuster } from "@/components/AniBuster";
import { ListingsProvider } from "@/components/listings/ListingsProvider";
import { fetchListings } from "@/lib/anilist/listings";

export default async function Home() {
  // Render per request, so an AniList outage during a build isn't saved in the page.
  // The AniList response itself is still cached.
  await connection();
  return (
    <ListingsProvider listings={await fetchListings()}>
      <AniBuster />
    </ListingsProvider>
  );
}
