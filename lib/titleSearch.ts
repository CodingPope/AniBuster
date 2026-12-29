import { simplify } from "./names";

export interface TitleOption {
  title: string;
  type: string;
  year?: number | null;
}

const MIN_STRICT_MATCHES = 3;
const MIN_JOINED_LENGTH = 4;

/** Whether two words are within a number of edits. Swapped neighbors count as one edit. */
function isWithin(a: string, b: string, limit: number): boolean {
  if (Math.abs(a.length - b.length) > limit) return false;
  let beforeLast: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const isSame = a[i - 1] === b[j - 1];
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (isSame ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], beforeLast[j - 2] + 1);
    }
    if (Math.min(...row) > limit) return false;
    beforeLast = last;
    last = row;
  }
  return last[b.length] <= limit;
}

function allowedEdits(word: string): number {
  if (word.length < 4) return 0;
  return word.length < 8 ? 1 : 2;
}

/** Every typed word has to look like a word in the title, or like the start of one. */
function looksLike(query: string, title: string): boolean {
  const titleWords = title.split(" ");
  return query.split(" ").every((word) => {
    const limit = allowedEdits(word);
    return titleWords.some((other) =>
      other.startsWith(word) || (limit > 0 && (isWithin(word, other, limit) || isWithin(word, other.slice(0, word.length), limit))));
  });
}

function strictRank(query: string, title: string): number | undefined {
  if (title === query) return 0;
  if (title.startsWith(query)) return 1;
  if (` ${title}`.includes(` ${query}`)) return 2;
  if (title.includes(query)) return 3;
  // "spiderman" for "Spider-Man". Short text would match across too many word breaks.
  const joined = title.replaceAll(" ", "");
  const joinedQuery = query.replaceAll(" ", "");
  if (joined === joinedQuery) return 0;
  if (joinedQuery.length >= MIN_JOINED_LENGTH && joined.startsWith(joinedQuery)) return 4;
}

const simplified = new WeakMap<TitleOption, string>();
function simpleTitle(option: TitleOption): string {
  let title = simplified.get(option);
  if (title === undefined) simplified.set(option, (title = simplify(option.title)));
  return title;
}

/** Best matches first, keeping the list's own order for ties. Typos only count when little else matches. */
export function searchTitles<Option extends TitleOption>(options: readonly Option[], text: string, max: number): Option[] {
  const query = simplify(text);
  if (!query) return [];
  const byRank: Option[][] = [[], [], [], [], []];
  for (const option of options) {
    const rank = strictRank(query, simpleTitle(option));
    if (rank !== undefined) byRank[rank].push(option);
  }
  const strict = byRank.flat();
  if (strict.length >= MIN_STRICT_MATCHES) return strict.slice(0, max);
  const similar = options.filter((option) => !strict.includes(option) && looksLike(query, simpleTitle(option)));
  return [...strict, ...similar].slice(0, max);
}
