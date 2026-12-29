export function Hand({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 260" aria-hidden="true" stroke="#111a3f" strokeWidth="5">
      <path d="M18 120L62 96l34 32-10 420H-40z" fill="#ffd016" />
      <path d="M14 122l50-30 36 34-6 26-32-30-44 26z" fill="#fff" />
      <path
        d="M30 106Q22 62 48 36q14-14 40-20 14-3 16 8 1 9-14 13l-12 5 32 0q12 1 12 11t-12 10q12 2 10 12t-13 9q8 4 4 12-4 7-16 6-6 18-28 22z"
        fill="#f0b48a"
        strokeLinejoin="round"
      />
    </svg>
  );
}
