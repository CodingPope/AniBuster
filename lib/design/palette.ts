import { hash } from "@/lib/hash";

export interface Palette {
  background: string;
  primary: string;
  secondary: string;
  /** Whichever print color reads best on the background. */
  text: string;
}

const COLORS = [
  ["#ff6b4a", "#ffd9a0", "#611b2c"],
  ["#2b7a78", "#ffe6a7", "#0d3331"],
  ["#f7c948", "#e4572e", "#4a2008"],
  ["#9fd3e6", "#ffffff", "#17405c"],
  ["#31255a", "#ff8fa3", "#ffe9c9"],
  ["#f4b6c2", "#b3274f", "#4f1030"],
  ["#dfe8c8", "#5b8c3e", "#203a17"],
  ["#17223f", "#f5c84c", "#f3f0e0"],
  ["#e9dcc3", "#c9472b", "#2b2320"],
  ["#4d8fdb", "#fff3b8", "#0c2550"],
] as const;

/** WCAG relative luminance of a #rrggbb color. */
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const PALETTES: readonly Palette[] = COLORS.map(([background, primary, secondary]) => ({
  background,
  primary,
  secondary,
  text: contrastRatio(background, primary) > contrastRatio(background, secondary) ? primary : secondary,
}));

export function paletteFor(titleId: string): Palette {
  return PALETTES[hash(titleId) % PALETTES.length];
}

export function spineColor(seed: number): string {
  const { background, primary } = PALETTES[seed % PALETTES.length];
  return seed % 2 === 0 ? background : primary;
}
