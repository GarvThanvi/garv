import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { themeScript } from "@/components/clock";
import { inAppScript } from "@/components/gmail";
import { Scrollbar } from "@/components/Scrollbar";
import "./globals.css";

// Its stand-ins while it loads are in globals.css
const sans = Geist({ variable: "--font-sans", subsets: ["latin"], adjustFontFallback: false });

const title = "Garv Thanvi, software developer";
const description =
  "Software Developer at Qrata, Mumbai. AI agents, backend systems and dashboards.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#09090a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `${themeScript};${inAppScript}` }} /></head>
      <body>{children}<Scrollbar /></body>
    </html>
  );
}
