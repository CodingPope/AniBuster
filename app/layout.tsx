import type { Metadata } from "next";
import { Dela_Gothic_One, Yusei_Magic, Zen_Kaku_Gothic_New } from "next/font/google";
import { classNames } from "@/lib/classNames";
import "./globals.css";

const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--font-dela-gothic" });
const hand = Yusei_Magic({ weight: "400", subsets: ["latin"], variable: "--font-yusei-magic" });
const body = Zen_Kaku_Gothic_New({
  weight: ["500", "700", "900"],
  subsets: ["latin"],
  variable: "--font-zen-kaku",
});

export const metadata: Metadata = {
  title: "Ani-Buster",
  description: "Find three anime to watch tonight.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={classNames(display.variable, hand.variable, body.variable)}>
      <body>{children}</body>
    </html>
  );
}
