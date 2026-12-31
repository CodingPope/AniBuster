import { barcodePath } from "@/lib/design/barcode";

export function Barcode({ value, className }: { value: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 98 44" aria-hidden="true">
      <path d={barcodePath(value)} />
    </svg>
  );
}
