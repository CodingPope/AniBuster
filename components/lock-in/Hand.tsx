import { useId } from "react";

/** A cashier's hand and sleeve, holding the edge of a case. */
export function Hand({ className }: { className?: string }) {
  const id = useId();
  const skin = `${id}-skin`;
  const sleeve = `${id}-sleeve`;
  const shade = `${id}-shade`;
  return (
    <svg className={className} viewBox="0 0 120 260" aria-hidden="true">
      <defs>
        <radialGradient id={skin} cx="0.62" cy="0.18" r="0.95">
          <stop offset="0" stopColor="#f8cda6" />
          <stop offset="0.5" stopColor="#e3a077" />
          <stop offset="1" stopColor="#a8623f" />
        </radialGradient>
        <linearGradient id={sleeve} x2="1">
          <stop offset="0" stopColor="#0f2673" />
          <stop offset="0.45" stopColor="#2a52cf" />
          <stop offset="1" stopColor="#0b1d59" />
        </linearGradient>
        <filter id={shade} x="-40%" y="-20%" width="180%" height="140%">
          <feDropShadow dx="2" dy="5" stdDeviation="4" floodColor="#020510" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${shade})`}>
        <path d="M20 118Q46 92 92 124L100 560H-44z" fill={`url(#${sleeve})`} />
        <path
          d="M28 112Q20 64 46 38q15-15 42-21 13-2 14 7 0 9-13 13l-14 6 33 0q11 1 11 10t-11 10q11 2 9 12t-12 9q8 4 4 11-4 7-15 6-6 18-24 24-22 6-42-3z"
          fill={`url(#${skin})`}
        />
        <g fill="none" stroke="#7d4027" strokeLinecap="round" strokeOpacity="0.55" strokeWidth="2.4">
          <path d="M76 43q-8 3-13 9M72 64q16 1 34-1M72 84q14 2 30 1M50 58q-8 14-6 30" />
        </g>
        <path d="M14 122Q44 90 98 122l-4 24Q50 118 18 146z" fill="#ffc400" />
      </g>
    </svg>
  );
}
