import type { ReactNode } from "react";
import type { AnimeTitle, ArtName } from "@/lib/catalog";
import { paletteFor } from "@/lib/design/palette";

type Draw = (primary: string, secondary: string) => ReactNode;

const SNOWFLAKES = [[20, 60, 4], [44, 76, 6], [74, 58, 5], [84, 88, 4], [26, 96, 5], [62, 100, 4]];
const PETAL_ANGLES = [0, 72, 144, 216, 288];

/** Original placeholder shapes on a 100 by 140 cover. */
const ART: Record<ArtName, Draw> = {
  moon: (a, b) => (
    <>
      <circle cx="62" cy="72" r="26" fill={a} />
      <path d="M0 118q25-22 50-6t50-10v40H0z" fill={b} />
    </>
  ),
  star: (a, b) => (
    <>
      <path d="M50 48l9 25 27 1-21 16 7 26-22-15-22 15 7-26-21-16 27-1z" fill={a} />
      <circle cx="18" cy="56" r="3" fill={b} />
      <circle cx="84" cy="54" r="4" fill={b} />
      <circle cx="80" cy="124" r="3" fill={b} />
    </>
  ),
  wave: (a, b) => (
    <>
      <circle cx="70" cy="62" r="15" fill={a} />
      <path d="M0 96q12-16 25 0t25 0 25 0 25 0v44H0z" fill={b} />
      <path d="M0 114q12-14 25 0t25 0 25 0 25 0v26H0z" fill={a} />
    </>
  ),
  tree: (a, b) => (
    <>
      <path d="M46 90h8v34h-8z" fill={b} />
      <circle cx="50" cy="76" r="25" fill={a} />
      <circle cx="33" cy="88" r="14" fill={a} />
      <circle cx="69" cy="87" r="13" fill={a} />
      <path d="M0 122h100v18H0z" fill={b} />
    </>
  ),
  city: (a, b) => (
    <>
      <circle cx="50" cy="78" r="28" fill={a} />
      <path d="M0 98h14V80h16v26h12V70h15v32h12V86h16v18h15v36H0z" fill={b} />
    </>
  ),
  eye: (a, b) => (
    <>
      <path d="M8 85q42-46 84 0-42 46-84 0z" fill={a} />
      <circle cx="50" cy="85" r="17" fill={b} />
      <circle cx="56" cy="79" r="5" fill={a} />
    </>
  ),
  gear: (a, b) => (
    <>
      <circle cx="50" cy="86" r="25" fill="none" stroke={a} strokeWidth="13" />
      <circle cx="50" cy="86" r="35" fill="none" stroke={a} strokeWidth="9" strokeDasharray="13.7 13.7" />
      <circle cx="50" cy="86" r="8" fill={b} />
    </>
  ),
  flower: (a, b) => (
    <>
      <path d="M48 88h4v52h-4z" fill={b} />
      {PETAL_ANGLES.map((angle) => (
        <ellipse key={angle} cx="50" cy="63" rx="11" ry="17" fill={a} transform={`rotate(${angle} 50 82)`} />
      ))}
      <circle cx="50" cy="82" r="8" fill={b} />
    </>
  ),
  sword: (a, b) => (
    <g transform="rotate(32 50 88)">
      <path d="M46 44l4-8 4 8v60h-8z" fill={a} />
      <path d="M34 104h32v6H34zM46 110h8v20h-8z" fill={b} />
    </g>
  ),
  flame: (a, b) => (
    <>
      <path d="M50 44q30 32 26 56-4 26-26 26t-26-26q-1-14 12-26 2 12 8 14 8-18 6-44z" fill={a} />
      <path d="M50 88q13 12 11 23-3 11-11 11t-11-11q0-10 11-23z" fill={b} />
    </>
  ),
  house: (a, b) => (
    <>
      <path d="M14 88l36-32 36 32z" fill={b} />
      <path d="M22 88h56v40H22z" fill={a} />
      <path d="M43 102h14v26H43z" fill={b} />
      <path d="M0 128h100v12H0z" fill={b} />
    </>
  ),
  note: (a, b) => (
    <>
      <path d="M40 58l36-9v52h-6V68l-24 6v40h-6z" fill={a} />
      <ellipse cx="35" cy="115" rx="12" ry="9" fill={a} />
      <ellipse cx="65" cy="103" rx="12" ry="9" fill={b} />
    </>
  ),
  ball: (a, b) => (
    <>
      <circle cx="54" cy="84" r="27" fill={a} />
      <path d="M0 126h100v14H0z" fill={b} />
      <path d="M8 64h16M4 82h16M8 100h16" stroke={b} strokeWidth="5" />
    </>
  ),
  bolt: (a, b) => (
    <>
      <path d="M60 44L24 94h22l-8 38 40-54H54z" fill={a} />
      <path d="M8 62h20M4 76h14M74 108h20M80 122h16" stroke={b} strokeWidth="5" />
    </>
  ),
  clock: (a, b) => (
    <>
      <circle cx="50" cy="86" r="33" fill={a} />
      <path d="M50 64v22l16 10" fill="none" stroke={b} strokeWidth="7" />
    </>
  ),
  snow: (a, b) => (
    <>
      <path d="M0 116q50-24 100 0v24H0z" fill={a} />
      {SNOWFLAKES.map(([x, y, radius]) => (
        <circle key={x} cx={x} cy={y} r={radius} fill={a} />
      ))}
      <path d="M66 118l8-26 8 26z" fill={b} />
    </>
  ),
  car: (a, b) => (
    <>
      <path d="M12 104l6-16h12l10-16h28l10 16h10v22H12z" fill={a} />
      <circle cx="30" cy="112" r="9" fill={b} />
      <circle cx="72" cy="112" r="9" fill={b} />
      <path d="M0 121h100v19H0z" fill={b} />
    </>
  ),
  skull: (a, b) => (
    <>
      <path d="M20 78q0-28 30-28t30 28q0 16-10 22v16H30v-16q-10-6-10-22z" fill={a} />
      <circle cx="38" cy="82" r="8" fill={b} />
      <circle cx="62" cy="82" r="8" fill={b} />
      <path d="M42 104v12M50 104v12M58 104v12" stroke={b} strokeWidth="3" />
    </>
  ),
};

interface CoverArtProps {
  title: AnimeTitle;
  /** "square" crops to the main shape, for spines and the back of the case. */
  crop?: "cover" | "square";
  className?: string;
}

export function CoverArt({ title, crop = "cover", className }: CoverArtProps) {
  const { primary, secondary } = paletteFor(title.id);
  return (
    <svg
      className={className}
      viewBox={crop === "cover" ? "0 0 100 140" : "0 40 100 100"}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {ART[title.art](primary, secondary)}
    </svg>
  );
}
