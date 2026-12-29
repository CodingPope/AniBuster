import { BRAND_NAME } from "@/lib/brand";

/** Block letters drawn for this app, as [width, path] on a 100 unit tall grid. */
const GLYPHS: Record<string, readonly [width: number, path: string]> = {
  A: [60, "M12 0H48L60 12V100H38V70H22V100H0V12zM26 20L22 24V50H38V24L34 20z"],
  B: [60, "M0 0H48L60 12V40L52 50L60 60V88L48 100H0zM22 20V40H34L38 36V24L34 20zM22 60V80H34L38 76V64L34 60z"],
  E: [50, "M0 0H50V20H22V39H44V60H22V80H50V100H0z"],
  I: [22, "M0 0H22V100H0z"],
  N: [64, "M0 0H22L42 46V0H64V100H42L22 54V100H0z"],
  R: [60, "M0 0H48L60 12V42L52 52L60 62V100H38V66L34 61H22V100H0zM22 20V41H34L38 37V24L34 20z"],
  S: [60, "M12 0H48L60 12V34H38V24L34 20H26L22 24V34L26 39H48L60 51V88L48 100H12L0 88V66H22V76L26 80H34L38 76V64L34 60H12L0 48V12z"],
  T: [56, "M0 0H56V21H39V100H17V21H0z"],
  U: [60, "M0 0H22V76L26 80H34L38 76V0H60V88L48 100H12L0 88z"],
  "-": [28, "M0 40H28V60H0z"],
};
const LETTER_GAP = 6;

function layOutLetters(name: string) {
  let x = 0;
  const letters = [...name.toUpperCase()].map((character) => {
    const glyph = GLYPHS[character];
    if (!glyph) throw new Error(`No letter shape drawn for "${character}"`);
    const [width, path] = glyph;
    const letter = { x, path };
    x += width + LETTER_GAP;
    return letter;
  });
  return { letters, width: x - LETTER_GAP };
}

const { letters, width } = layOutLetters(BRAND_NAME);
const shapes = letters.map(({ x, path }) => <path key={x} transform={`translate(${x})`} d={path} />);

export function Wordmark() {
  return (
    <svg viewBox={`0 0 ${width} 100`} role="img" aria-label={BRAND_NAME} fill="currentColor" fillRule="evenodd">
      {shapes}
    </svg>
  );
}

/** Reads top to bottom, for case spines. Decorative, so it has no label. */
export function VerticalWordmark() {
  return (
    <svg viewBox={`0 0 100 ${width}`} fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <g transform="translate(100) rotate(90)">{shapes}</g>
    </svg>
  );
}
