/** How a story is put into words before it is embedded. The index script uses this file too, so it can't import anything. */

export const EMBEDDING_MODEL = "text-embedding-3-large";

export const DESCRIBE = `The user's JSON lists shows, movies and anime. Answer once for each one, and repeat its name exactly in "title".
In "themes", give the 3 or 4 that define it best.
In "essence", take 40 to 60 words to say what makes its story distinctive: the situation it puts people in, how the story is told, its
atmosphere, and how its characters change. Write it like a synopsis that could also fit another work. Leave out names, places, the
title, the medium and praise.`;

/** Naming the themes first makes stories with the same tone land closer together, not only ones with similar plots. */
export function storyText(themes: readonly string[], story: string): string {
  return `${themes.join(", ")}. ${story}`;
}
