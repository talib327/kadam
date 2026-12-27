import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./design.css";

const sans = localFont({
  src: "./fonts/dmsans.ttf", variable: "--font-en", weight: "100 1000", display: "swap",
});
const display = localFont({
  src: "./fonts/fraunces.ttf", variable: "--font-title", weight: "100 900", display: "swap",
  adjustFontFallback: "Times New Roman",
});

// Only fetch a script font when the current page contains its characters.
const devanagari = localFont({
  src: "./fonts/notosansdevanagari.ttf", variable: "--font-hi", weight: "100 900",
  preload: false, adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+A8E0-A8FF" }],
});
const kannada = localFont({
  src: "./fonts/notosanskannada.ttf", variable: "--font-kn", weight: "100 900",
  preload: false, adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0C80-0CFF" }],
});
const bengali = localFont({
  src: "./fonts/notosansbengali.ttf", variable: "--font-bengali", weight: "100 900",
  preload: false, adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0980-09FF" }],
});

export const metadata: Metadata = {
  title: "Kadam",
  description: "Move a little, your way, every week.",
  appleWebApp: { capable: true, title: "Kadam" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#24513B",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" className={`${devanagari.variable} ${kannada.variable} ${bengali.variable} ${sans.variable} ${display.variable}`}>
      <body>
        {children}
      </body>
    </html>
  );
}
