import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ani-Buster",
  description: "Find three anime to watch tonight.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
