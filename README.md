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
  - `matching/`: theme and story matching, for swaps and for when the AI can't be reached
  - `taste/`: what the store learns from someone's choices, and the vectors it compares stories with
  - `streaming/`: where a title streams in the US
  - `store/`: what's on the wall and the picks shelf
- `evals/`: measures how good the picks are
- `data/anime-index.json`: the anime the story search looks through
- `scripts/build-anime-index.mjs`: makes that file
- `public/data/favorites.json`: the movies and shows in the favorites search box
- `tests/`: browser tests for the whole flow, on desktop and phone
- `design/brief.md`: the design brief. Earlier HTML prototypes are in the git history.

`lib/receiptImage.ts` draws the receipt people share in their browser, so nothing is uploaded. It has no cover art on it. The picture in link previews is `app/opengraph-image.jpg`.

The "Jump to" bar at the bottom is a testing tool. It only appears with `npm run dev`.

The store photos in `public/store` were rendered from a 3D model made for this app, and the paint, wear, laminate, paper and sleeve textures were generated in code. Shared materials are in `components/ui/materials.module.css`. The scuffed plastic texture is Scratches003 from [ambientCG](https://ambientcg.com) (CC0). Streaming logos are from [Simple Icons](https://simpleicons.org) (CC0) and remain trademarks of their owners.

## Covers and streaming links

Both come from the public [AniList API](https://docs.anilist.co), which needs no key or login. The server looks up all the sample titles in one request and reuses the answer for a day. Only AniList ids and other official names are saved in the catalog. If AniList or an image is unavailable, the case shows its drawn cover instead.

AniList is free for non-commercial use, and for apps earning under $150 a month. Its [terms](https://docs.anilist.co/guide/terms-of-use) ban mass collection and using the API as data storage.

## How recommendations work

1. `POST /api/candidates` takes the membership card and earlier choices.
   - Favorites that aren't in the search box's list are settled first. A small AI call fixes typos, chooses between titles that share a name, and flags anything it doesn't recognize. When every favorite is known, this step is skipped.
   - Then two things run at once. AI suggests 24 titles, and is told to ignore how famous they are. The story search finds 20 more.
   - Code confirms each title on AniList, reads its facts there, and drops anything that breaks the card's rules. Titles that rank well with both come first.
2. The wall is stocked with those titles. Sample titles that fit the card top it up.
3. `POST /api/recommendations` takes the id of that search and the ids of the titles on the wall. The server looks up everything else in what it saved during the search, so nobody can change what the AI is told about a title. AI picks three and explains each one. The hidden gem has to be a lesser-known title, and the wild card has to connect to a favorite, whenever the wall has enough of them. It can only answer with ids and favorites from that search. Searches are kept for two hours.

If the AI can't be reached, the store uses the sample titles and theme matching, and says so. Swaps never call the AI. They compare themes and stories in the browser, and avoid a title that is nearly the same as another pick. The receipt says who chose each pick. If the card is edited and someone goes back to their picks, the picks stay and the wall follows the new card.

`POST /api/streaming` has the AI search the web for where a pick streams in the US, usually on JustWatch. It runs as picks land on the shelf, and answers are kept for three days. AniList supplies the direct links. If the search fails, or finds nothing and AniList doesn't agree, the case shows AniList's links and drops "in the US" from the heading. It only says "Not currently streaming" when both agree.

All three endpoints check their input and the AI's answer with Zod, limit requests per visitor (10 a minute, or 20 for streaming), and reuse answers from Upstash Redis (for an hour, or three days for streaming). `OPENAI_MODEL` defaults to `gpt-6-luna`.

Each visitor gets 10 AI searches a day, and 50 streaming checks to go with them. One search is one submitted card. Answers that come from Redis don't count. Restocking a wall that ran out counts as one too. After that the store uses theme matching and says when more searches are available, which is midnight UTC. Visitors are told apart by IP address, so people on the same network share a limit. The numbers are in `lib/dailyLimit.ts`.

AniList allows about 30 requests a minute for the whole server and counts every search. Redis remembers which id goes with each title for 30 days, so only titles nobody has been suggested before need a search. One visitor can use at most 12, and when few requests are left in the minute, the wall uses titles we already know.

The 63 sample titles use facts typed by hand.

### Story search

Themes miss a lot, so stories are also compared by embeddings. AI describes how each favorite's story is told, its atmosphere and how its characters change. That text is embedded with `text-embedding-3-large` and compared with every title in `data/anime-index.json`. The file is small enough to compare all of it in memory, so there is no vector database.

The index doesn't come from AniList. [Wikidata](https://www.wikidata.org) (CC0) says which anime exist and gives their AniList ids. The embeddings are made from the plot sections of English [Wikipedia](https://en.wikipedia.org) articles, used under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The text itself isn't stored, and each row names its article. To rebuild it, run `node --env-file=.env scripts/build-anime-index.mjs`. This takes about ten minutes, because Wikipedia limits requests.

The browser gets a small vector for each title on its wall, so swaps can use them too. If embeddings fail, everything falls back to themes.

### Learning from choices

| Choice | What it does |
| --- | --- |
| Watch this | Finds more like it. The title isn't offered again. |
| Pulled off the wall | Finds more like it. |
| Not for me | Finds less like it. The title isn't offered again. |
| Too dark | Finds fewer dark and horror titles. |
| Swapped without a reason | Counts slightly against its themes. |
| Seen it | Adds the title to "Already seen" on the card. |
| Too long | Changes nothing after this swap. |

Choices are saved in the browser, next to the card, and sent with each search. They are listed under "More options" on the card, where they can be removed. How far they can move a theme is limited, so the favorites still lead.

### When the wall runs out

"Restock the wall" puts up what is left first. If that leaves the wall more than half empty, or nothing was left, it searches again and leaves out everything already shown.

## Favorites search

The search box has about 7,900 movies, shows and anime from [Wikidata](https://www.wikidata.org) (CC0). It still finds a title when a word is off by a letter or two, or a space or hyphen is missing. A movie or show that shares its name with a different anime is labeled, such as "Monster (2003 movie)". When a movie and a show share a name, the lesser-known one is labeled. The list is a static file that loads when the box is first focused. Anything missing from it can still be typed in. TMDB isn't used because its API terms ban use with AI.

## Monitoring

Every request to an AI endpoint is recorded: how it ended, how long it took, which model calls it made with their tokens and estimated cost, and any part that had to be skipped. It is printed to the server log and kept in Redis for 30 days. What visitors type and their IP addresses are never recorded.

`npm run ai:report` sums up the last seven days, or `npm run ai:report 30` for longer. Prices are typed by hand in `lib/server/prices.ts`, so update them when the model changes.

Vercel Web Analytics counts visits and Speed Insights measures how fast pages load. Both are turned on in the Vercel project and only collect data from the deployed site.

## Evals

Evals measure whether the picks are any good, which tests can't. They call the real AI, so they cost about 25 cents and only run when you ask.

- `npm run eval` gives 30 made-up customers (`evals/cards.ts`) three sets of picks from the same wall: by themes alone, by themes with embeddings, and by the AI. A stronger model compares the sets without knowing who made them, once in each order. Code checks the rest, such as broken rules and long reasons.
- `npm run eval:label` shows you pairs from the last run and saves which you prefer.
- `npm run eval:judge` checks how often the judge agrees with you. Trust the scores only if it mostly does.

Scores move by 10 points or more between runs, because the AI rarely picks the same three twice. Run it at least twice before believing a small change.

The walls hold sample titles, so this measures the picking and not how well the store finds titles to stock.

## Checks

GitHub Actions runs all of these for pull requests and for pushes to `main`.

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:e2e` (run `npx playwright install chromium` once first)
- `npm run build`

Deploy the Next.js app to Vercel and configure the same environment variables there.
