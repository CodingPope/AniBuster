// Downloads the best-known movies and shows from Wikidata (CC0) for the favorites search box.
// Run it now and then to pick up new releases: npm run update-favorites
import { writeFile } from "node:fs/promises";

const OUTPUT = new URL("../public/data/favorites.json", import.meta.url);
const KINDS = [
  // Film, animated film, feature film, anime film, film series
  { type: "Movie", classes: ["Q11424", "Q202866", "Q24869", "Q20650540", "Q24856"], minLinks: 30 },
  // TV series, miniseries, animated series, animated TV series
  { type: "TV", classes: ["Q5398426", "Q1259759", "Q581714", "Q117467246"], minLinks: 14 },
  // Anime TV series
  { type: "Anime", classes: ["Q63952888"], minLinks: 12 },
];

// Wikipedia editions with a page about the title are a fair stand-in for how well known it is.
const queryFor = ({ classes, minLinks }) => `
SELECT ?item ?name ?links (MIN(YEAR(?date)) AS ?year) WHERE {
  VALUES ?class { ${classes.map((id) => `wd:${id}`).join(" ")} }
  ?item wdt:P31 ?class; wikibase:sitelinks ?links.
  FILTER(?links >= ${minLinks})
  OPTIONAL { ?item rdfs:label ?en. FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item rdfs:label ?mul. FILTER(LANG(?mul) = "mul") }
  BIND(STR(COALESCE(?en, ?mul)) AS ?name)
  FILTER(BOUND(?name))
  OPTIONAL { ?item wdt:P577|wdt:P580 ?date }
} GROUP BY ?item ?name ?links`;

async function download(kind) {
  const response = await fetch("https://query.wikidata.org/sparql", {
    method: "POST",
    headers: {
      Accept: "application/sparql-results+json",
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "favorites-list-updater/1.0",
    },
    body: new URLSearchParams({ query: queryFor(kind) }),
    signal: AbortSignal.timeout(65_000),
  });
  if (!response.ok) throw new Error(`Wikidata returned ${response.status} for ${kind.type}: ${(await response.text()).slice(0, 200)}`);
  const { results } = await response.json();
  return results.bindings.map(({ name, links, year }) => ({
    title: name.value.replace(/\s*[—–]\s*/g, ": "),
    type: kind.type,
    year: year ? Number(year.value) : null,
    links: Number(links.value),
  }));
}

const found = (await Promise.all(KINDS.map(download))).flat();

const best = new Map();
for (const title of found.sort((a, b) => b.links - a.links || a.title.localeCompare(b.title) || (a.year ?? 0) - (b.year ?? 0))) {
  const key = `${title.title.toLowerCase()}|${title.type}`;
  if (!best.has(key)) best.set(key, title);
}
// Rows of [title, type, year], best known first, to keep the download small.
const rows = [...best.values()].map(({ title, type, year }) => [title, type, year]);
await writeFile(OUTPUT, `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`);
console.log(`Saved ${rows.length} titles.`);
