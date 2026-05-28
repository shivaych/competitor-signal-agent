import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "mylynk Competitor Signal Agent",
  description: "Find prospects mentioning competitors. Generate displacement pitches.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
