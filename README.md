# Ani-Buster

Ani-Buster recommends three anime based on shows and movies you already love. It looks like a video rental store and is built with Next.js, React and TypeScript.

## Run locally

1. Install Node.js 22.12 or newer (22, 24, or 26+).
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env` and add the OpenAI and Upstash credentials.
4. Start the app with `npm run dev`.

## How it's organized

- `app/`: the page, global styles and the AI endpoints
- `components/`: one folder per screen, each with its own CSS module. `AniBuster.tsx` decides which screen and dialog are open.
- `hooks/`: timing, motion and browser state. `useVideoStore.ts` runs the store.
- `lib/`: data and rules with no React in them, covered by unit tests
  - `catalog/`: sample titles, types and wording
  - `anilist/`: finds titles, covers and streaming links on AniList
  - `recommendations/`: what the browser and the AI endpoints send each other
  - `server/`: the OpenAI call, plus rate limits and caching for endpoints
  - `card/`: the membership card and how it is saved
  - `matching/`: theme matching, for swaps and for when the AI can't be reached
  - `streaming/`: where a title streams in the US
  - `store/`: what's on the wall and the picks shelf
- `public/data/favorites.json`: the movies and shows in the favorites search box
- `tests/`: browser tests for the whole flow, on desktop and phone
- `design/brief.md`: the design brief. Earlier HTML prototypes are in the git history.

The "Jump to" bar at the bottom is a testing tool. It only appears with `npm run dev`.

The store photos in `public/store` were rendered from a 3D model made for this app, and the paint, wear, laminate, paper and sleeve textures were generated in code. Shared materials are in `components/ui/materials.module.css`. The scuffed plastic texture is Scratches003 from [ambientCG](https://ambientcg.com) (CC0). Streaming logos are from [Simple Icons](https://simpleicons.org) (CC0) and remain trademarks of their owners.

## Covers and streaming links

Both come from the public [AniList API](https://docs.anilist.co), which needs no key or login. The server looks up all the sample titles in one request and reuses the answer for a day. Only AniList ids and other official names are saved in the catalog. If AniList or an image is unavailable, the case shows its drawn cover instead.

AniList is free for non-commercial use, and for apps earning under $150 a month. Its [terms](https://docs.anilist.co/guide/terms-of-use) ban mass collection and using the API as data storage.

## How recommendations work

1. `POST /api/candidates` takes the membership card. A small AI call fixes typos in the favorites and flags anything it doesn't recognize. Another suggests 24 titles, and is told to ignore how famous they are. Code confirms each one on AniList, reads its facts there, and drops anything that breaks the card's rules.
2. The wall is stocked with those titles. Sample titles that fit the card top it up.
3. `POST /api/recommendations` takes the titles on the wall. AI picks three and explains each one. The hidden gem has to be a lesser-known title whenever the wall has enough of them. It can only answer with ids and favorites from the request.

If the AI can't be reached, the store uses the sample titles and theme matching, and says so. Swaps always use theme matching. The receipt says who chose each pick. If the card is edited and someone goes back to their picks, the picks stay and the wall follows the new card.

`POST /api/streaming` has the AI search the web for where a pick streams in the US, usually on JustWatch. It runs as picks land on the shelf, and answers are kept for three days. AniList supplies the direct links. If the search fails, or finds nothing and AniList doesn't agree, the case shows AniList's links and drops "in the US" from the heading. It only says "Not currently streaming" when both agree.

All three endpoints check their input and the AI's answer with Zod, limit requests per visitor (10 a minute, or 20 for streaming), and reuse answers from Upstash Redis (for an hour, or three days for streaming). `OPENAI_MODEL` defaults to `gpt-6-luna`.

Each visitor gets 10 AI searches a day, and 50 streaming checks to go with them. One search is one submitted card. Answers that come from Redis don't count. After that the store uses theme matching and says when more searches are available, which is midnight UTC. Visitors are told apart by IP address, so people on the same network share a limit. The numbers are in `lib/dailyLimit.ts`.

AniList allows about 30 requests a minute for the whole server and counts every search. Redis remembers which id goes with each title for 30 days, so only titles nobody has been suggested before need a search. One visitor can use at most 12, and when few requests are left in the minute, the wall uses titles we already know.

The 63 sample titles use facts typed by hand.

## Favorites search

The search box has about 7,900 movies, shows and anime from [Wikidata](https://www.wikidata.org) (CC0). It still finds a title when a word is off by a letter or two, or a space or hyphen is missing. A movie or show that shares its name with a different anime is labeled, such as "Monster (2003 movie)". The list is a static file that loads when the box is first focused. Anything missing from it can still be typed in. TMDB isn't used because its API terms ban use with AI.

## Checks

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:e2e` (run `npx playwright install chromium` once first)
- `npm run build`

Deploy the Next.js app to Vercel and configure the same environment variables there.
