import { BRAND_NAME } from "@/lib/brand";
import { BORDER, BORDER_WIDTH, LETTERS, LOGO_BOX, TICKET } from "@/lib/design/printedLogo";

interface PrintedLogoProps {
  /** The color of whatever it is printed on, which shows through the lettering. */
  paper: string;
}

/** The ticket logo in one ink, for printed things like the receipt. The ink is the text color. */
export function PrintedLogo({ paper }: PrintedLogoProps) {
  return (
    <svg viewBox={Object.values(LOGO_BOX).join(" ")} role="img" aria-label={BRAND_NAME} fillRule="evenodd">
      <path d={TICKET} fill="currentColor" />
      <path d={BORDER} fill="none" stroke={paper} strokeWidth={BORDER_WIDTH} strokeLinejoin="round" />
      <path d={LETTERS} fill={paper} />
    </svg>
  );
}
