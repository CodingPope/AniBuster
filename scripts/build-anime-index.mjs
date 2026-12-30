/**
 * Builds data/anime-index.json, the list the semantic search looks through.
 *
 *   node --env-file=.env scripts/build-anime-index.mjs [cache folder]
 *
 * Which anime exist, and their AniList ids, come from Wikidata (CC0). What each one is about comes from
 * English Wikipedia (CC BY-SA 4.0). Only the embeddings are saved, not the text. Nothing is read from AniList.
 *
 * Reading the articles takes about ten minutes, because Wikipedia limits anonymous clients. A second run reuses them.
 * Needs Node 22.18 or newer, which can import TypeScript.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { WESTERN_FAVORITES } from "../lib/catalog/favorites.ts";
import { TITLES } from "../lib/catalog/titles.ts";
import { DESCRIBE, EMBEDDING_MODEL, storyText } from "../lib/server/storyText.ts";
import { DIMENSIONS, pack } from "../lib/taste/vectors.ts";

const USER_AGENT = "anime-index-builder/1.0";
const MIN_TEXT = 300;
const EMBED_BATCH = 100;
const ARTICLES_PER_REQUEST = 50;
const REQUEST_GAP_MS = 5000;
const EMBED_GAP_MS = 3500;
const CACHE = process.argv[2] ?? ".cache/anime-index";
const OUTPUT = "data/anime-index.json";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(url, init, tries = 5) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, init).catch((error) => ({ ok: false, status: error.message, headers: new Headers() }));
    if (response.ok) return response.json();
    if (attempt === tries) throw new Error(`${new URL(url).host} returned ${response.status}`);
    await wait((Number(response.headers.get("retry-after")) || 2 ** attempt) * 1000);
  }
}

async function cached(name, load) {
  const path = join(CACHE, `${createHash("sha256").update(name).digest("hex").slice(0, 24)}.json`);
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    const value = await load();
    await writeFile(path, JSON.stringify(value));
    return value;
  }
}

const sparql = (query) => cached(query, async () => {
  const { results } = await request(`https://query.wikidata.org/sparql?${new URLSearchParams({ query, format: "json" })}`, {
    headers: { "User-Agent": USER_AGENT },
  });
  return results.bindings.map((row) => Object.fromEntries(Object.entries(row).map(([key, { value }]) => [key, value])));
});

const ARTICLE = "schema:isPartOf <https://en.wikipedia.org/> ; schema:name";

async function findAnime() {
  const [items, sources, follows, adult] = [
    await sparql(`SELECT ?item ?anilist ?label ?article (MIN(?date) AS ?first) (SAMPLE(?film) AS ?isFilm) (MAX(?count) AS ?episodes) WHERE {
      ?item wdt:P8729 ?anilist ; rdfs:label ?label . FILTER(LANG(?label) = "en")
      OPTIONAL { ?page schema:about ?item ; ${ARTICLE} ?article }
      OPTIONAL { ?item wdt:P577|wdt:P580 ?date }
      OPTIONAL { ?item wdt:P1113 ?count }
      OPTIONAL { ?item wdt:P31/wdt:P279* wd:Q11424 . BIND(1 AS ?film) }
    } GROUP BY ?item ?anilist ?label ?article`),
    // The manga, novel or franchise it comes from, for anime without an article of their own.
    await sparql(`SELECT ?item ?article WHERE {
      ?item wdt:P8729 [] ; wdt:P144|wdt:P8345|wdt:P179 ?source . ?page schema:about ?source ; ${ARTICLE} ?article
    }`),
    await sparql("SELECT DISTINCT ?item WHERE { ?item wdt:P8729 [] ; wdt:P155 ?before . ?before wdt:P8729 [] }"),
    await sparql("SELECT DISTINCT ?item WHERE { ?item wdt:P8729 [] ; (wdt:P136|wdt:P31)/wdt:P279* wd:Q172067 }"),
  ];
  const sourceOf = new Map(sources.map(({ item, article }) => [item, article]));
  const skipped = new Set([...follows, ...adult].map(({ item }) => item));

  const byArticle = new Map();
  for (const { item, anilist, label, article, first, isFilm, episodes } of items) {
    const id = Number(anilist);
    const page = article ?? (isFilm ? undefined : sourceOf.get(item)); // a film's plot is rarely its franchise's
    if (!Number.isInteger(id) || !page || skipped.has(item)) continue;
    // Seasons often share an article. Only the first one is worth finding.
    const key = `${page}|${Boolean(isFilm)}`;
    const entry = { id, title: label, article: page, isFilm: Boolean(isFilm), episodes: Number(episodes) || null, first: first ?? "9999" };
    const other = byArticle.get(key);
    if (!other || entry.first < other.first) byArticle.set(key, entry);
  }
  return [...new Map([...byArticle.values()].map((entry) => [entry.id, entry])).values()].sort((a, b) => a.id - b.id);
}

const WANTED_SECTION = /^(plot|plot summary|synopsis|premise|story|setting|overview|summary|themes?|themes and .*|style and themes|analysis)$/i;

/** Turns wiki markup into plain sentences. */
function plainText(markup) {
  let text = markup
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<ref[\s\S]*?<\/ref>/gi, "")
    .replace(/\{\{(?:nihongo|lang\|\w+|transliteration\|\w+)[^|{}]*\|([^|{}]*)[^{}]*\}\}/gi, "$1");
  for (let before; before !== text;) {
    before = text;
    text = text.replace(/\{\{[^{}]*\}\}/g, "").replace(/\{\|[^{}]*?\|\}/g, "");
  }
  return text
    .replace(/\[\[(?:File|Image|Category):(?:[^[\]]|\[\[[^\]]*\]\])*\]\]/gi, "")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:\S+ ?([^\]]*)\]/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/^=+.*=+$/gm, "")
    .replace(/'{2,}/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The introduction, the plot and any section on themes. Casts, episode lists and sales figures say little about a story. */
function storyIn(markup) {
  const [intro, ...sections] = markup.split(/^==(?!=)\s*/m);
  const wanted = sections.flatMap((section) => {
    const [, heading, body] = section.match(/^(.*?)\s*==[^\n]*\n([\s\S]*)$/) ?? [];
    return heading && WANTED_SECTION.test(heading) ? [plainText(body).slice(0, 1800)] : [];
  });
  return { hasStory: wanted.some((body) => body.length > 150), text: [...wanted, plainText(intro).slice(0, 700)].join(" ") };
}

/** Fifty articles a request, one request at a time. Wikipedia allows few requests a minute from anonymous clients. */
async function readArticles(titles) {
  const stories = new Map();
  for (let start = 0; start < titles.length; start += ARTICLES_PER_REQUEST) {
    const batch = titles.slice(start, start + ARTICLES_PER_REQUEST);
    const found = await cached(`articles:${JSON.stringify(batch)}`, async () => {
      const pages = {};
      for (let next = {}; next;) {
        const parameters = new URLSearchParams({
          action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1",
          format: "json", formatversion: "2", titles: batch.join("|"), ...next,
        });
        const answer = await request(`https://en.wikipedia.org/w/api.php?${parameters}`, { headers: { "User-Agent": USER_AGENT } }, 12);
        if (answer.error) throw new Error(`Wikipedia: ${answer.error.info}`);
        const renamed = new Map([...(answer.query.normalized ?? []), ...(answer.query.redirects ?? [])].map(({ from, to }) => [to, from]));
        for (const { title, revisions } of answer.query.pages) {
          const content = revisions?.[0]?.slots?.main?.content;
          if (content) pages[batch.includes(title) ? title : renamed.get(title) ?? title] = storyIn(content);
        }
        next = answer.continue;
        await wait(REQUEST_GAP_MS);
      }
      return pages;
    });
    for (const [title, story] of Object.entries(found)) stories.set(title, story);
    console.log(`Read ${Math.min(start + ARTICLES_PER_REQUEST, titles.length)} of ${titles.length} articles`);
  }
  return stories;
}

async function openai(path, body) {
  return cached(`${path}:${JSON.stringify(body)}`, () => request(`https://api.openai.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, index) => list.slice(index * size, (index + 1) * size));

/** One batch at a time, because OpenAI limits tokens per minute and a burst uses them all up. */
async function embed(texts) {
  const vectors = [];
  for (const input of chunk(texts, EMBED_BATCH)) {
    const startedAt = Date.now();
    const { data } = await openai("embeddings", { model: EMBEDDING_MODEL, dimensions: DIMENSIONS, input });
    vectors.push(...data.map(({ embedding }) => embedding));
    const wasCached = Date.now() - startedAt < 50;
    if (!wasCached && input.length === EMBED_BATCH) await wait(EMBED_GAP_MS);
  }
  return vectors;
}

/** The same request the server makes for the favorites on a card, close enough to find their average. */
async function describeFavorites() {
  const answers = await Promise.all(chunk(WESTERN_FAVORITES, 10).map((favorites) => openai("chat/completions", {
    model: process.env.OPENAI_MODEL || "gpt-6-luna",
    reasoning_effort: "none",
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: `${DESCRIBE}\nReturn JSON like {"favorites":[{"title":"","essence":""}]}.` },
      { role: "user", content: JSON.stringify(favorites.map(({ title }) => title)) },
    ],
  })));
  const essences = answers.flatMap(({ choices }) => JSON.parse(choices[0].message.content).favorites);
  return essences.map(({ title, essence }) =>
    storyText(WESTERN_FAVORITES.find((favorite) => favorite.title === title)?.themes ?? [], essence));
}

const averageOf = (vectors) => vectors[0].map((_, index) => vectors.reduce((total, vector) => total + vector[index], 0) / vectors.length);

await mkdir(CACHE, { recursive: true });
const anime = await findAnime();
console.log(`${anime.length} anime with an article`);

const stories = await readArticles([...new Set(anime.map(({ article }) => article))]);
const described = anime.flatMap((entry) => {
  const { hasStory, text = "" } = stories.get(entry.article) ?? {};
  return hasStory && text.length >= MIN_TEXT ? [{ ...entry, text }] : [];
});
console.log(`${described.length} say what the story is about`);

// Texts of one kind share a direction that says "this is a synopsis" and nothing about the story. Without
// subtracting it, a few vaguely worded titles come up for everyone.
const [articles, titles, favorites] = await Promise.all([
  embed(described.map(({ text }) => text)),
  embed(TITLES.map(({ themes, blurb }) => storyText(themes, blurb))),
  describeFavorites().then(embed),
]);
const articleAverage = averageOf(articles);
const rows = described.map(({ id, title, article, isFilm, episodes }, index) =>
  [id, title, article, isFilm ? 1 : 0, episodes, pack(articles[index].map((value, i) => value - articleAverage[i]))]);

await mkdir("data", { recursive: true });
const header = {
  source: "Wikidata (CC0) and English Wikipedia (CC BY-SA 4.0). Each row names the article its embedding was made from.",
  averages: { title: averageOf(titles).map((value) => +value.toFixed(5)), favorite: averageOf(favorites).map((value) => +value.toFixed(5)) },
  builtAt: new Date().toISOString().slice(0, 10), model: EMBEDDING_MODEL, dimensions: DIMENSIONS,
  columns: ["anilistId", "title", "wikipediaArticle", "isFilm", "episodes", "embedding"],
};
await writeFile(OUTPUT, `${JSON.stringify(header).slice(0, -1)},"rows":[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]}\n`);
console.log(`Wrote ${rows.length} rows to ${OUTPUT}`);
