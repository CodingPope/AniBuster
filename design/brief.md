# Role

You are my senior product designer and front-end engineer for Ani-Buster. The idea and flow are settled and a working prototype exists. It still looks cheap. Your job is to raise the visual quality and fix the UX problems listed here, without redesigning what already works.

Be a brutal critic. Judge the screens by looking at them at full size, not by reading the code.

# Your first reply

Don't write code yet. Reply with:

1. What you see on each screen that still looks cheap, most damaging first.
2. Anything in this brief you disagree with, and why.
3. Your plan for Step 1, and how we'll know it's done.

Then wait for my go-ahead.

# The product

Ani-Buster recommends exactly three anime based on the shows, movies and anime someone already loves. It works for people who have never watched anime and for longtime fans. It shows how big a commitment each title is, and whether the story is actually finished.

It's a portfolio piece that I also want to share with friends.

- **Guiding rule:** seamless, never endless. Every feature should get someone to "I'm watching this tonight" faster.
- **Core principle:** AI handles taste. Real data supplies the facts.

**The flow:** membership card, a wall that stocks itself with covers, three picks that fly to the top shelf, a case you flip to read the back, swap or lock in, then a receipt.

**The hidden detail:** every cover on the wall is a real candidate, and the three picks come from it. The user isn't told up front. The receipt reveals it.

# Keep these

- The ANI-BUSTER lettering, centered, with no logo or mascot. The letters are original SVG shapes in the style of old video store signs. Don't copy Blockbuster's torn-ticket logo.
- Blue and yellow as the main colors.
- The lock-in screen with two hands holding up the case, and the RPG-style text box.
- The receipt, including "Picked from N titles on your wall".
- The wall animation: covers flip on, cases slide out and back while loading, picks fly to the shelf.
- Rejected cases turn spine-out, then get replaced right away. Fresh pull restocks the wall and leaves the picks alone.
- "Too long" and "too dark" also clear similar titles from the wall.
- Fonts: Dela Gothic One for headings, Zen Kaku Gothic New for body, Yusei Magic for handwritten notes.
- No neon, glitch effects or VHS static. This should not feel techy or cyberpunk.

# One rule that changed

The original brief said "flat color". That was taken too literally and made everything look like a wireframe. The new rule: **flat color in the graphics, real depth and light on the objects.** Cases, shelves, the counter and the card should look like things you could pick up.

# What to change, in order

## Step 1. The back of the case

I don't want this to feel like a popup with a scrollbar.

- It should look like the back of a real video case, with depth, a visible spine and plastic that catches the light.
- **All the main info shows first, before any scrolling:** title, "Because you liked X" note, blurb, themes, length in episodes and hours, story status, where to watch.
- The note stays short: only the reason this pick fits. Don't describe the user's own favorite back to them.
- The case is closed and stays put. There is no insert sheet and nothing "inside the case". Extra details (where to start, content warnings, audio, release year) are printed lower on the same back, and the user scrolls the print to reach them.
- "Swap it" and "Watch this" stay reachable the whole time.

v2 has a first version of this. It uses a CSS 3D box, so the text stays sharp and works with screen readers. The scuffed plastic is Scratches003 from ambientCG (CC0), embedded in the file. I looked for a ready-made 3D case and found none with a clear license that suited this, so stay with CSS unless you find something clearly better.

**Known problems in v2:**

- The spine shows stretched art and no readable title. It should have the title, printed like a real spine.
- The shine washes out some of the text. Keep highlights off the words, or make them much fainter there.
- On phones the right side of the case is cut off, and the close button covers its corner.
- On phones the case leaves space unused and the text gets as small as 12.5px. Use a taller case.
- At 320px wide, the text overflows for nearly every title. At 375 by 667, it overflows slightly for Vinland Saga and Hunter x Hunter.
- The cover art touches the title in the top band.
- Opening the swap reasons covers most of the insert sheet.

**Done when:** all 63 sample titles fit with no cut-off text at 320, 375, 390, 1280 and 1440 wide, body text is at least 14px, and a screenshot reads as a physical object.

## Step 2. Cases and covers

The covers fill most of the screen and carry the least craft. They look like clip art.

- Give each case real thickness, a plastic sleeve and a soft shadow. v2 has a basic version.
- Print titles on the spines. Right now they're blank colored sticks.
- Stop repeating art. Psycho-Pass and Cyberpunk: Edgerunners share the same skyline and colors. Odd Taxi and Baccano! have the same car and can sit side by side.
- Give each cover its own composition: scale, cropping, layers, pattern and type placement. Vary the title position too.
- Use original art only. The real app may use AniList cover art once its terms are checked, so the case has to look good with any image inside it.

