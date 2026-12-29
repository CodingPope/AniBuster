import { hash } from "@/lib/hash";

const WIDTH = 94;

/** A made-up barcode that is always the same for the same value. */
function barcodePath(value: string): string {
  const seed = hash(value);
  let path = "";
  for (let x = 0; x < WIDTH; ) {
    const bar = 1 + ((seed >>> x % 23) % 3);
    path += `M${x} 0h${bar}v44h-${bar}z`;
    x += bar + 1 + ((seed >>> x % 19) % 3);
  }
  return path;
}

export function Barcode({ value, className }: { value: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 98 44" aria-hidden="true">
      <path d={barcodePath(value)} />
    </svg>
  );
}
