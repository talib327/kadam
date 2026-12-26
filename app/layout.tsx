import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari, Noto_Sans_Kannada } from "next/font/google";
import "./globals.css";
import "./modern.css";
import "./rooted.css";
import "./today.css";
import { Footprints } from "lucide-react";
const inter = Inter({subsets:["latin"], variable:"--font-en"});

const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari", "latin"], variable: "--font-hi" });
const kannada = Noto_Sans_Kannada({ subsets: ["kannada"], variable: "--font-kn" });

export const metadata: Metadata = {
  title: "Kadam",
  description: "Move a little, your way, every week.",
  appleWebApp: { capable: true, title: "Kadam" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#234B36",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" className={`${devanagari.variable} ${kannada.variable} ${inter.variable}`}>
      <body>
        <header className="site-header">
          <div className="site-header-inner">
            <a className="site-brand" href="/" aria-label="Kadam">
              <Footprints size={30} aria-hidden/><span>Kadam</span>
            </a>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
