# Ani-Buster

Ani-Buster is a Next.js, React, and TypeScript project for an AI-forward anime recommendation experience.

## Run locally

1. Install Node.js 22.12 or newer (22, 24, or 26+).
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env` and add the OpenAI and Upstash credentials.
4. Start the app with `npm run dev`.

## How it's organized

- `app/`: the page, global styles and the recommendation endpoint
- `components/`: one folder per screen, each with its own CSS module. `AniBuster.tsx` decides which screen and dialog are open.
- `hooks/`: timing, motion and browser state. `useVideoStore.ts` runs the store.
- `lib/`: data and rules with no React in them, covered by unit tests
  - `catalog/`: sample titles, types and wording
  - `card/`: the membership card and how it is saved
  - `matching/`: theme matching, which stands in for the AI
  - `store/`: what's on the wall and the picks shelf
- `tests/`: browser tests for the whole flow, on desktop and phone
- `design/brief.md`: the design brief. Earlier HTML prototypes are in the git history.

The "Jump to" bar at the bottom is a testing tool. It only appears with `npm run dev`.

The scuffed plastic texture is Scratches003 from [ambientCG](https://ambientcg.com) (CC0).

## Recommendation endpoint

`POST /api/recommendations` accepts three to five favorites, up to two moods, and a candidate list. It rate-limits requests with Upstash Redis, caches validated results for one hour, and calls the configured OpenAI-compatible chat completions endpoint from the server. `OPENAI_MODEL` defaults to `gpt-6-luna`.

The endpoint validates both the request and the model response with Zod. It only returns three distinct candidate IDs from the provided list. It does not yet fetch or verify anime facts from AniList, and the UI doesn't call it yet. The UI uses local sample data and simple matching. Do not treat client-supplied candidate information as verified facts.

## Checks

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:e2e` (run `npx playwright install chromium` once first)
- `npm run build`

Deploy the Next.js app to Vercel and configure the same environment variables there.
