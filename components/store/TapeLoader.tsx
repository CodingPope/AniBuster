import styles from "./TapeLoader.module.css";

const SPOKES = [0, 60, 120];

function Reel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 53)`}>
      <circle r="17" fill="#0a0b0e" />
      <circle r="13" fill="#e9e6dd" stroke="#8d8a80" />
      <g className={styles.reel}>
        {SPOKES.map((angle) => (
          <path key={angle} d="M0 -13V13" stroke="#23252c" strokeWidth="4" transform={`rotate(${angle})`} />
        ))}
      </g>
      <circle r="6" fill="#e9e6dd" stroke="#8d8a80" />
    </g>
  );
}

/** A tape with turning reels, shown while the AI works. The sign above says what it's doing. */
export function TapeLoader() {
  return (
    <div className={styles.loader}>
      <svg viewBox="0 0 180 104" aria-hidden="true">
        <defs>
          <linearGradient id="tape-shell" x2="0" y2="1">
            <stop offset="0" stopColor="#454852" />
            <stop offset="0.06" stopColor="#1d1f25" />
            <stop offset="1" stopColor="#0c0d11" />
          </linearGradient>
          <linearGradient id="tape-window" x2="1" y2="1">
            <stop offset="0" stopColor="#5b6070" />
            <stop offset="0.4" stopColor="#20232c" />
            <stop offset="1" stopColor="#3a3e4b" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="178" height="102" rx="6" fill="url(#tape-shell)" stroke="#000" />
        <rect x="14" y="9" width="152" height="17" rx="1.5" fill="#f5ebd8" />
        <path d="M14 20h152" stroke="#ffc400" strokeWidth="4" />
        <rect x="26" y="33" width="128" height="40" rx="4" fill="url(#tape-window)" stroke="#000" strokeWidth="2" />
        <Reel x={54} />
        <Reel x={126} />
        <path d="M30 36h44L52 70H30z" fill="#fff" opacity="0.12" />
        <path d="M48 102l6-17h72l6 17z" fill="#24262d" stroke="#000" />
        {[10, 170].map((x) => [10, 94].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" fill="#5b5e68" />))}
      </svg>
      <div className={styles.track}><i /></div>
    </div>
  );
}
