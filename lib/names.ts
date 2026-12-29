/** Ignores case, accents and punctuation, so "shogun" finds "Shōgun". */
export function simplify(text: string): string {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\p{Mark}'’]/gu, "")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim();
}

/** For telling whether two spellings are the same name. Spaces and punctuation don't count. */
export function nameKey(name: string): string {
  return simplify(name).replaceAll(" ", "");
}
