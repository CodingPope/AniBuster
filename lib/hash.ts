/** Small, stable string hash. Used to vary colors and break ties, never for security. */
export function hash(value: string): number {
  let result = 7;
  for (const character of value) {
    result = (result * 31 + character.charCodeAt(0)) >>> 0;
  }
  return result;
}
