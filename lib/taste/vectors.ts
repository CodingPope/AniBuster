/**
 * Embeddings, which place stories that feel alike close together. The server makes them and the
 * browser keeps the ones for its wall, so swaps can compare titles without asking anyone.
 */

export const DIMENSIONS = 256;
/** One signed byte per number, as base64. A quarter of the size, and just as good for ranking. */
export type PackedVector = string;
export const PACKED_LENGTH = Math.ceil(DIMENSIONS / 3) * 4;
/** Always has a length of 1. */
export type Vector = Float32Array;

export function pack(values: readonly number[]): PackedVector {
  const largest = Math.max(...values.map(Math.abs)) || 1;
  return btoa(String.fromCharCode(...values.map((value) => Math.round((value / largest) * 127) & 0xff)));
}

export function unpack(packed: PackedVector): Vector {
  const bytes = atob(packed);
  const vector = Float32Array.from(bytes, (byte) => (byte.charCodeAt(0) << 24) >> 24);
  const length = Math.hypot(...vector) || 1;
  return vector.map((value) => value / length);
}

/** The cosine: 1 for the same direction, around 0 for unrelated. */
export function similarity(a: Vector, b: Vector): number {
  let total = 0;
  for (let index = 0; index < a.length; index++) total += a[index] * b[index];
  return total;
}

/** The similarity to the nearest of several stories, or 0 when none are close. */
export function closest(vector: Vector, others: readonly Vector[]): number {
  return Math.max(0, ...others.map((other) => similarity(vector, other)));
}

/** Half for the closest favorite and half for all of them, so one strong match counts and a shared taste counts more. */
export function storyMatch(vector: Vector, favorites: readonly Vector[]): number {
  if (!favorites.length) return 0;
  const similarities = favorites.map((favorite) => similarity(vector, favorite));
  return Math.max(...similarities) / 2 + similarities.reduce((total, value) => total + value, 0) / similarities.length / 2;
}

interface Embedding {
  packed: PackedVector;
  vector: Vector;
}

const embeddings = new Map<string, Embedding>();
const titleKey = (id: string) => `title:${id}`;
const favoriteKey = (name: string) => `favorite:${name.toLowerCase()}`;

export interface PackedVectors {
  /** By title id. */
  titles: Readonly<Record<string, PackedVector>>;
  /** By the name on the card. */
  favorites: Readonly<Record<string, PackedVector>>;
}

export function registerVectors({ titles, favorites }: PackedVectors): void {
  const save = (key: string, packed: PackedVector) => embeddings.set(key, { packed, vector: unpack(packed) });
  for (const [id, packed] of Object.entries(titles)) save(titleKey(id), packed);
  for (const [name, packed] of Object.entries(favorites)) save(favoriteKey(name), packed);
}

/** Undefined when the AI couldn't be reached, and for sample titles that weren't part of the last search. */
export const titleEmbedding = (id: string): Embedding | undefined => embeddings.get(titleKey(id));
export const favoriteVector = (name: string): Vector | undefined => embeddings.get(favoriteKey(name))?.vector;