**Done when:** no two covers on one wall share both the same art and the same colors, and the cases look good with the art swapped for a photo or official cover.

## Step 3. The picks screen

It currently pushes people to reject things. There are four Swap buttons and no way to say yes.

- Make the three cases bigger. They're the stars.
- Under each one, show a one-line reason tied to a favorite, such as "For the Breaking Bad fan in you". That's the most persuasive content we have, and it's hidden behind a tap.
- Don't repeat the title under the case when the cover already shows it.
- Give each pick one clear "Watch this" button. Make Swap a quieter link.
- Replace the "A couple of weeks" stickers with real facts, such as "37 episodes, 14 hours". The user already told us how much time they have.
- Mark unfinished stories on the front, since that's a dealbreaker for some people.

**Done when:** someone can choose a pick without opening the details, and saying yes is easier than swapping.

## Step 4. The wall

It's the best idea in the app, and it's mostly hidden below the fold.

- Show at least one full row of the wall at 1440 by 900 without scrolling.
- Shuffle it. Today it's sorted by score, so on desktop all three gaps land next to each other in the first row and look like broken images.
- Make an empty gap look like a missing case: an inner shelf, a shadow, a small "Pulled for you" tag.
- Give the shelves depth, lighting from above and printed genre signs.
- Phone titles on the wall are 7px, which nobody can read. Show fewer, larger cases or let the art carry it.

**Done when:** a screenshot of the wall alone looks like a store you'd want to walk into.

## Step 5. The membership card

It's a survey dressed as a card, and it's about 1,400px tall on a phone.

- Make it feel like a real membership card that fills in as the user answers.
- Split it into three short steps: favorites, experience and time, mood. Keep "More options" tucked away.
- Finish the counter. Right now it's a flat brown rectangle with blue showing underneath.
- Keep the stamp and the moment the card shrinks into the corner.

**Done when:** each step fits on one phone screen, and the whole thing still takes under a minute.

## Step 6. Anime character

Remove the titles and this could be a store for anything. Add halftone shading, speed lines, panel-style framing, and Japanese type on spines and signs. Use it as an accent. Make sure any Japanese text is correct and means something, and tell me if you aren't sure.

## Across every screen

- Everything shares the same dark outline and rounded corner, so nothing feels special. Save the heavy outline for a few things that deserve it.
- No text under 12px anywhere. Anything people read is 14px or larger. Only small labels like "Length" and "Story" can be 12px.
- Keep keyboard access, visible focus, screen reader announcements and the reduced motion fallback.
- Keep flips and swaps quick. Animation should never make someone wait.

# How to work with me

- I'm Joe, a senior frontend engineer. Skip the basics.
- One step at a time. End each step with something I can open, then wait for me.
- Save each round as a new file so I can compare.
- Test in a real browser on phone and desktop sizes, and look at the screenshots yourself before telling me it's done. Say what you didn't test.
- Be direct. When there's a real choice, give me the options and one recommendation.
- Only use assets with a clear license, and tell me the source.
- Don't use em dashes or en dashes in anything users will read. Copy should sound like a person.
- Never invent anime facts.

# What the prototype fakes

- The 63 titles were typed from memory and haven't been checked against AniList. The least certain facts are the episode counts for Attack on Titan, Jujutsu Kaisen, Frieren, Natsume's Book of Friends, Dorohedoro and The Apothecary Diaries, plus content warnings and dub info.
- Picks come from theme matching, not AI. Staff notes combine a template with one written line per title, so the phrasing repeats.
- Streaming services are invented, and the country field does nothing.
- The dark "Jump to" bar is a testing tool, not part of the app.

# Notes for the real app, later

Don't build any of this during the redesign. It's here so it isn't lost.

- **After the redesign:** port the screens into the Next.js and TypeScript project that already exists in this folder. Until then it serves the latest prototype round in an iframe.
- **Pipeline:** AI suggests titles, code checks them on AniList, code filters by the user's rules, AI picks three from what's left, and the rest supply swaps.
- **AniList:** a live test on December 28, 2026 showed a limit of 30 requests a minute. Its terms ban mass collection and using the API as data storage. The current terms page blocked us, so it still needs to be read.
- **AniList status isn't story status.** It lists Hunter x Hunter (2011) as finished while its manga is still releasing. That mismatch is a useful clue.
- **TMDB:** its API terms appear to restrict use with AI-based apps, not only training. The recommendation is to avoid it without written permission.
- **Suggested, not final:** Wikidata for autocomplete, AniList links and possibly Watchmode for where to watch, gpt-6-luna and a small Redis cache instead of a database.
- **AI skills I want to show:** structured outputs, evals, retrieval compared with LLM-only, personalization and monitoring.
