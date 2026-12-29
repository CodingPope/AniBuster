# Ani-Buster

Ani-Buster is a Next.js, React, and TypeScript project for an AI-forward anime recommendation experience.

## Run locally

1. Install Node.js 22.12 or newer (22, 24, or 26+).
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` and add the OpenAI and Upstash credentials.
4. Start the app with `npm run dev`.

The screens are still a prototype: one HTML file, `public/prototype.html`, that `app/page.tsx` shows in an iframe. They will be rebuilt as React components once the design is settled.

- `app/`: the Next.js page and the recommendation endpoint
- `lib/`: request and response validation, with tests
- `public/prototype.html`: the current design round (v4)
- `design/`: the design brief and earlier rounds

## Recommendation endpoint

`POST /api/recommendations` accepts three to five favorites, up to two moods, and a candidate list. It rate-limits requests with Upstash Redis, caches validated results for one hour, and calls the configured OpenAI-compatible chat completions endpoint from the server. `OPENAI_MODEL` defaults to `gpt-6-luna`.

The endpoint validates both the request and the model response with Zod. It only returns three distinct candidate IDs from the provided list. It does not yet fetch or verify anime facts from AniList, and the prototype UI still uses its local sample data and matching logic. Do not treat client-supplied candidate information as verified facts.

## Checks

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:e2e` (run `npx playwright install chromium` once first)
- `npm run build`

Deploy the Next.js app to Vercel and configure the same environment variables there.
