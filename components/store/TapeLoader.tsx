import styles from "./TapeLoader.module.css";

const SPOKES = [0, 60, 120];

function Reel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 52)`}>
      <circle r="17" fill="var(--white)" />
      <g className={styles.reel}>
        {SPOKES.map((angle) => (
          <path
            key={angle}
            d="M0 -13V13"
            stroke="var(--ink)"
            strokeWidth="5"
            transform={`rotate(${angle})`}
          />
        ))}
      </g>
      <circle r="5" fill="var(--white)" />
    </g>
  );
}

/** A tape with turning reels, shown while the AI works. The status line above says what it's doing. */
export function TapeLoader() {
  return (
    <div className={styles.loader}>
      <svg viewBox="0 0 180 104" aria-hidden="true">
        <rect x="2" y="2" width="176" height="100" rx="8" fill="var(--ink)" />
        <rect
          x="16"
          y="12"
          width="148"
          height="12"
          rx="2"
          fill="var(--paper)"
        />
        <rect
          x="28"
          y="30"
          width="124"
          height="44"
          rx="22"
          fill="var(--blue)"
        />
        <Reel x={52} />
        <Reel x={128} />
        <path d="M50 102l6-16h68l6 16z" fill="var(--blue-dark)" />
      </svg>
      <div className={styles.track}>
        <i />
      </div>
    </div>
  );
}
