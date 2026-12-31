import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Fira_Sans, Fira_Sans_Condensed, Yusei_Magic } from "next/font/google";
import { BRAND_NAME } from "@/lib/brand";
import { classNames } from "@/lib/classNames";
import "./globals.css";

const display = Fira_Sans_Condensed({
  weight: ["600", "800"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-fira-condensed",
});
const hand = Yusei_Magic({ weight: "400", subsets: ["latin"], variable: "--font-yusei-magic" });
const body = Fira_Sans({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--font-fira" });

const DESCRIPTION = "Tell us a few shows and movies you love, and get three anime picked for you, video store style.";

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: DESCRIPTION,
  // The picture is app/opengraph-image.jpg. Next adds its address and size.
  openGraph: { type: "website", siteName: BRAND_NAME, title: "Three anime to watch tonight", description: DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0b1d59", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={classNames(display.variable, hand.variable, body.variable)}>
      <body>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
